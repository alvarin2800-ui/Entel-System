import { Router } from "express";
import { db, writeOffsTable, warehouseStockTable, productsTable, warehousesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import {
  CreateWriteOffBody,
  GetWriteOffParams,
  ListWriteOffsQueryParams,
} from "@workspace/api-zod";
import { requireAuth } from "./auth";

const router = Router();

function formatWriteOff(w: typeof writeOffsTable.$inferSelect, productName?: string | null, warehouseName?: string | null) {
  return {
    id: w.id,
    warehouseId: w.warehouseId,
    warehouseName: warehouseName ?? null,
    productId: w.productId,
    productName: productName ?? null,
    quantity: parseFloat(w.quantity ?? "0"),
    reason: w.reason,
    writeOffDate: w.writeOffDate?.toISOString(),
    notes: w.notes,
    createdAt: w.createdAt?.toISOString(),
  };
}

// GET /write-offs
router.get("/write-offs", requireAuth, async (req, res): Promise<void> => {
  const query = ListWriteOffsQueryParams.safeParse(req.query);
  const rows = await db
    .select({
      writeOff: writeOffsTable,
      productName: productsTable.name,
      warehouseName: warehousesTable.name,
    })
    .from(writeOffsTable)
    .leftJoin(productsTable, eq(writeOffsTable.productId, productsTable.id))
    .leftJoin(warehousesTable, eq(writeOffsTable.warehouseId, warehousesTable.id))
    .orderBy(writeOffsTable.writeOffDate);

  let results = rows;
  if (query.success) {
    if (query.data.warehouseId) {
      results = results.filter((r) => r.writeOff.warehouseId === query.data.warehouseId);
    }
    if (query.data.from) {
      const from = new Date(query.data.from);
      results = results.filter((r) => r.writeOff.writeOffDate && new Date(r.writeOff.writeOffDate) >= from);
    }
    if (query.data.to) {
      const to = new Date(query.data.to);
      results = results.filter((r) => r.writeOff.writeOffDate && new Date(r.writeOff.writeOffDate) <= to);
    }
  }

  res.json(results.map((r) => formatWriteOff(r.writeOff, r.productName, r.warehouseName)));
});

// POST /write-offs
router.post("/write-offs", requireAuth, async (req, res): Promise<void> => {
  const parsed = CreateWriteOffBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [writeOff] = await db
    .insert(writeOffsTable)
    .values({
      warehouseId: parsed.data.warehouseId,
      productId: parsed.data.productId,
      quantity: String(parsed.data.quantity),
      reason: parsed.data.reason,
      writeOffDate: new Date(parsed.data.writeOffDate),
      notes: parsed.data.notes ?? null,
    })
    .returning();

  // Reduce warehouse stock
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
    const newQty = parseFloat(existing[0].quantity ?? "0") - parsed.data.quantity;
    await db
      .update(warehouseStockTable)
      .set({ quantity: String(newQty) })
      .where(
        and(
          eq(warehouseStockTable.warehouseId, parsed.data.warehouseId),
          eq(warehouseStockTable.productId, parsed.data.productId),
        ),
      );
  }

  res.status(201).json(formatWriteOff(writeOff));
});

// GET /write-offs/:id
router.get("/write-offs/:id", requireAuth, async (req, res): Promise<void> => {
  const params = GetWriteOffParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  const [result] = await db
    .select({
      writeOff: writeOffsTable,
      productName: productsTable.name,
      warehouseName: warehousesTable.name,
    })
    .from(writeOffsTable)
    .leftJoin(productsTable, eq(writeOffsTable.productId, productsTable.id))
    .leftJoin(warehousesTable, eq(writeOffsTable.warehouseId, warehousesTable.id))
    .where(eq(writeOffsTable.id, params.data.id));
  if (!result) {
    res.status(404).json({ error: "Write-off not found" });
    return;
  }
  res.json(formatWriteOff(result.writeOff, result.productName, result.warehouseName));
});

export default router;
