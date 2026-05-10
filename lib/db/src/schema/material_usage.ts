import {
  pgTable,
  serial,
  integer,
  numeric,
  boolean,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const materialUsageTable = pgTable("material_usage", {
  id: serial("id").primaryKey(),
  boletaId: integer("boleta_id").notNull(),
  providerId: integer("provider_id").notNull(),
  notes: text("notes"),
  hasNegativeBalance: boolean("has_negative_balance").notNull().default(false),
  declaredAt: timestamp("declared_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const materialUsageItemsTable = pgTable("material_usage_items", {
  id: serial("id").primaryKey(),
  usageId: integer("usage_id").notNull(),
  productId: integer("product_id").notNull(),
  quantityUsed: numeric("quantity_used", { precision: 12, scale: 3 }).notNull(),
  serialUnitId: integer("serial_unit_id"),
});

export const insertMaterialUsageSchema = createInsertSchema(
  materialUsageTable,
).omit({
  id: true,
  declaredAt: true,
});

export const insertMaterialUsageItemSchema = createInsertSchema(
  materialUsageItemsTable,
).omit({ id: true });

export type InsertMaterialUsage = z.infer<typeof insertMaterialUsageSchema>;
export type MaterialUsage = typeof materialUsageTable.$inferSelect;
export type MaterialUsageItem = typeof materialUsageItemsTable.$inferSelect;
