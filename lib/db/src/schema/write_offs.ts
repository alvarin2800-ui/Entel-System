import {
  pgTable,
  serial,
  integer,
  numeric,
  text,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const writeOffsTable = pgTable("write_offs", {
  id: serial("id").primaryKey(),
  warehouseId: integer("warehouse_id").notNull(),
  productId: integer("product_id").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
  reason: text("reason").notNull(),
  writeOffDate: timestamp("write_off_date", { withTimezone: true }).notNull(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertWriteOffSchema = createInsertSchema(writeOffsTable).omit({
  id: true,
  createdAt: true,
});

export type InsertWriteOff = z.infer<typeof insertWriteOffSchema>;
export type WriteOff = typeof writeOffsTable.$inferSelect;
