import {
  pgTable,
  serial,
  integer,
  text,
  boolean,
  doublePrecision,
  timestamp,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const boletasTable = pgTable("boletas", {
  id: serial("id").primaryKey(),
  solicitud: text("solicitud").notNull().unique(),
  cliente: text("cliente").notNull(),
  vendedor: text("vendedor").notNull().default(""),
  ubicacion: text("ubicacion").notNull(),
  lat: doublePrecision("lat").notNull(),
  lng: doublePrecision("lng").notNull(),
  fechaCreacion: timestamp("fecha_creacion", { withTimezone: true }).notNull(),
  nroContacto: text("nro_contacto").notNull().default(""),
  nap: text("nap").notNull().default(""),
  codigoPlan: text("codigo_plan").notNull().default(""),
  tipoPlan: text("tipo_plan").notNull().default(""),
  tipoTrabajo: text("tipo_trabajo").notNull().default(""),
  olt: text("olt").notNull().default(""),
  cantidadStb: integer("cantidad_stb").notNull().default(0),
  status: text("status", {
    enum: [
      "creada",
      "asignada",
      "en_proceso",
      "ejecutada",
      "cancelada",
      "reprogramada",
      "reprogramacion_pendiente",
    ],
  })
    .notNull()
    .default("creada"),
  providerId: integer("provider_id"),
  cancelReason: text("cancel_reason"),
  rescheduleDate: timestamp("reschedule_date", { withTimezone: true }),
  rescheduleReason: text("reschedule_reason"),
  isFalla: boolean("is_falla").notNull().default(false),
  startedAt: timestamp("started_at", { withTimezone: true }),
  executedAt: timestamp("executed_at", { withTimezone: true }),
  startGpsLat: doublePrecision("start_gps_lat"),
  startGpsLng: doublePrecision("start_gps_lng"),
  executeGpsLat: doublePrecision("execute_gps_lat"),
  executeGpsLng: doublePrecision("execute_gps_lng"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
});

export const boletaHistoryTable = pgTable("boleta_history", {
  id: serial("id").primaryKey(),
  boletaId: integer("boleta_id").notNull(),
  event: text("event").notNull(),
  fromStatus: text("from_status"),
  toStatus: text("to_status").notNull(),
  performedBy: text("performed_by").notNull(),
  performedByRole: text("performed_by_role"),
  gpsLat: doublePrecision("gps_lat"),
  gpsLng: doublePrecision("gps_lng"),
  notes: text("notes"),
  performedAt: timestamp("performed_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const insertBoletaSchema = createInsertSchema(boletasTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertBoletaHistorySchema = createInsertSchema(
  boletaHistoryTable,
).omit({ id: true, performedAt: true });

export type InsertBoleta = z.infer<typeof insertBoletaSchema>;
export type Boleta = typeof boletasTable.$inferSelect;
export type BoletaHistory = typeof boletaHistoryTable.$inferSelect;
