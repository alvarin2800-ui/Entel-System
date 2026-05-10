import { Router } from "express";
import {
  db,
  boletasTable,
  boletaHistoryTable,
  providersTable,
  materialUsageTable,
  materialUsageItemsTable,
  providerStockTable,
  productsTable,
  messageTemplatesTable,
} from "@workspace/db";
import { eq, and, inArray, desc, sql } from "drizzle-orm";
import {
  ListBoletasQueryParams,
  GetBoletaParams,
  UpdateBoletaParams,
  UpdateBoletaBody,
  GetBoletaHistoryParams,
  GetBoletasMapQueryParams,
  UploadBoletasCsvBody,
  AssignBoletasBody,
  GetRouteSuggestionBody,
  StartBoletaParams,
  StartBoletaBody,
  ExecuteBoletaParams,
  ExecuteBoletaBody,
  CancelBoletaParams,
  CancelBoletaBody,
  RescheduleBoletaParams,
  RescheduleBoletaBody,
  ApproveRescheduleParams,
  ApproveRescheduleBody,
  ReassignBoletaParams,
  ReassignBoletaBody,
  GenerateBoletaMessageParams,
} from "@workspace/api-zod";
import { requireAuth } from "./auth";

const router = Router();

type AuthedRequest = import("express").Request & { currentUser: import("@workspace/db").User };

function calcDaysElapsed(fechaCreacion: Date | null): number {
  if (!fechaCreacion) return 0;
  return Math.floor((Date.now() - new Date(fechaCreacion).getTime()) / (1000 * 60 * 60 * 24));
}

function formatBoleta(b: typeof boletasTable.$inferSelect, providerName?: string | null) {
  return {
    id: b.id,
    solicitud: b.solicitud,
    cliente: b.cliente,
    vendedor: b.vendedor,
    ubicacion: b.ubicacion,
    lat: b.lat,
    lng: b.lng,
    fechaCreacion: b.fechaCreacion?.toISOString(),
    nroContacto: b.nroContacto,
    nap: b.nap,
    codigoPlan: b.codigoPlan,
    tipoPlan: b.tipoPlan,
    tipoTrabajo: b.tipoTrabajo,
    olt: b.olt,
    cantidadStb: b.cantidadStb,
    status: b.status,
    providerId: b.providerId,
    providerName: providerName ?? null,
    cancelReason: b.cancelReason,
    rescheduleDate: b.rescheduleDate?.toISOString() ?? null,
    rescheduleReason: b.rescheduleReason,
    daysElapsed: calcDaysElapsed(b.fechaCreacion),
    isFalla: b.isFalla,
    startedAt: b.startedAt?.toISOString() ?? null,
    executedAt: b.executedAt?.toISOString() ?? null,
    startGpsLat: b.startGpsLat,
    startGpsLng: b.startGpsLng,
    executeGpsLat: b.executeGpsLat,
    executeGpsLng: b.executeGpsLng,
    createdAt: b.createdAt?.toISOString(),
  };
}

async function addHistory(
  boletaId: number,
  event: string,
  fromStatus: string | null,
  toStatus: string,
  performedBy: string,
  role: string | null,
  gpsLat?: number | null,
  gpsLng?: number | null,
  notes?: string | null,
) {
  await db.insert(boletaHistoryTable).values({
    boletaId,
    event,
    fromStatus,
    toStatus,
    performedBy,
    performedByRole: role,
    gpsLat: gpsLat ?? null,
    gpsLng: gpsLng ?? null,
    notes: notes ?? null,
  });
}

// GET /boletas
router.get("/boletas", requireAuth, async (req, res): Promise<void> => {
  const user = (req as AuthedRequest).currentUser;
  const query = ListBoletasQueryParams.safeParse(req.query);

  let allBoletas = await db
    .select({
      boleta: boletasTable,
      providerName: providersTable.name,
    })
    .from(boletasTable)
    .leftJoin(providersTable, eq(boletasTable.providerId, providersTable.id))
    .orderBy(desc(boletasTable.fechaCreacion));

  // Provider can only see their own boletas
  if (user.role === "proveedor" && user.providerId) {
    allBoletas = allBoletas.filter((b) => b.boleta.providerId === user.providerId);
  }

  if (query.success) {
    if (query.data.status) {
      allBoletas = allBoletas.filter((b) => b.boleta.status === query.data.status);
    }
    if (query.data.providerId) {
      allBoletas = allBoletas.filter((b) => b.boleta.providerId === query.data.providerId);
    }
    if (query.data.tipoTrabajo) {
      allBoletas = allBoletas.filter((b) => b.boleta.tipoTrabajo === query.data.tipoTrabajo);
    }
    if (query.data.from) {
      const from = new Date(query.data.from);
      allBoletas = allBoletas.filter((b) => b.boleta.fechaCreacion && new Date(b.boleta.fechaCreacion) >= from);
    }
    if (query.data.to) {
      const to = new Date(query.data.to);
      allBoletas = allBoletas.filter((b) => b.boleta.fechaCreacion && new Date(b.boleta.fechaCreacion) <= to);
    }
  }

  const page = query.success && query.data.page ? query.data.page : 1;
  const limit = query.success && query.data.limit ? query.data.limit : 100;
  const total = allBoletas.length;
  const paginated = allBoletas.slice((page - 1) * limit, page * limit);

  res.json({
    data: paginated.map((b) => formatBoleta(b.boleta, b.providerName)),
    total,
    page,
    limit,
  });
});

// POST /boletas/upload-csv
router.post("/boletas/upload-csv", requireAuth, async (req, res): Promise<void> => {
  const parsed = UploadBoletasCsvBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const lines = parsed.data.csvContent.split("\n").map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2) {
    res.json({ inserted: 0, duplicates: 0, errors: 0, total: 0, errorDetails: [] });
    return;
  }

  // Find header line
  const headerLine = lines[0];
  const headers = headerLine.split(",").map((h) => h.trim().replace(/^"|"$/g, ""));

  let inserted = 0;
  let duplicates = 0;
  let errors = 0;
  const errorDetails: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;

    // Parse CSV line (simple, handles quoted fields)
    const values: string[] = [];
    let inQuote = false;
    let current = "";
    for (const ch of line) {
      if (ch === '"') {
        inQuote = !inQuote;
      } else if (ch === "," && !inQuote) {
        values.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    values.push(current.trim());

    const row: Record<string, string> = {};
    headers.forEach((h, idx) => {
      row[h] = (values[idx] ?? "").replace(/^"|"$/g, "").trim();
    });

    const solicitud = row["SOLICITUD"] || row["solicitud"];
    if (!solicitud) {
      errors++;
      errorDetails.push(`Row ${i}: Missing SOLICITUD`);
      continue;
    }

    // Check duplicate
    const [existing] = await db
      .select()
      .from(boletasTable)
      .where(eq(boletasTable.solicitud, solicitud));

    const tipoTrabajo = row["Tipo_trabajo"] || row["TIPO_TRABAJO"] || row["tipoTrabajo"] || "";
    const isFalla = tipoTrabajo.toLowerCase().includes("falla");

    if (existing && !isFalla) {
      duplicates++;
      continue;
    }

    // Parse lat/lng from Ubicacion field (format: "lat,lng" or separate columns)
    const ubicacion = row["Ubicacion"] || row["UBICACION"] || row["ubicacion"] || "";
    let lat = 0;
    let lng = 0;
    const latLngMatch = ubicacion.match(/(-?\d+\.?\d*)[,\s]+(-?\d+\.?\d*)/);
    if (latLngMatch) {
      lat = parseFloat(latLngMatch[1]);
      lng = parseFloat(latLngMatch[2]);
    } else {
      // Try to use 0,0 as fallback; actual lat/lng may be in separate columns
      lat = parseFloat(row["lat"] || row["Lat"] || "0");
      lng = parseFloat(row["lng"] || row["Lng"] || "0");
    }

    const fechaCreacion = row["Fecha_Creacion"] || row["FECHA_CREACION"] || row["fechaCreacion"] || new Date().toISOString();

    try {
      await db.insert(boletasTable).values({
        solicitud,
        cliente: row["Cliente"] || row["CLIENTE"] || row["cliente"] || "",
        vendedor: row["Vendedor"] || row["VENDEDOR"] || row["vendedor"] || "",
        ubicacion,
        lat,
        lng,
        fechaCreacion: new Date(fechaCreacion),
        nroContacto: row["Nro_Contacto"] || row["NRO_CONTACTO"] || row["nroContacto"] || "",
        nap: row["NAP"] || row["nap"] || "",
        codigoPlan: row["Codigo_de_Plan"] || row["CODIGO_DE_PLAN"] || row["codigoPlan"] || "",
        tipoPlan: row["Tipo_Plan"] || row["TIPO_PLAN"] || row["tipoPlan"] || "",
        tipoTrabajo,
        olt: row["OLT"] || row["olt"] || "",
        cantidadStb: parseInt(row["Cantidad_STB"] || row["CANTIDAD_STB"] || row["cantidadStb"] || "0", 10),
        status: "creada",
        isFalla,
      });
      inserted++;
    } catch {
      errors++;
      errorDetails.push(`Row ${i} (${solicitud}): Insert failed`);
    }
  }

  res.json({ inserted, duplicates, errors, total: lines.length - 1, errorDetails });
});

// GET /boletas/map
router.get("/boletas/map", requireAuth, async (req, res): Promise<void> => {
  const query = GetBoletasMapQueryParams.safeParse(req.query);
  let boletas = await db
    .select({
      boleta: boletasTable,
      providerName: providersTable.name,
    })
    .from(boletasTable)
    .leftJoin(providersTable, eq(boletasTable.providerId, providersTable.id));

  if (query.success && query.data.status) {
    boletas = boletas.filter((b) => b.boleta.status === query.data.status);
  } else {
    boletas = boletas.filter((b) => b.boleta.status === "creada" || b.boleta.status === "asignada");
  }

  if (query.success && query.data.tipoTrabajo) {
    boletas = boletas.filter((b) => b.boleta.tipoTrabajo === query.data.tipoTrabajo);
  }

  res.json(
    boletas.map((b) => ({
      id: b.boleta.id,
      solicitud: b.boleta.solicitud,
      lat: b.boleta.lat,
      lng: b.boleta.lng,
      tipoTrabajo: b.boleta.tipoTrabajo,
      status: b.boleta.status,
      daysElapsed: calcDaysElapsed(b.boleta.fechaCreacion),
      cliente: b.boleta.cliente,
      providerId: b.boleta.providerId,
      providerName: b.providerName ?? null,
    })),
  );
});

// POST /boletas/assign
router.post("/boletas/assign", requireAuth, async (req, res): Promise<void> => {
  const user = (req as AuthedRequest).currentUser;
  const parsed = AssignBoletasBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  for (const boletaId of parsed.data.boletaIds) {
    const [b] = await db.select().from(boletasTable).where(eq(boletasTable.id, boletaId));
    if (!b) continue;
    const fromStatus = b.status;
    await db
      .update(boletasTable)
      .set({ status: "asignada", providerId: parsed.data.providerId })
      .where(eq(boletasTable.id, boletaId));
    await addHistory(boletaId, "Asignada a proveedor", fromStatus, "asignada", user.username, user.role);
  }

  res.json({ success: true, message: `${parsed.data.boletaIds.length} boletas assigned` });
});

// POST /boletas/route-suggestion
router.post("/boletas/route-suggestion", requireAuth, async (req, res): Promise<void> => {
  const parsed = GetRouteSuggestionBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const boletas = await db
    .select()
    .from(boletasTable)
    .where(inArray(boletasTable.id, parsed.data.boletaIds));

  // Simple nearest-neighbor route optimization
  const startLat = parsed.data.startLat ?? (boletas[0]?.lat ?? 0);
  const startLng = parsed.data.startLng ?? (boletas[0]?.lng ?? 0);

  const remaining = [...boletas];
  const ordered: typeof boletasTable.$inferSelect[] = [];
  let curLat = startLat;
  let curLng = startLng;

  while (remaining.length > 0) {
    let minDist = Infinity;
    let minIdx = 0;
    remaining.forEach((b, idx) => {
      const dist = Math.sqrt(Math.pow(b.lat - curLat, 2) + Math.pow(b.lng - curLng, 2));
      if (dist < minDist) {
        minDist = dist;
        minIdx = idx;
      }
    });
    const next = remaining.splice(minIdx, 1)[0];
    ordered.push(next);
    curLat = next.lat;
    curLng = next.lng;
  }

  res.json({
    orderedBoletaIds: ordered.map((b) => b.id),
    waypoints: ordered.map((b, idx) => ({
      boletaId: b.id,
      solicitud: b.solicitud,
      lat: b.lat,
      lng: b.lng,
      order: idx + 1,
    })),
    totalDistanceKm: 0,
  });
});

// GET /boletas/cancelled
router.get("/boletas/cancelled", requireAuth, async (_req, res): Promise<void> => {
  const boletas = await db
    .select({ boleta: boletasTable, providerName: providersTable.name })
    .from(boletasTable)
    .leftJoin(providersTable, eq(boletasTable.providerId, providersTable.id))
    .where(eq(boletasTable.status, "cancelada"))
    .orderBy(desc(boletasTable.updatedAt));
  res.json(boletas.map((b) => formatBoleta(b.boleta, b.providerName)));
});

// GET /boletas/:id
router.get("/boletas/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetBoletaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [result] = await db
    .select({ boleta: boletasTable, providerName: providersTable.name })
    .from(boletasTable)
    .leftJoin(providersTable, eq(boletasTable.providerId, providersTable.id))
    .where(eq(boletasTable.id, params.data.id));
  if (!result) {
    res.status(404).json({ error: "Boleta not found" });
    return;
  }
  res.json(formatBoleta(result.boleta, result.providerName));
});

// PATCH /boletas/:id (admin only)
router.patch("/boletas/:id", requireAuth, async (req, res): Promise<void> => {
  const user = (req as AuthedRequest).currentUser;
  if (user.role !== "admin") {
    res.status(403).json({ error: "Admin only" });
    return;
  }
  const params = UpdateBoletaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parsed = UpdateBoletaBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [b] = await db
    .update(boletasTable)
    .set({
      ...(parsed.data.cliente ? { cliente: parsed.data.cliente } : {}),
      ...(parsed.data.nroContacto ? { nroContacto: parsed.data.nroContacto } : {}),
      ...(parsed.data.nap ? { nap: parsed.data.nap } : {}),
      ...(parsed.data.codigoPlan ? { codigoPlan: parsed.data.codigoPlan } : {}),
      ...(parsed.data.tipoPlan ? { tipoPlan: parsed.data.tipoPlan } : {}),
      ...(parsed.data.tipoTrabajo ? { tipoTrabajo: parsed.data.tipoTrabajo } : {}),
      ...(parsed.data.olt ? { olt: parsed.data.olt } : {}),
      ...(parsed.data.cantidadStb !== undefined ? { cantidadStb: parsed.data.cantidadStb } : {}),
    })
    .where(eq(boletasTable.id, params.data.id))
    .returning();
  if (!b) {
    res.status(404).json({ error: "Boleta not found" });
    return;
  }
  res.json(formatBoleta(b));
});

// GET /boletas/:id/history
router.get("/boletas/:id/history", requireAuth, async (req, res): Promise<void> => {
  const params = GetBoletaHistoryParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const history = await db
    .select()
    .from(boletaHistoryTable)
    .where(eq(boletaHistoryTable.boletaId, params.data.id))
    .orderBy(boletaHistoryTable.performedAt);
  res.json(
    history.map((h) => ({
      id: h.id,
      boletaId: h.boletaId,
      event: h.event,
      fromStatus: h.fromStatus,
      toStatus: h.toStatus,
      performedBy: h.performedBy,
      performedByRole: h.performedByRole,
      gpsLat: h.gpsLat,
      gpsLng: h.gpsLng,
      notes: h.notes,
      performedAt: h.performedAt?.toISOString(),
    })),
  );
});

// POST /boletas/:id/start
router.post("/boletas/:id/start", requireAuth, async (req, res): Promise<void> => {
  const user = (req as AuthedRequest).currentUser;
  const params = StartBoletaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const body = StartBoletaBody.safeParse(req.body);
  const lat = body.success ? body.data.lat ?? null : null;
  const lng = body.success ? body.data.lng ?? null : null;

  const [b] = await db.select().from(boletasTable).where(eq(boletasTable.id, params.data.id));
  if (!b) {
    res.status(404).json({ error: "Boleta not found" });
    return;
  }
  const [updated] = await db
    .update(boletasTable)
    .set({ status: "en_proceso", startedAt: new Date(), startGpsLat: lat, startGpsLng: lng })
    .where(eq(boletasTable.id, params.data.id))
    .returning();
  await addHistory(params.data.id, "Iniciada por proveedor", b.status, "en_proceso", user.username, user.role, lat, lng);
  res.json(formatBoleta(updated));
});

// POST /boletas/:id/execute
router.post("/boletas/:id/execute", requireAuth, async (req, res): Promise<void> => {
  const user = (req as AuthedRequest).currentUser;
  const params = ExecuteBoletaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const body = ExecuteBoletaBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const [b] = await db.select().from(boletasTable).where(eq(boletasTable.id, params.data.id));
  if (!b) {
    res.status(404).json({ error: "Boleta not found" });
    return;
  }

  const providerId = b.providerId ?? (user.role === "proveedor" ? user.providerId : null);

  // Record material usage
  let hasNegativeBalance = false;
  if (body.data.materialItems && body.data.materialItems.length > 0 && providerId) {
    const [usage] = await db.insert(materialUsageTable).values({
      boletaId: params.data.id,
      providerId,
      notes: body.data.notes ?? null,
      hasNegativeBalance: false,
    }).returning();

    for (const item of body.data.materialItems) {
      await db.insert(materialUsageItemsTable).values({
        usageId: usage.id,
        productId: item.productId,
        quantityUsed: String(item.quantityUsed),
        serialUnitId: item.serialUnitId ?? null,
      });

      // Deduct from provider stock
      const [ps] = await db.select().from(providerStockTable).where(
        and(
          eq(providerStockTable.providerId, providerId),
          eq(providerStockTable.productId, item.productId),
        ),
      );
      if (ps) {
        const newQty = parseFloat(ps.quantity ?? "0") - item.quantityUsed;
        if (newQty < 0) hasNegativeBalance = true;
        await db.update(providerStockTable).set({
          quantity: String(newQty),
          hasNegativeBalance: newQty < 0,
        }).where(
          and(
            eq(providerStockTable.providerId, providerId),
            eq(providerStockTable.productId, item.productId),
          ),
        );
      } else {
        // Provider doesn't have this product — negative balance
        hasNegativeBalance = true;
        await db.insert(providerStockTable).values({
          providerId,
          productId: item.productId,
          quantity: String(-item.quantityUsed),
          hasNegativeBalance: true,
        });
      }
    }

    if (hasNegativeBalance) {
      await db.update(materialUsageTable).set({ hasNegativeBalance: true }).where(eq(materialUsageTable.id, usage.id));
    }
  }

  const [updated] = await db
    .update(boletasTable)
    .set({
      status: "ejecutada",
      executedAt: new Date(),
      executeGpsLat: body.data.lat ?? null,
      executeGpsLng: body.data.lng ?? null,
    })
    .where(eq(boletasTable.id, params.data.id))
    .returning();

  const noteText = hasNegativeBalance ? "Saldo negativo detectado en inventario del proveedor" : null;
  await addHistory(params.data.id, "Ejecutada", b.status, "ejecutada", user.username, user.role, body.data.lat, body.data.lng, noteText);
  res.json(formatBoleta(updated));
});

// POST /boletas/:id/cancel
router.post("/boletas/:id/cancel", requireAuth, async (req, res): Promise<void> => {
  const user = (req as AuthedRequest).currentUser;
  const params = CancelBoletaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const body = CancelBoletaBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [b] = await db.select().from(boletasTable).where(eq(boletasTable.id, params.data.id));
  if (!b) {
    res.status(404).json({ error: "Boleta not found" });
    return;
  }
  const [updated] = await db
    .update(boletasTable)
    .set({ status: "cancelada", cancelReason: body.data.reason })
    .where(eq(boletasTable.id, params.data.id))
    .returning();
  await addHistory(params.data.id, "Cancelada", b.status, "cancelada", user.username, user.role, body.data.lat, body.data.lng, body.data.reason);
  res.json(formatBoleta(updated));
});

// POST /boletas/:id/reschedule
router.post("/boletas/:id/reschedule", requireAuth, async (req, res): Promise<void> => {
  const user = (req as AuthedRequest).currentUser;
  const params = RescheduleBoletaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const body = RescheduleBoletaBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [b] = await db.select().from(boletasTable).where(eq(boletasTable.id, params.data.id));
  if (!b) {
    res.status(404).json({ error: "Boleta not found" });
    return;
  }
  const [updated] = await db
    .update(boletasTable)
    .set({
      status: "reprogramacion_pendiente",
      rescheduleDate: new Date(body.data.rescheduleDate),
      rescheduleReason: body.data.reason,
    })
    .where(eq(boletasTable.id, params.data.id))
    .returning();
  await addHistory(params.data.id, "Reprogramación solicitada", b.status, "reprogramacion_pendiente", user.username, user.role, null, null, body.data.reason);
  res.json(formatBoleta(updated));
});

// POST /boletas/:id/reschedule/approve
router.post("/boletas/:id/reschedule/approve", requireAuth, async (req, res): Promise<void> => {
  const user = (req as AuthedRequest).currentUser;
  if (user.role !== "admin" && user.role !== "gestor") {
    res.status(403).json({ error: "Gestor or admin only" });
    return;
  }
  const params = ApproveRescheduleParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const body = ApproveRescheduleBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [b] = await db.select().from(boletasTable).where(eq(boletasTable.id, params.data.id));
  if (!b) {
    res.status(404).json({ error: "Boleta not found" });
    return;
  }

  const newStatus = body.data.approved ? "reprogramada" : "asignada";
  const [updated] = await db
    .update(boletasTable)
    .set({ status: newStatus as "reprogramada" | "asignada" })
    .where(eq(boletasTable.id, params.data.id))
    .returning();

  const event = body.data.approved ? "Reprogramación aprobada" : "Reprogramación rechazada";
  await addHistory(params.data.id, event, b.status, newStatus, user.username, user.role, null, null, body.data.rejectionReason ?? null);
  res.json(formatBoleta(updated));
});

// POST /boletas/:id/reassign
router.post("/boletas/:id/reassign", requireAuth, async (req, res): Promise<void> => {
  const user = (req as AuthedRequest).currentUser;
  if (user.role !== "admin" && user.role !== "gestor") {
    res.status(403).json({ error: "Gestor or admin only" });
    return;
  }
  const params = ReassignBoletaParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const body = ReassignBoletaBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const [b] = await db.select().from(boletasTable).where(eq(boletasTable.id, params.data.id));
  if (!b) {
    res.status(404).json({ error: "Boleta not found" });
    return;
  }
  const [updated] = await db
    .update(boletasTable)
    .set({ status: "asignada", providerId: body.data.providerId })
    .where(eq(boletasTable.id, params.data.id))
    .returning();
  await addHistory(params.data.id, "Reasignada a otro proveedor", b.status, "asignada", user.username, user.role);
  res.json(formatBoleta(updated));
});

// GET /boletas/:id/whatsapp-message
router.get("/boletas/:id/whatsapp-message", requireAuth, async (req, res): Promise<void> => {
  const params = GenerateBoletaMessageParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [b] = await db.select({ boleta: boletasTable, providerName: providersTable.name })
    .from(boletasTable)
    .leftJoin(providersTable, eq(boletasTable.providerId, providersTable.id))
    .where(eq(boletasTable.id, params.data.id));
  if (!b) {
    res.status(404).json({ error: "Boleta not found" });
    return;
  }

  // Get material usage
  const usages = await db.select().from(materialUsageTable).where(eq(materialUsageTable.boletaId, params.data.id));
  let materialText = "Sin materiales declarados";
  if (usages.length > 0) {
    const items = await db.select({
      qty: materialUsageItemsTable.quantityUsed,
      name: productsTable.name,
      unit: productsTable.unit,
    })
    .from(materialUsageItemsTable)
    .leftJoin(productsTable, eq(materialUsageItemsTable.productId, productsTable.id))
    .where(eq(materialUsageItemsTable.usageId, usages[0].id));
    materialText = items.map((i) => `${parseFloat(i.qty ?? "0")} ${i.unit} de ${i.name}`).join(", ");
  }

  const [template] = await db.select().from(messageTemplatesTable);
  const defaultTemplate = "{solicitud} | {cliente} | {tipoTrabajo} | Proveedor: {proveedorNombre} | Materiales: {materialUsado}";
  const tmpl = template?.template ?? defaultTemplate;

  const message = tmpl
    .replace("{solicitud}", b.boleta.solicitud)
    .replace("{cliente}", b.boleta.cliente)
    .replace("{tipoTrabajo}", b.boleta.tipoTrabajo)
    .replace("{proveedorNombre}", b.providerName ?? "Sin proveedor")
    .replace("{materialUsado}", materialText)
    .replace("{nap}", b.boleta.nap)
    .replace("{olt}", b.boleta.olt)
    .replace("{plan}", b.boleta.codigoPlan);

  res.json({ boletaId: params.data.id, message });
});

// GET /reschedules/pending
router.get("/reschedules/pending", requireAuth, async (_req, res): Promise<void> => {
  const boletas = await db
    .select({ boleta: boletasTable, providerName: providersTable.name })
    .from(boletasTable)
    .leftJoin(providersTable, eq(boletasTable.providerId, providersTable.id))
    .where(eq(boletasTable.status, "reprogramacion_pendiente"));

  res.json(
    boletas.map((b) => ({
      boletaId: b.boleta.id,
      solicitud: b.boleta.solicitud,
      providerId: b.boleta.providerId,
      providerName: b.providerName ?? "",
      requestedDate: b.boleta.rescheduleDate?.toISOString() ?? "",
      reason: b.boleta.rescheduleReason ?? "",
      requestedAt: b.boleta.updatedAt?.toISOString() ?? "",
    })),
  );
});

// POST /usage
router.post("/usage", requireAuth, async (req, res): Promise<void> => {
  const user = (req as AuthedRequest).currentUser;
  const providerId = user.providerId ?? 0;

  interface UsageBody {
    boletaId: number;
    items: Array<{ productId: number; quantityUsed: number; serialUnitId?: number | null }>;
    notes?: string | null;
  }
  const body = req.body as UsageBody;
  if (!body.boletaId || !body.items) {
    res.status(400).json({ error: "Missing fields" });
    return;
  }

  const [usage] = await db.insert(materialUsageTable).values({
    boletaId: body.boletaId,
    providerId,
    notes: body.notes ?? null,
    hasNegativeBalance: false,
  }).returning();

  let hasNeg = false;
  for (const item of body.items) {
    await db.insert(materialUsageItemsTable).values({
      usageId: usage.id,
      productId: item.productId,
      quantityUsed: String(item.quantityUsed),
      serialUnitId: item.serialUnitId ?? null,
    });
    const [ps] = await db.select().from(providerStockTable).where(
      and(eq(providerStockTable.providerId, providerId), eq(providerStockTable.productId, item.productId)),
    );
    if (ps) {
      const newQty = parseFloat(ps.quantity ?? "0") - item.quantityUsed;
      if (newQty < 0) hasNeg = true;
      await db.update(providerStockTable).set({ quantity: String(newQty), hasNegativeBalance: newQty < 0 })
        .where(and(eq(providerStockTable.providerId, providerId), eq(providerStockTable.productId, item.productId)));
    }
  }

  if (hasNeg) {
    await db.update(materialUsageTable).set({ hasNegativeBalance: true }).where(eq(materialUsageTable.id, usage.id));
  }

  res.status(201).json({
    id: usage.id,
    boletaId: usage.boletaId,
    providerId: usage.providerId,
    providerName: null,
    items: body.items.map((i) => ({ productId: i.productId, quantityUsed: i.quantityUsed, serialUnitId: i.serialUnitId ?? null })),
    notes: usage.notes,
    hasNegativeBalance: hasNeg,
    declaredAt: usage.declaredAt?.toISOString(),
  });
});

// GET /usage/boleta/:boletaId
router.get("/usage/boleta/:boletaId", requireAuth, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.boletaId) ? req.params.boletaId[0] : req.params.boletaId;
  const boletaId = parseInt(rawId, 10);
  if (isNaN(boletaId)) {
    res.status(400).json({ error: "Invalid boletaId" });
    return;
  }

  const usages = await db
    .select({ usage: materialUsageTable, providerName: providersTable.name })
    .from(materialUsageTable)
    .leftJoin(providersTable, eq(materialUsageTable.providerId, providersTable.id))
    .where(eq(materialUsageTable.boletaId, boletaId));

  const results = await Promise.all(
    usages.map(async (u) => {
      const items = await db.select().from(materialUsageItemsTable).where(eq(materialUsageItemsTable.usageId, u.usage.id));
      return {
        id: u.usage.id,
        boletaId: u.usage.boletaId,
        providerId: u.usage.providerId,
        providerName: u.providerName,
        items: items.map((i) => ({
          productId: i.productId,
          quantityUsed: parseFloat(i.quantityUsed ?? "0"),
          serialUnitId: i.serialUnitId,
        })),
        notes: u.usage.notes,
        hasNegativeBalance: u.usage.hasNegativeBalance,
        declaredAt: u.usage.declaredAt?.toISOString(),
      };
    }),
  );

  res.json(results);
});

export default router;
