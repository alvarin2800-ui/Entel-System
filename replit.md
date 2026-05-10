# DSP Sistema

Sistema de gestión de órdenes de trabajo (boletas) y inventario para una empresa de telecomunicaciones. Permite a gestores administrar work orders, inventario, proveedores y KPIs, y a técnicos de campo reportar avance desde una app móvil.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 8080, proxied at `/api`)
- `pnpm --filter @workspace/dsp-admin run dev` — run the admin web app (port 20105, proxied at `/`)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `cd artifacts/api-server && pnpm exec tsx ./scripts/seed.ts` — seed initial data (admin user, sample providers, products)
- Required env: `DATABASE_URL`, `SESSION_SECRET`

## Default credentials (seeded)

- admin / admin123 (role: admin)
- gestor / gestor123 (role: gestor)

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + cookie-parser + JWT (jsonwebtoken) + bcryptjs
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Frontend: React 18 + Vite + Tailwind + shadcn/ui + Wouter + TanStack Query
- Maps: Leaflet + react-leaflet (OpenStreetMap, no API key needed)
- Charts: Recharts

## Where things live

- `lib/api-spec/openapi.yaml` — OpenAPI contract (source of truth for all API types)
- `lib/api-client-react/src/generated/api.ts` — generated React Query hooks (do not edit)
- `lib/api-zod/src/generated/api.ts` — generated Zod schemas for backend validation (do not edit)
- `lib/db/src/schema/` — Drizzle table definitions (one file per domain)
- `artifacts/api-server/src/routes/` — Express route handlers (one file per domain)
- `artifacts/dsp-admin/src/pages/` — React pages (one folder per section)
- `artifacts/dsp-admin/src/lib/colors.ts` — status/tipoTrabajo color mapping
- `scripts/src/seed.ts` — database seed script

## Architecture decisions

- Auth is JWT in httpOnly cookies (no Clerk/Replit Auth). The cookie is named `dsp_token`.
- Negative stock balance is allowed for provider mobile warehouses — system alerts but does not block.
- Map view uses OpenStreetMap tiles (free, no API key). Marker colors are determined by `tipoTrabajo`.
- Boleta CSV parser handles the pipe-separated or comma-separated Boleta export formats. Duplicate `solicitud` keys are skipped unless `isFalla=true`.
- Provider "mobile warehouse" = `provider_stock` table. Deducted on material usage declaration.
- Serial-tracked equipment (ONTs, IPTVs) tracked per `serial_units` table with full lifecycle status.

## Product

- **Boletas** (work orders): Import via CSV, assign to providers, track status lifecycle, map view with multi-select assignment, WhatsApp message generation, full audit history
- **Inventario**: Warehouse stock management, purchases, write-offs, material assignments to providers, serialized equipment tracker
- **Proveedores**: Provider CRUD, per-provider mobile inventory balance, per-provider KPIs
- **KPIs**: Boleta execution rates, SLA hours, early failure rate, material efficiency — filterable by period and provider
- **Configuracion**: WhatsApp message template editor, form template configurator, user management

## User preferences

- Spanish language UI (all labels, menus, messages in Spanish)
- No emojis in UI
- Professional/dense information design — cockpit aesthetic
- Boleta status workflow: creada → asignada → en_proceso → ejecutada / cancelada / reprogramacion_pendiente → reprogramada

## Gotchas

- Always run codegen after editing `lib/api-spec/openapi.yaml`: `pnpm --filter @workspace/api-spec run codegen`
- Always run `pnpm --filter @workspace/db run push` after editing schema files
- The API server must be rebuilt (kill & restart workflow) after adding new route files
- `react-leaflet` requires `leaflet/dist/leaflet.css` import — already handled in boletas/index.tsx
- Express 5 wildcard routes: use `/{*splat}` not `/*`

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
