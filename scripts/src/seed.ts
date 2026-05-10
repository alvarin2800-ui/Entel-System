import bcrypt from "bcryptjs";
import { db, usersTable, providersTable, warehousesTable, productsTable, messageTemplatesTable } from "@workspace/db";
import { eq } from "drizzle-orm";

async function seed() {
  console.log("Seeding database...");

  // Create admin user
  const existing = await db.select().from(usersTable).where(eq(usersTable.username, "admin"));
  if (existing.length === 0) {
    const hash = await bcrypt.hash("admin123", 10);
    await db.insert(usersTable).values({
      username: "admin",
      passwordHash: hash,
      role: "admin",
      isActive: true,
    });
    console.log("Created admin user (username: admin, password: admin123)");
  } else {
    console.log("Admin user already exists");
  }

  // Create gestor user
  const gestor = await db.select().from(usersTable).where(eq(usersTable.username, "gestor"));
  if (gestor.length === 0) {
    const hash = await bcrypt.hash("gestor123", 10);
    await db.insert(usersTable).values({
      username: "gestor",
      passwordHash: hash,
      role: "gestor",
      isActive: true,
    });
    console.log("Created gestor user (username: gestor, password: gestor123)");
  }

  // Create sample providers
  const existingProviders = await db.select().from(providersTable);
  if (existingProviders.length === 0) {
    await db.insert(providersTable).values([
      { name: "Juan Pérez", rut: "12.345.678-9", phone: "+56912345678", email: "juan@example.com", isActive: true },
      { name: "María González", rut: "98.765.432-1", phone: "+56987654321", email: "maria@example.com", isActive: true },
      { name: "Carlos Rodríguez", rut: "11.222.333-4", phone: "+56911223344", email: "carlos@example.com", isActive: true },
    ]);
    console.log("Created 3 sample providers");
  }

  // Create main warehouse
  const existingWarehouses = await db.select().from(warehousesTable);
  if (existingWarehouses.length === 0) {
    await db.insert(warehousesTable).values([
      { name: "Bodega Central", location: "Santiago, RM", description: "Bodega principal de la empresa" },
    ]);
    console.log("Created main warehouse");
  }

  // Create sample products
  const existingProducts = await db.select().from(productsTable);
  if (existingProducts.length === 0) {
    await db.insert(productsTable).values([
      { code: "ONT-001", name: "ONT GPON Estándar", unit: "unidad", minStock: "5", eoqReorderPoint: "10", requiresBarcode: true, isSerialTracked: true },
      { code: "IPTV-001", name: "STB IPTV HD", unit: "unidad", minStock: "5", eoqReorderPoint: "10", requiresBarcode: true, isSerialTracked: true },
      { code: "CABLE-FO", name: "Cable Fibra Óptica", unit: "metros", minStock: "100", eoqReorderPoint: "200", requiresBarcode: false, isSerialTracked: false },
      { code: "CONEC-SC", name: "Conector SC/APC", unit: "unidad", minStock: "20", eoqReorderPoint: "50", requiresBarcode: false, isSerialTracked: false },
      { code: "SPLITTER-1-8", name: "Splitter 1:8", unit: "unidad", minStock: "10", eoqReorderPoint: "20", requiresBarcode: false, isSerialTracked: false },
      { code: "DROP-02", name: "Cable Drop 2mm", unit: "metros", minStock: "200", eoqReorderPoint: "500", requiresBarcode: false, isSerialTracked: false },
      { code: "CAJA-NAP", name: "Caja NAP 8 Puertos", unit: "unidad", minStock: "5", eoqReorderPoint: "15", requiresBarcode: false, isSerialTracked: false },
    ]);
    console.log("Created 7 sample products");
  }

  // Create default WhatsApp message template
  const existingTemplates = await db.select().from(messageTemplatesTable);
  if (existingTemplates.length === 0) {
    await db.insert(messageTemplatesTable).values({
      template: "Estimado/a {cliente}, le informamos que su solicitud N° {solicitud} de tipo *{tipoTrabajo}* ha sido gestionada por nuestro técnico {proveedorNombre}.\n\nMateriales instalados: {materialUsado}\n\nNAP: {nap} | OLT: {olt} | Plan: {plan}\n\nGracias por preferir nuestros servicios.",
    });
    console.log("Created default WhatsApp message template");
  }

  console.log("Seeding complete!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
