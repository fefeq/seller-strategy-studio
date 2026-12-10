# CLAUDE.md — Contexto de Nokko

> Fuente de verdad del contexto de **este repo** para Claude Code. El flujo agéntico (SDD, carriles, autonomía,
> Orca, tokens) se hereda de `~/.claude/CLAUDE.md`. Las reglas de arquitectura y convenciones de código viven en
> `AGENTS.md` y `src/lib/AGENTS.md`: se leen antes de tocar código y no se repiten acá.
> Adoptado el 2026-12-10 (repo heredado de Fede; Marcelo tomó el control).

## Cómo trabajamos

- Antes de delegar cualquier trabajo de construcción o mantenimiento, cargá la skill `marcelo` (`.claude/skills/marcelo/`).
- Una sola sesión de control: el worktree `orca/workspaces/seller-strategy-studio/control-main`.
- Repo: `fefeq/seller-strategy-studio` (remote `fefeq`), conectado a Lovable y publicado en nokko.ai.
- Estado: **construcción activa** (se mantiene y se suman features).
- Construye **sólo Claude Code**, con rama y PR. Lovable queda para publicar y para aplicar migraciones (por su agente).
- Documentación nueva: `specs/<feature>/spec.md` (Decisiones D1..Dn, Criterios CA1..CAn), `decisions/adr-NNN-*.md`
  y `docs/audits/hallazgos.md`. Lo de Fede (`docs/prd/`, `docs/sdd/`, `docs/factory/`) queda como historia: se
  consulta, no se continúa.
- Estado del proyecto y pendientes: `docs/estado-actual.md`.

## 1. Dominio

SaaS de estrategia comercial (GTM) para empresas B2B: ICP, segmentos, modelos de venta, posicionamiento, cuentas,
pipeline, leads, plays, bandeja de respuestas y un agente de IA (app, MCP y Telegram). Caso real de prueba: Postin.

## 2. Usuario

Founders y responsables comerciales de empresas B2B. Roles por empresa en `org_members` (Owner, Sales Leader, AE,
SDR, etc.); sólo el Owner borra, gestiona miembros y cambia topes de gasto. Los superadmins viven en `platform_admins`.

## 3. Voz e idioma

- UI y textos de producto: español neutro con «tú». Roles y siglas de la industria en inglés.
- Código, identificadores y commits: inglés.
- Conversación con Marcelo y docs internos: español rioplatense.

## 4. Stack y módulos

TanStack Start (Vite) · Supabase en Lovable Cloud (Postgres con RLS multiempresa vía `is_org_member`) · migraciones
drizzle (`drizzle/migrations` + `meta/_journal.json`, sólo se agrega al final) · Inngest para jobs · IA por
OpenRouter con Gemini de respaldo (`src/lib/gemini.ts`, `src/lib/ai-gateway.ts`) · Apollo, Apify, Firecrawl,
Perplexity, Parallel, Clay, Google Drive, Gmail (sólo lectura) · PostHog.

**Chequeos del repo:** `npm run lint` · `npx tsc --noEmit` · `npm test` (vitest; incluye tests de migraciones en
PGlite, `src/test/pg-harness.ts`) · `npm run build`. Los cuatro en verde antes de abrir o mergear un PR.

### Claves y secretos

Todas en **Lovable Cloud → Secrets**, leídas sólo en server functions. Nunca el valor, ni parcial.

| Servicio                                                  | Secreto que lee el código                                                    |
| --------------------------------------------------------- | ---------------------------------------------------------------------------- |
| OpenRouter                                                | `OPENROUTER_API_KEY`                                                         |
| Google Gemini                                             | `GEMINI_API_KEY`, `GEMINI_MODEL`                                             |
| Lovable AI / cron                                         | `LOVABLE_API_KEY`, `LOVABLE_CRON_SECRET`                                     |
| Apollo · Apify · Firecrawl · Perplexity · Parallel · Clay | `APOLLO_*`, `APIFY_*`, `FIRECRAWL_*`, `PERPLEXITY_*`, `PARALLEL_*`, `CLAY_*` |
| Inngest · PostHog · Google Drive                          | `INNGEST_*`, `POSTHOG_*`, `GOOGLE_DRIVE_*`                                   |
| Supabase (servidor)                                       | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`                                  |

No existe `AI_PROVIDER` ni `AI_LOVABLE_FALLBACK` en producción (2026-12-10): la cadena es OpenRouter → Gemini.
El `.env` de la raíz lo genera Lovable con valores públicos (URL, project id, `sb_publishable_`): va al repo, no
es un secreto y nunca va a `.gitignore`.

## 5. Estabilidad

Lo que Lovable necesita para la preview y el publicado (ver NUNCA) y la cadena de migraciones ya aplicada en
producción. El tope de gasto en EUR (`org_budgets.monthly_limit`) y su comportamiento no se cambian sin spec.

## 6. Límites para los agentes — los tres niveles

### NUNCA — el agente frena, aunque se lo pidan

- `vite.config.ts` (`tanstackStart.server.entry`)
- `src/server.ts`
- `src/lib/error-capture.ts`
- `src/lib/error-page.ts`
- `attachSupabaseAuth` en `src/start.ts`
- `HeadContent`, `Scripts`, `Outlet`, `shellComponent`, `notFoundComponent`, `errorComponent` en `src/routes/__root.tsx`
- Autogenerados: `src/integrations/supabase/client.ts`, `client.server.ts`, `auth-middleware.ts`,
  `auth-attacher.ts`, `types.ts` y `src/routeTree.gen.ts` (se piden regenerar, no se editan)
- Push o merge directo a `main`, force push, rebase/amend/squash de commits publicados
- Secretos en `.env`, en variables `VITE_` o en el código; exponer un valor de secreto en la salida
- Borrar o modificar datos de producción
- Escribir contraseñas o hacer login por Marcelo
- Desactivar, saltear o aflojar un chequeo o test que falla
- Activar migraciones de `drizzle/pending/` sin decisión de Marcelo y Fede
- Renumerar o reordenar entradas existentes de `drizzle/migrations/meta/_journal.json`
- Convertir USD a EUR o estimar un costo o cifra (si falta: «sin dato»)
- Datos reales de clientes en código, tests, fixtures, logs o evidencias

### PREGUNTÁ PRIMERO — puede ser correcto, pero lo autoriza Marcelo

- Migraciones, esquema, RLS, grants y políticas de acceso
- Auth, login y sesión (`src/lib/session*.ts`, `/_authenticated`)
- Dependencias nuevas
- Publicar en Lovable (`deploy_project`) o mandarle mensajes a su agente (gasta créditos)
- Aplicar migraciones en producción (va por el agente de Lovable)
- Mergear un PR
- Gasto de API o de créditos de terceros
- Cambiar topes de gasto, avisos legales o lo que ve el usuario en producción

### SIEMPRE — se hace solo, sin consultar

- `git fetch -q fefeq main` antes de crear una rama; una rama y un PR contra `main` por cambio
- Correr lint, typecheck, test y build antes de cerrar
- Leer `AGENTS.md` (y `src/lib/AGENTS.md` si se toca `src/lib/`) y respetar sus convenciones: `errorText()`,
  `IconText`, `useCurrency()`, `askConfirm/askText`, sin `as any`
- Cada migración nueva: re-ejecutable, agregada al final del journal y con su test en PGlite
- Citar la spec en el commit y actualizar `docs/estado-actual.md` al cerrar un tramo

## 7. Confidencialidad

- Ningún dato de clientes (nombres, mails, montos de deals) fuera de la base.
- Prompts, respuestas de IA y texto de error de proveedores no se guardan en logs de uso: sólo contadores y costo.
- La bandeja de Gmail es de sólo lectura y sólo un superadmin vincula buzones hasta la revisión legal.

## 8. Punteros a docs/

- `AGENTS.md`, `src/lib/AGENTS.md` — arquitectura y convenciones (obligatorio)
- `docs/estado-actual.md` — estado y pendientes
- `specs/` — specs vivas · `decisions/` — ADRs (ADR-001: acciones de sugerencias sólo desde el servidor)
- `docs/audits/hallazgos.md` — registro de hallazgos [PENDIENTE: se crea con la primera auditoría]
- `docs/ARQUITECTURA.md`, `docs/BASE-DE-DATOS.md`, `docs/INTEGRACIONES-Y-SEGUNDO-PLANO.md`, `docs/PANTALLAS.md`
- `.lovable/north-star/north-star.md` — visión de producto de Fede
- `drizzle/pending/README.md` — migraciones de Fede nunca aplicadas
