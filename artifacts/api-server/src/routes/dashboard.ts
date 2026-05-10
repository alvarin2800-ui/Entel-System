import { Router } from "express";
import { db, boletasTable, providersTable, warehouseStockTable, productsTable, boletaHistoryTable } from "@workspace/db";
import { eq, sql, and, lte, desc } from "drizzle-orm";
import { requireAuth } from "./auth";

const router = Router();

// GET /dashboard/summary
router.get("/dashboard/summary", requireAuth, async (_req, res): Promise<void> => {
  const allBoletas = await db.select().from(boletasTable);
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const totalBoletas = allBoletas.length;
  const boletasCreadas = allBoletas.filter((b) => b.status === "creada").length;
  const boletasEjecutadas = allBoletas.filter((b) => b.status === "ejecutada").length;
  const boletasHoy = allBoletas.filter((b) => b.fechaCreacion && new Date(b.fechaCreacion) >= today).length;
  const pendingReschedules = allBoletas.filter((b) => b.status === "reprogramacion_pendiente").length;

  const allProviders = await db.select().from(providersTable);
  const totalProviders = allProviders.length;
  const activeProviders = allProviders.filter((p) => p.isActive).length;

  // Count low stock
  const stockRows = await db
    .select({
      quantity: warehouseStockTable.quantity,
      eoqReorderPoint: productsTable.eoqReorderPoint,
    })
    .from(warehouseStockTable)
    .leftJoin(productsTable, eq(warehouseStockTable.productId, productsTable.id));

  const lowStockAlerts = stockRows.filter(
    (s) => parseFloat(s.quantity ?? "0") <= parseFloat(s.eoqReorderPoint ?? "0"),
  ).length;

  res.json({
    totalBoletas,
    boletasCreadas,
    boletasEjecutadas,
    totalProviders,
    activeProviders,
    lowStockAlerts,
    pendingReschedules,
    boletasHoy,
  });
});

// GET /dashboard/recent-activity
router.get("/dashboard/recent-activity", requireAuth, async (_req, res): Promise<void> => {
  const history = await db
    .select()
    .from(boletaHistoryTable)
    .orderBy(desc(boletaHistoryTable.performedAt))
    .limit(20);

  res.json(
    history.map((h) => ({
      id: h.id,
      type: h.event,
      description: `Boleta #${h.boletaId}: ${h.event} (${h.fromStatus ?? "inicio"} → ${h.toStatus})`,
      relatedId: h.boletaId,
      relatedType: "boleta",
      performedBy: h.performedBy,
      occurredAt: h.performedAt?.toISOString(),
    })),
  );
});

// GET /dashboard/boletas-by-type
router.get("/dashboard/boletas-by-type", requireAuth, async (_req, res): Promise<void> => {
  const boletas = await db.select().from(boletasTable);
  const byTypeMap = new Map<string, number>();
  for (const b of boletas) {
    const tipo = b.tipoTrabajo || "Sin tipo";
    byTypeMap.set(tipo, (byTypeMap.get(tipo) ?? 0) + 1);
  }
  res.json(
    Array.from(byTypeMap.entries()).map(([tipoTrabajo, count]) => ({
      tipoTrabajo,
      count,
    })),
  );
});

// GET /dashboard/boletas-by-status
router.get("/dashboard/boletas-by-status", requireAuth, async (_req, res): Promise<void> => {
  const boletas = await db.select().from(boletasTable);
  const byStatusMap = new Map<string, number>();
  for (const b of boletas) {
    byStatusMap.set(b.status, (byStatusMap.get(b.status) ?? 0) + 1);
  }
  res.json(
    Array.from(byStatusMap.entries()).map(([status, count]) => ({ status, count })),
  );
});

export default router;
