# Plan técnico — conector-hubspot
Revisado: 2026-12-11 · Spec: `specs/conector-hubspot/spec.md` · Respeta: D1–D12 · Se apoya en: ADR-001 (escrituras de servidor), 0105 (Drive)

## Cómo encaja en lo que ya existe
- Conexión: copia de `src/lib/drive-company.functions.ts` + `drive-company.ts` → `src/lib/hubspot.functions.ts` + `src/lib/hubspot.ts` (reglas puras, testeadas). Clave cifrada con `connection-key-crypto.server.ts`. Vuelta del OAuth: `src/routes/api/oauth/hubspot/return.ts` (como `google-drive/return.ts`).
- Cliente HubSpot: `src/lib/hubspot/client.server.ts` con **lista cerrada de operaciones** (patrón `reply-inbox/gmail.server.ts`): lecturas de companies, contacts, deals, pipelines, asociaciones; la única escritura es crear nota con asociación. Test que falla si aparece otra.
- Entrada: `import_batches`/`import_rows` (0047), `approveImport`/`undoImport` (`imports.functions.ts`), `planUndo` (`import-batch.ts`), pantalla `leads.entrada.tsx`. Leads reusan `ingestLead` (`leads-ingest.ts`).
- Sync: función Inngest nueva disparada por `orgMaintenance` (una vez por día, por `job_locks`) y por «Sincronizar ahora». Tarjeta en Conexiones (`connections.ts` suma `source.kind: "company"`, tabla `hubspot_connections`).
- NO se toca: archivos NUNCA del CLAUDE.md, autogenerados (`types.ts` se pide regenerar), `org_budgets`, orquestador (HubSpot no gasta: no es una «need»; se deja escrito en `src/lib/AGENTS.md` como excepción a «todo por el runner»), agente/MCP/Telegram (no importan módulos `hubspot/*` en v1; test de guarda como reply-inbox).

## OAuth — dos caminos (G4)
- **A. Pasarela de Lovable.** `appUserConnector.ts` es genérico (`connectorId` es un string), pero el repo no dice qué conectores acepta la pasarela para usuarios de la app, ni el id de HubSpot, ni sus scopes: **sin dato**. Drive además necesita una clave de cliente por conector (`GOOGLE_DRIVE_APP_USER_CONNECTOR_CLIENT_API_KEY`), que provee Lovable. Se verifica en T1 sin gastar créditos (doc o lista de conectores de Lovable); si existe, es el camino: no guardamos tokens de HubSpot, sólo la clave de conexión cifrada, y la pasarela refresca.
- **B. App pública propia de HubSpot** (si A no existe). Implica: cuenta de desarrollador de HubSpot a nombre de Nokko, app sin publicar en el marketplace (fuera de alcance), secretos `HUBSPOT_CLIENT_ID`/`HUBSPOT_CLIENT_SECRET` en Lovable Cloud → Secrets, `state` firmado y de un solo uso contra CSRF, URL de retorno registrada por host (preview y nokko.ai), guardar refresh token cifrado y refrescar el access token con candado por empresa (dos refresh simultáneos pueden invalidarse). Límites de instalación de una app sin publicar y vida del token: **sin dato**, se leen en la doc viva de HubSpot antes de T3. Lo autoriza Marcelo (gasto/seguridad) y lo revisa Oli.

## Datos (una migración, aditiva, re-ejecutable, al final del journal, test en PGlite)
- `hubspot_connections` (PK `org_id` → organizations ON DELETE CASCADE): `connection_key_enc`, `portal_id`, `account_label`, `connected_by`, `connected_at`, `status` (`active|reconnect`), `last_sync_at`, `cursors jsonb` (última `hs_lastmodifieddate` por objeto), `last_counts jsonb` (sólo contadores), `last_error_kind text` (códigos cerrados, nunca texto del proveedor), `updated_at`. Camino B suma `access_token_enc`, `access_expires_at`.
- `hubspot_links`: `org_id`, `portal_id`, `object_type` (`company|contact|deal`), `hubspot_id`, `account_id|lead_id|deal_id` (FK ON DELETE CASCADE, exactamente uno según tipo), `hs_modified_at`. Únicos: `(org_id, portal_id, object_type, hubspot_id)` y uno parcial por id de Nokko. **Tabla de enlace, no columnas**: `accounts` no tiene `external_id` y el de `leads`/`deals` (0010, 0012) ya lo usan las conexiones de Entrada; mezclar ids de dos orígenes rompe su unicidad.
- `hubspot_stage_map`: PK `(org_id, portal_id, pipeline_id, stage_id)`, `hs_label`, `nokko_stage_key` (null = «no traer»). Sin FK a `deal_stages`: se revalida contra las etapas vivas al aprobar cada deal.
- `hubspot_note_log`: `org_id`, `user_id`, `object_type`, `hubspot_object_id`, `hubspot_note_id`, `source_ref uuid` (toque de origen), `created_at`. **Sin texto.**
- `import_batches`: columna `origin text NULL CHECK (origin IN ('hubspot'))`; el check de `kind` pasa a `leads|accounts|deals` (DROP CONSTRAINT IF EXISTS + ADD). `import_rows.raw` lleva `hubspot_id`, `portal_id` y los campos de HubSpot de D6 (vive en la base, D11).
- Datos existentes: nada se reescribe; lotes viejos quedan con `origin` null.
- Vuelta atrás: desconectar frena todo (D10). Migración inversa: drop de las 4 tablas y de `origin`; el check de `kind` sólo vuelve atrás si no hay lotes `deals` (se descartan antes, con OK de Marcelo).

## Permisos (regla-permisos-supabase; `anon`: nada en ningún objeto)
- `hubspot_connections`: `service_role` ALL; `authenticated` sin grant ni política (precedente 0105; comentario en la migración justifica la excepción a «al menos una política»).
- `hubspot_connection_status(_org)`: SECURITY DEFINER, `search_path = public`, filtra `is_org_member`; `REVOKE ALL ... FROM public, anon`; `GRANT EXECUTE` a `authenticated`.
- `hubspot_links`, `hubspot_stage_map`, `hubspot_note_log`: `service_role` ALL; `authenticated` sólo `SELECT` con política `org_id = current_org() and is_org_member(org_id)`. Escribe sólo el servidor, tras chequear rol con la sesión (ADR-001).
- `import_batches`/`import_rows`: grants y políticas no cambian.
- Roles en servidor: conectar/desconectar/mapear Owner; sincronizar Owner y Sales Leader; aprobar como hoy (`owner|sales_leader|marketing`); notas según P2.

## Contratos (server functions, errores por `errorText()`)
- `hubspotStatus` (GET, miembro) → `{ state, canManage, canSync }`. `startHubspotConnect` / `completeHubspotConnect({code})` / `disconnectHubspot` (Owner).
- `syncHubspotNow` (Owner, Sales Leader) → `{ queued } | { running }` (CA12 por `job_locks` `hubspot_sync:<org>` con vencimiento).
- `hubspotStages` (Owner) → pipelines y etapas leídas + mapeo; `saveHubspotStageMap` (Owner) valida claves contra `deal_stages`.
- `sendHubspotNote({ objectType, nokkoId, text, sourceRef })` → `{ ok } | error` («ya no existe en HubSpot», «reconectar»). Busca el `hubspot_id` en `hubspot_links`; un POST, sin reintento automático (evita notas dobles).
- Sync (Inngest): por objeto, páginas con cursor `after` en la primera lectura y, en las siguientes, sólo lo modificado desde `cursors` (búsqueda por fecha de modificación). En HubSpot la búsqueda es POST: **CA8 debe decir «lista cerrada de operaciones», no «sólo GET»** (S3). Tamaño de página, límites por segundo/día y tope de resultados de la búsqueda: **sin dato**, se toman de la doc viva en T1 y viven en constantes. Un 429 corta el objeto, guarda el cursor y deja `last_error_kind = rate_limited` (D9: «se reintenta mañana»). Un 401 → `status = reconnect` + aviso al Owner por `trustedSuggestionsDb()`. Los `step.run` devuelven sólo contadores. Fila sin cambios (`hs_modified_at` igual) no crea fila (CA4).
- Aprobación: `accounts` con `origin = hubspot` y cuenta existente por enlace o dominio → **actualiza sólo nombre, dominio, dueño** (lista blanca D6; hoy `approveImport` descarta duplicados como «ya existe», no actualiza) y escribe el enlace. `deals` nuevo camino: etapa mapeada, cuenta por enlace de la company asociada; sin cuenta enlazada la fila queda `skip` con motivo. Contactos por `ingestLead` + enlace.

## Orden de ejecución
- T1. Verificación sin código: camino A o B, scopes, límites, búsqueda. Sale una línea en la spec. Si B, frena hasta el sí de Marcelo + Oli.
- T2. Migración + test PGlite (CA2, grants, `kind`, re-ejecución). Aplicación en producción por el agente de Lovable, con permiso.
- T3. Cliente cerrado + reglas puras de mapeo (HubSpot → filas de cuarentena, comparación de cambios) con fixtures inventados (CA8, CA11).
- T4. Conexión y tarjeta en Conexiones (CA1, CA9, CA10).
- T5. Sync de companies y contacts a Entrada + aprobación con actualización por lista blanca y enlace (CA3, CA4, CA6, CA12).
- T6. Mapeo de etapas + sync y aprobación de deals + `planUndo` para deals (CA5).
- T7. «Guardar nota en HubSpot» + `hubspot_note_log` (CA7).
- Orden: la migración antes que todo código que la lea; T5 antes que T6 (los deals necesitan cuentas enlazadas).

## Lo que descarté
- `external_id` en accounts/leads/deals: choca con los ids de Entrada y obliga a tocar 3 tablas en producción.
- Escribir directo a Cuentas/Leads/Pipeline sin Entrada: contradice D4.
- Webhooks de HubSpot: fuera de alcance; además exigen endpoint público y firma.
- Pasar el sync por el orquestador: no hay gasto que controlar; sumaría una «need» sin sentido.
- Un `lead_source` falso por empresa para colgar los lotes: mezcla cupos y claves de Entrada con OAuth.
