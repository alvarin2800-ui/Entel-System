import { Router } from "express";
import { db, providersTable, providerStockTable, productsTable, boletasTable, boletaHistoryTable, materialUsageItemsTable, materialUsageTable } from "@workspace/db";
import { eq, and, gte, lte, count, avg, sql } from "drizzle-orm";
import {
  CreateProviderBody,
  GetProviderParams,
  UpdateProviderParams,
  UpdateProviderBody,
  DeleteProviderParams,
  ListProvidersQueryParams,
} from "@workspace/api-zod";
import { requireAuth } from "./auth";

const router = Router();

// GET /providers
router.get("/providers", requireAuth, async (req, res): Promise<void> => {
  const query = ListProvidersQueryParams.safeParse(req.query);
  let providers;
  if (query.success && query.data.active !== null && query.data.active !== undefined) {
    providers = await db
      .select()
      .from(providersTable)
      .where(eq(providersTable.isActive, query.data.active));
  } else {
    providers = await db.select().from(providersTable);
  }
  res.json(
    providers.map((p) => ({
      id: p.id,
      name: p.name,
      rut: p.rut,
      phone: p.phone,
      email: p.email,
      isActive: p.isActive,
      createdAt: p.createdAt?.toISOString(),
    })),
  );
});

// POST /providers
router.post("/providers", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateProviderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [p] = await db
    .insert(providersTable)
    .values({
      name: parsed.data.name,
      rut: parsed.data.rut,
      phone: parsed.data.phone,
      email: parsed.data.email ?? null,
    })
    .returning();
  res.status(201).json({
    id: p.id,
    name: p.name,
    rut: p.rut,
    phone: p.phone,
    email: p.email,
    isActive: p.isActive,
    createdAt: p.createdAt?.toISOString(),
  });
});

// GET /providers/:id
router.get("/providers/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetProviderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [p] = await db
    .select()
    .from(providersTable)
    .where(eq(providersTable.id, params.data.id));
  if (!p) {
    res.status(404).json({ error: "Provider not found" });
    return;
  }
  res.json({
    id: p.id,
    name: p.name,
    rut: p.rut,
    phone: p.phone,
    email: p.email,
    isActive: p.isActive,
    createdAt: p.createdAt?.toISOString(),
  });
});

// PATCH /providers/:id
router.patch("/providers/:id", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateProviderParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parsed = UpdateProviderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const updates: Partial<{ name: string; rut: string; phone: string; email: string | null; isActive: boolean }> = {};
  if (parsed.data.name) updates.name = parsed.data.name;
  if (parsed.data.rut) updates.rut = parsed.data.rut;
  if (parsed.data.phone) updates.phone = parsed.data.phone;
  if (parsed.data.email !== undefined) updates.email = parsed.data.email;
  if (parsed.data.isActive !== undefined) updates.isActive = parsed.data.isActive;

  const [p] = await db
    .update(providersTable)
    .set(updates)
    .where(eq(providersTable.id, params.data.id))
    .returning();
  if (!p) {
    res.status(404).json({ error: "Provider not found" });
    return;
  }
  res.json({
    id: p.id,
    name: p.name,
    rut: p.rut,
    phone: p.phone,
    email: p.email,
    isActive: p.isActive,
    createdAt: p.createdAt?.toISOString(),
  });
});

// DELETE /providers/:id
router.delete(
  "/providers/:id",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = DeleteProviderParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    await db
      .delete(providersTable)
      .where(eq(providersTable.id, params.data.id));
    res.json({ success: true });
  },
);

// GET /providers/:id/inventory
router.get(
  "/providers/:id/inventory",
  requireAuth,
  async (req, res): Promise<void> => {
    const rawId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;
    const providerId = parseInt(rawId, 10);
    if (isNaN(providerId)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const stock = await db
      .select({
        productId: providerStockTable.productId,
        productName: productsTable.name,
        unit: productsTable.unit,
        quantity: providerStockTable.quantity,
        hasNegativeBalance: providerStockTable.hasNegativeBalance,
      })
      .from(providerStockTable)
      .leftJoin(productsTable, eq(providerStockTable.productId, productsTable.id))
      .where(eq(providerStockTable.providerId, providerId));
    res.json(
      stock.map((s) => ({
        productId: s.productId,
        productName: s.productName ?? "",
        unit: s.unit ?? "unidad",
        quantity: parseFloat(s.quantity ?? "0"),
        hasNegativeBalance: s.hasNegativeBalance,
      })),
    );
  },
);

// GET /providers/:id/kpis
router.get("/providers/:id/kpis", requireAuth, async (req, res): Promise<void> => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const providerId = parseInt(rawId, 10);
  if (isNaN(providerId)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [provider] = await db.select().from(providersTable).where(eq(providersTable.id, providerId));
  if (!provider) {
    res.status(404).json({ error: "Provider not found" });
    return;
  }

  const boletas = await db.select().from(boletasTable).where(eq(boletasTable.providerId, providerId));
  const total = boletas.length;
  const executed = boletas.filter(b => b.status === "ejecutada").length;
  const cancelled = boletas.filter(b => b.status === "cancelada").length;
  const rescheduled = boletas.filter(b => b.status === "reprogramada").length;
  const executionRate = total > 0 ? (executed / total) * 100 : 0;

  // Average SLA in hours
  const executedWithStart = boletas.filter(b => b.status === "ejecutada" && b.startedAt && b.executedAt);
  const avgSlaMs = executedWithStart.length > 0
    ? executedWithStart.reduce((acc, b) => {
        const diff = new Date(b.executedAt!).getTime() - new Date(b.startedAt!).getTime();
        return acc + diff;
      }, 0) / executedWithStart.length
    : 0;
  const avgSlaHours = avgSlaMs / (1000 * 60 * 60);

  // Early failure rate: falla boletas within 30 days of a previous execution at same address
  const earlyFailureRate = 0; // Simplified

  res.json({
    providerId,
    providerName: provider.name,
    totalBoletas: total,
    executed,
    cancelled,
    rescheduled,
    executionRate: Math.round(executionRate * 10) / 10,
    avgSlaHours: Math.round(avgSlaHours * 10) / 10,
    earlyFailureRate,
    period: "all_time",
  });
});

export default router;
