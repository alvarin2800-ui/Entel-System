import { Router } from "express";
import { db, productsTable, warehouseStockTable, warehousesTable, serialUnitsTable } from "@workspace/db";
import { eq, sql, and, lte } from "drizzle-orm";
import {
  CreateProductBody,
  GetProductParams,
  UpdateProductParams,
  UpdateProductBody,
  DeleteProductParams,
  GetProductByBarcodeParams,
  ListProductsQueryParams,
  CreateSerialUnitBody,
  GetSerialUnitParams,
  UpdateSerialUnitParams,
  UpdateSerialUnitBody,
  ListSerialUnitsQueryParams,
} from "@workspace/api-zod";
import { requireAuth } from "./auth";

const router = Router();

function formatProduct(p: typeof productsTable.$inferSelect, totalStock?: number) {
  return {
    id: p.id,
    code: p.code,
    name: p.name,
    description: p.description,
    unit: p.unit,
    minStock: parseFloat(p.minStock ?? "0"),
    eoqReorderPoint: parseFloat(p.eoqReorderPoint ?? "0"),
    requiresBarcode: p.requiresBarcode,
    barcode: p.barcode,
    isSerialTracked: p.isSerialTracked,
    createdAt: p.createdAt?.toISOString(),
    totalStock: totalStock ?? null,
  };
}

// GET /products
router.get("/products", requireAuth, async (req, res): Promise<void> => {
  const query = ListProductsQueryParams.safeParse(req.query);
  let products = await db.select().from(productsTable);

  if (query.success) {
    if (query.data.requiresBarcode !== null && query.data.requiresBarcode !== undefined) {
      products = products.filter((p) => p.requiresBarcode === query.data.requiresBarcode);
    }
    if (query.data.isSerialTracked !== null && query.data.isSerialTracked !== undefined) {
      products = products.filter((p) => p.isSerialTracked === query.data.isSerialTracked);
    }
  }

  res.json(products.map((p) => formatProduct(p)));
});

// POST /products
router.post("/products", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [p] = await db
    .insert(productsTable)
    .values({
      code: parsed.data.code,
      name: parsed.data.name,
      description: parsed.data.description ?? null,
      unit: parsed.data.unit,
      minStock: String(parsed.data.minStock ?? 0),
      eoqReorderPoint: String(parsed.data.eoqReorderPoint ?? 0),
      requiresBarcode: parsed.data.requiresBarcode ?? false,
      barcode: parsed.data.barcode ?? null,
      isSerialTracked: parsed.data.isSerialTracked ?? false,
    })
    .returning();
  res.status(201).json(formatProduct(p));
});

// GET /products/low-stock
router.get("/products/low-stock", requireAuth, async (_req, res): Promise<void> => {
  const stockRows = await db
    .select({
      productId: warehouseStockTable.productId,
      warehouseId: warehouseStockTable.warehouseId,
      warehouseName: warehousesTable.name,
      productName: productsTable.name,
      unit: productsTable.unit,
      quantity: warehouseStockTable.quantity,
      minStock: productsTable.minStock,
      eoqReorderPoint: productsTable.eoqReorderPoint,
    })
    .from(warehouseStockTable)
    .leftJoin(productsTable, eq(warehouseStockTable.productId, productsTable.id))
    .leftJoin(warehousesTable, eq(warehouseStockTable.warehouseId, warehousesTable.id));

  const lowStock = stockRows.filter(
    (s) => parseFloat(s.quantity ?? "0") <= parseFloat(s.eoqReorderPoint ?? "0"),
  );
  res.json(
    lowStock.map((s) => ({
      productId: s.productId,
      productName: s.productName ?? "",
      unit: s.unit ?? "unidad",
      currentStock: parseFloat(s.quantity ?? "0"),
      minStock: parseFloat(s.minStock ?? "0"),
      eoqReorderPoint: parseFloat(s.eoqReorderPoint ?? "0"),
      warehouseId: s.warehouseId,
      warehouseName: s.warehouseName ?? "",
    })),
  );
});

// GET /products/by-barcode/:barcode
router.get("/products/by-barcode/:barcode", requireAuth, async (req, res): Promise<void> => {
  const params = GetProductByBarcodeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid barcode" });
    return;
  }
  const [p] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.barcode, params.data.barcode));
  if (!p) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  res.json(formatProduct(p));
});

// GET /products/serial-units
router.get("/products/serial-units", requireAuth, async (req, res): Promise<void> => {
  const query = ListSerialUnitsQueryParams.safeParse(req.query);
  let units = await db
    .select({
      unit: serialUnitsTable,
      productName: productsTable.name,
    })
    .from(serialUnitsTable)
    .leftJoin(productsTable, eq(serialUnitsTable.productId, productsTable.id));

  if (query.success) {
    if (query.data.productId) {
      units = units.filter((u) => u.unit.productId === query.data.productId);
    }
    if (query.data.status) {
      units = units.filter((u) => u.unit.status === query.data.status);
    }
    if (query.data.providerId) {
      units = units.filter((u) => u.unit.providerId === query.data.providerId);
    }
  }

  res.json(
    units.map((u) => ({
      id: u.unit.id,
      productId: u.unit.productId,
      productName: u.productName,
      serialNumber: u.unit.serialNumber,
      macAddress: u.unit.macAddress,
      status: u.unit.status,
      providerId: u.unit.providerId,
      warehouseId: u.unit.warehouseId,
      boletaId: u.unit.boletaId,
      createdAt: u.unit.createdAt?.toISOString(),
    })),
  );
});

// POST /products/serial-units
router.post("/products/serial-units", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateSerialUnitBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [u] = await db
    .insert(serialUnitsTable)
    .values({
      productId: parsed.data.productId,
      serialNumber: parsed.data.serialNumber,
      macAddress: parsed.data.macAddress ?? null,
      warehouseId: parsed.data.warehouseId ?? null,
      status: "in_stock",
    })
    .returning();
  res.status(201).json({
    id: u.id,
    productId: u.productId,
    productName: null,
    serialNumber: u.serialNumber,
    macAddress: u.macAddress,
    status: u.status,
    providerId: u.providerId,
    warehouseId: u.warehouseId,
    boletaId: u.boletaId,
    createdAt: u.createdAt?.toISOString(),
  });
});

// GET /products/serial-units/:id
router.get("/products/serial-units/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetSerialUnitParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [result] = await db
    .select({
      unit: serialUnitsTable,
      productName: productsTable.name,
    })
    .from(serialUnitsTable)
    .leftJoin(productsTable, eq(serialUnitsTable.productId, productsTable.id))
    .where(eq(serialUnitsTable.id, params.data.id));
  if (!result) {
    res.status(404).json({ error: "Serial unit not found" });
    return;
  }
  res.json({
    id: result.unit.id,
    productId: result.unit.productId,
    productName: result.productName,
    serialNumber: result.unit.serialNumber,
    macAddress: result.unit.macAddress,
    status: result.unit.status,
    providerId: result.unit.providerId,
    warehouseId: result.unit.warehouseId,
    boletaId: result.unit.boletaId,
    createdAt: result.unit.createdAt?.toISOString(),
  });
});

// PATCH /products/serial-units/:id
router.patch("/products/serial-units/:id", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateSerialUnitParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parsed = UpdateSerialUnitBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [u] = await db
    .update(serialUnitsTable)
    .set({
      ...(parsed.data.status ? { status: parsed.data.status as "in_stock" | "assigned" | "installed" | "returned" | "written_off" } : {}),
      ...(parsed.data.providerId !== undefined ? { providerId: parsed.data.providerId } : {}),
      ...(parsed.data.warehouseId !== undefined ? { warehouseId: parsed.data.warehouseId } : {}),
      ...(parsed.data.boletaId !== undefined ? { boletaId: parsed.data.boletaId } : {}),
    })
    .where(eq(serialUnitsTable.id, params.data.id))
    .returning();
  if (!u) {
    res.status(404).json({ error: "Serial unit not found" });
    return;
  }
  res.json({
    id: u.id,
    productId: u.productId,
    productName: null,
    serialNumber: u.serialNumber,
    macAddress: u.macAddress,
    status: u.status,
    providerId: u.providerId,
    warehouseId: u.warehouseId,
    boletaId: u.boletaId,
    createdAt: u.createdAt?.toISOString(),
  });
});

// GET /products/:id
router.get("/products/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [p] = await db
    .select()
    .from(productsTable)
    .where(eq(productsTable.id, params.data.id));
  if (!p) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  res.json(formatProduct(p));
});

// PATCH /products/:id
router.patch("/products/:id", requireAuth, async (req, res): Promise<void> => {
  const params = UpdateProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const parsed = UpdateProductBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const data = parsed.data;
  const [p] = await db
    .update(productsTable)
    .set({
      ...(data.code ? { code: data.code } : {}),
      ...(data.name ? { name: data.name } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.unit ? { unit: data.unit } : {}),
      ...(data.minStock !== undefined ? { minStock: String(data.minStock) } : {}),
      ...(data.eoqReorderPoint !== undefined ? { eoqReorderPoint: String(data.eoqReorderPoint) } : {}),
      ...(data.requiresBarcode !== undefined ? { requiresBarcode: data.requiresBarcode } : {}),
      ...(data.barcode !== undefined ? { barcode: data.barcode } : {}),
      ...(data.isSerialTracked !== undefined ? { isSerialTracked: data.isSerialTracked } : {}),
    })
    .where(eq(productsTable.id, params.data.id))
    .returning();
  if (!p) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  res.json(formatProduct(p));
});

// DELETE /products/:id
router.delete("/products/:id", requireAuth, async (req, res): Promise<void> => {
  const params = DeleteProductParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  await db.delete(productsTable).where(eq(productsTable.id, params.data.id));
  res.json({ success: true });
});

export default router;
