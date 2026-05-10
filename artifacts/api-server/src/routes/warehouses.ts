import { Router } from "express";
import { db, warehousesTable, warehouseStockTable, productsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateWarehouseBody,
  GetWarehouseParams,
  UpdateWarehouseParams,
  UpdateWarehouseBody,
  DeleteWarehouseParams,
} from "@workspace/api-zod";
import { requireAuth } from "./auth";

const router = Router();

// GET /warehouses
router.get("/warehouses", requireAuth, async (_req, res): Promise<void> => {
  const warehouses = await db.select().from(warehousesTable);
  res.json(
    warehouses.map((w) => ({
      id: w.id,
      name: w.name,
      location: w.location,
      description: w.description,
      createdAt: w.createdAt?.toISOString(),
    })),
  );
});

// POST /warehouses
router.post("/warehouses", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateWarehouseBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [w] = await db
    .insert(warehousesTable)
    .values({
      name: parsed.data.name,
      location: parsed.data.location,
      description: parsed.data.description ?? null,
    })
    .returning();
  res.status(201).json({
    id: w.id,
    name: w.name,
    location: w.location,
    description: w.description,
    createdAt: w.createdAt?.toISOString(),
  });
});

// GET /warehouses/:id
router.get("/warehouses/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetWarehouseParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [w] = await db
    .select()
    .from(warehousesTable)
    .where(eq(warehousesTable.id, params.data.id));
  if (!w) {
    res.status(404).json({ error: "Warehouse not found" });
    return;
  }
  res.json({
    id: w.id,
    name: w.name,
    location: w.location,
    description: w.description,
    createdAt: w.createdAt?.toISOString(),
  });
});

// PATCH /warehouses/:id
router.patch(
  "/warehouses/:id",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = UpdateWarehouseParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const parsed = UpdateWarehouseBody.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.message });
      return;
    }
    const updates: Partial<{ name: string; location: string; description: string | null }> = {};
    if (parsed.data.name) updates.name = parsed.data.name;
    if (parsed.data.location) updates.location = parsed.data.location;
    if (parsed.data.description !== undefined) updates.description = parsed.data.description;

    const [w] = await db
      .update(warehousesTable)
      .set(updates)
      .where(eq(warehousesTable.id, params.data.id))
      .returning();
    if (!w) {
      res.status(404).json({ error: "Warehouse not found" });
      return;
    }
    res.json({
      id: w.id,
      name: w.name,
      location: w.location,
      description: w.description,
      createdAt: w.createdAt?.toISOString(),
    });
  },
);

// DELETE /warehouses/:id
router.delete(
  "/warehouses/:id",
  requireAuth,
  async (req, res): Promise<void> => {
    const params = DeleteWarehouseParams.safeParse(req.params);
    if (!params.success) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    await db
      .delete(warehousesTable)
      .where(eq(warehousesTable.id, params.data.id));
    res.json({ success: true });
  },
);

// GET /warehouses/:id/stock
router.get(
  "/warehouses/:id/stock",
  requireAuth,
  async (req, res): Promise<void> => {
    const rawId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;
    const warehouseId = parseInt(rawId, 10);
    if (isNaN(warehouseId)) {
      res.status(400).json({ error: "Invalid id" });
      return;
    }
    const stock = await db
      .select({
        productId: warehouseStockTable.productId,
        productName: productsTable.name,
        unit: productsTable.unit,
        quantity: warehouseStockTable.quantity,
        minStock: productsTable.minStock,
        eoqReorderPoint: productsTable.eoqReorderPoint,
      })
      .from(warehouseStockTable)
      .leftJoin(
        productsTable,
        eq(warehouseStockTable.productId, productsTable.id),
      )
      .where(eq(warehouseStockTable.warehouseId, warehouseId));

    res.json(
      stock.map((s) => ({
        productId: s.productId,
        productName: s.productName ?? "",
        unit: s.unit ?? "unidad",
        quantity: parseFloat(s.quantity ?? "0"),
        minStock: parseFloat(s.minStock ?? "0"),
        eoqReorderPoint: parseFloat(s.eoqReorderPoint ?? "0"),
        isLowStock:
          parseFloat(s.quantity ?? "0") <=
          parseFloat(s.eoqReorderPoint ?? "0"),
      })),
    );
  },
);

export default router;
