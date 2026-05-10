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

export const assignmentsTable = pgTable("assignments", {
  id: serial("id").primaryKey(),
  providerId: integer("provider_id").notNull(),
  warehouseId: integer("warehouse_id").notNull(),
  notes: text("notes"),
  assignedAt: timestamp("assigned_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const assignmentItemsTable = pgTable("assignment_items", {
  id: serial("id").primaryKey(),
  assignmentId: integer("assignment_id").notNull(),
  productId: integer("product_id").notNull(),
  quantity: numeric("quantity", { precision: 12, scale: 3 }).notNull(),
});

export const insertAssignmentSchema = createInsertSchema(assignmentsTable).omit(
  {
    id: true,
    createdAt: true,
  },
);

export const insertAssignmentItemSchema = createInsertSchema(
  assignmentItemsTable,
).omit({ id: true });

export type InsertAssignment = z.infer<typeof insertAssignmentSchema>;
export type Assignment = typeof assignmentsTable.$inferSelect;
export type AssignmentItem = typeof assignmentItemsTable.$inferSelect;
