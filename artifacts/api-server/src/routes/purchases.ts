import { Router } from "express";
import { db, purchasesTable, warehouseStockTable, productsTable, warehousesTable } from "@workspace/db";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import {
  CreatePurchaseBody,
  GetPurchaseParams,
  ListPurchasesQueryParams,
} from "@workspace/api-zod";
import { requireAuth } from "./auth";

const router = Router();

function formatPurchase(p: typeof purchasesTable.$inferSelect, productName?: string | null, warehouseName?: string | null) {
  return {
    id: p.id,
    warehouseId: p.warehouseId,
    warehouseName: warehouseName ?? null,
    productId: p.productId,
    productName: productName ?? null,
    quantity: parseFloat(p.quantity ?? "0"),
    unitCost: parseFloat(p.unitCost ?? "0"),
    totalCost: parseFloat(p.totalCost ?? "0"),
    supplier: p.supplier,
    invoiceNumber: p.invoiceNumber,
    purchaseDate: p.purchaseDate?.toISOString(),
    notes: p.notes,
    createdAt: p.createdAt?.toISOString(),
  };
}

// GET /purchases
router.get("/purchases", requireAuth, async (req, res): Promise<void> => {
  const query = ListPurchasesQueryParams.safeParse(req.query);
  const rows = await db
    .select({
      purchase: purchasesTable,
      productName: productsTable.name,
      warehouseName: warehousesTable.name,
    })
    .from(purchasesTable)
    .leftJoin(productsTable, eq(purchasesTable.productId, productsTable.id))
    .leftJoin(warehousesTable, eq(purchasesTable.warehouseId, warehousesTable.id))
    .orderBy(purchasesTable.purchaseDate);

  let results = rows;
  if (query.success) {
    if (query.data.warehouseId) {
      results = results.filter((r) => r.purchase.warehouseId === query.data.warehouseId);
    }
    if (query.data.from) {
      const from = new Date(query.data.from);
      results = results.filter((r) => r.purchase.purchaseDate && new Date(r.purchase.purchaseDate) >= from);
    }
    if (query.data.to) {
      const to = new Date(query.data.to);
      results = results.filter((r) => r.purchase.purchaseDate && new Date(r.purchase.purchaseDate) <= to);
    }
  }

  res.json(results.map((r) => formatPurchase(r.purchase, r.productName, r.warehouseName)));
});

// POST /purchases
router.post("/purchases", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreatePurchaseBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const qty = parsed.data.quantity;
  const unitCost = parsed.data.unitCost;
  const totalCost = qty * unitCost;

  const [purchase] = await db
    .insert(purchasesTable)
    .values({
      warehouseId: parsed.data.warehouseId,
      productId: parsed.data.productId,
      quantity: String(qty),
      unitCost: String(unitCost),
      totalCost: String(totalCost),
      supplier: parsed.data.supplier ?? null,
      invoiceNumber: parsed.data.invoiceNumber ?? null,
      purchaseDate: new Date(parsed.data.purchaseDate),
      notes: parsed.data.notes ?? null,
    })
    .returning();

  // Update warehouse stock
  const existing = await db
    .select()
    .from(warehouseStockTable)
    .where(
      and(
        eq(warehouseStockTable.warehouseId, parsed.data.warehouseId),
        eq(warehouseStockTable.productId, parsed.data.productId),
      ),
    );

  if (existing.length > 0) {
    const newQty = parseFloat(existing[0].quantity ?? "0") + qty;
    await db
      .update(warehouseStockTable)
      .set({ quantity: String(newQty) })
      .where(
        and(
          eq(warehouseStockTable.warehouseId, parsed.data.warehouseId),
          eq(warehouseStockTable.productId, parsed.data.productId),
        ),
      );
  } else {
    await db.insert(warehouseStockTable).values({
      warehouseId: parsed.data.warehouseId,
      productId: parsed.data.productId,
      quantity: String(qty),
    });
  }

  res.status(201).json(formatPurchase(purchase));
});

// GET /purchases/:id
router.get("/purchases/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetPurchaseParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [result] = await db
    .select({
      purchase: purchasesTable,
      productName: productsTable.name,
      warehouseName: warehousesTable.name,
    })
    .from(purchasesTable)
    .leftJoin(productsTable, eq(purchasesTable.productId, productsTable.id))
    .leftJoin(warehousesTable, eq(purchasesTable.warehouseId, warehousesTable.id))
    .where(eq(purchasesTable.id, params.data.id));
  if (!result) {
    res.status(404).json({ error: "Purchase not found" });
    return;
  }
  res.json(formatPurchase(result.purchase, result.productName, result.warehouseName));
});

export default router;
