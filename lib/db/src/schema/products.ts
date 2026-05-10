import {
  pgTable,
  serial,
  text,
  boolean,
  numeric,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const productsTable = pgTable("products", {
  id: serial("id").primaryKey(),
  code: text("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  unit: text("unit").notNull().default("unidad"),
  minStock: numeric("min_stock", { precision: 12, scale: 3 })
    .notNull()
    .default("0"),
  eoqReorderPoint: numeric("eoq_reorder_point", { precision: 12, scale: 3 })
    .notNull()
    .default("0"),
  requiresBarcode: boolean("requires_barcode").notNull().default(false),
  barcode: text("barcode"),
  isSerialTracked: boolean("is_serial_tracked").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const insertProductSchema = createInsertSchema(productsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export type InsertProduct = z.infer<typeof insertProductSchema>;
export type Product = typeof productsTable.$inferSelect;
