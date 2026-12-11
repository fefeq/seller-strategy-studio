# Plan técnico — bucle-visible
Revisado: 2026-12-11 · Spec: `specs/bucle-visible/spec.md` · Respeta: D1, D2 · Cita: ADR-001, ADR-002 · Condiciones: S1..S12 (spec §7)

## Cómo encaja en lo que ya existe
- Revisión: `strategy-review.ts` (esquema, `parseReview`, clave), `strategy-review-core.ts` (`runReview`, sin cambios de
  lógica salvo el estado `paused`), `strategy-review-db.ts` (nuevo `executeAutomaticReview` al lado de `executeReview`).
- Lunes: nuevo `src/lib/strategy-weekly.server.ts` (`weeklyForOrg`: reclamo → revisión → informe → entrega), llamado desde
  el paso nuevo `weekly` de `orgMaintenance` (`inngest/functions.server.ts`) y, sin Inngest, desde `runWeeklyReports`.
- Decidir: nuevo `applyStrategySuggestion` en `strategy.functions.ts` = `decideSuggestionCore` + `applyChange` (ADR-002 §3:
  compone deciders existentes, no crea uno paralelo). Cola: `decision-queue.ts`/`-data.ts`, `queue-why.tsx`.
- Pantallas: `strategy-execute.tsx` (marca «Cambiado el …»), Inicio (línea «Esto pasó»), mapa de etiquetas nuevo
  `src/lib/strategy-labels.ts` (reusa `POSITIONING_FIELDS` de `setup-schema.ts`).
- NO se toca: migraciones, RLS, grants, `create_strategy_change`, `decide_strategy_suggestion`, `UNDO_HOURS`, `ai-budget.ts`,
  `ai-gateway.ts`, nada de la lista NUNCA del CLAUDE.md. `proactive.ts` sólo cambia la llamada del informe.

## Datos
- **Sin migración.** `strategy_reviews.created_by` es nullable (0072) y `service_role` no pasa por RLS: la corrida automática
  guarda `created_by = null`, que además la distingue de la manual. `suggestions.strategy` admite claves extra
  (`strategy_meta_valid`, 0068): se suma `why: { happened: string[≤3], if_accepted: string }` y `parseStrategy` lo conserva.
- Reclamo semanal en `job_locks` (fila `strategy_weekly:<org>`, lease + `last_run_at` ≥ lunes = hecho), como `discoverForOrg`.
- Origen del cambio (D9): `dedupe_key` con `:review:` = «revisión con IA»; sin columna nueva.
- Vuelta atrás: revertir el PR. Lo creado (revisiones, sugerencias, cambios) es del mismo tipo que hoy y se queda.

## Permisos — pasa por Oli (marcado [OLI])
- [OLI] Corrida automática: cliente `service_role` sin persona; no llama `canUseAdvisor`. Escribe `strategy_reviews` (admin,
  `created_by` null) y sugerencias con `trustedSuggestionsDb()` (ADR-001 §4: mismo camino que el sync horario). Uso:
  `integration_usage` con `user_id` null, `trigger:"automatic"`, `need:"strategy_review"`. Nunca crea ni aplica cambios.
- [OLI] Aplicar (D5): sólo con la sesión (`userCtx`); `create_strategy_change` firma `created_by = auth.uid()`;
  `decided_by` = quien aplica. El cliente privilegiado no aplica nunca (ADR-002 D16).
- [OLI] Estrechamiento (S3): `strategy_change` con `change` sólo lo ven/deciden quienes `canAcceptStrategy`; filtro en
  `decisionQueue`, `decideSuggestionCore` (rechazar/posponer también), `notifyUrgent` y Telegram. Sin tocar RLS.
- [OLI] Informe del lunes: el cuerpo guardado lo lee todo miembro (sugerencia `user_id` null): sin precios ni cambios de
  `products` (S6). Telegram/mail ya van sólo a Owner y Sales Leader.
- [OLI] Precio: un `change` sobre `products.price` usa causa `price:` → `needsPriceAccess` lo oculta a quien no ve precios (S7).
- Grants: ningún objeto nuevo → ningún `GRANT` nuevo. `anon`: nada.

## Contratos
- **Esquema IA** (por sugerencia, opcional): `change: { target_ref: string|null, table: enum(4), op: "create"|"update",
  fields: [{ key: enum(WRITABLE de esa tabla), value: string }] (1..5) }` + `happened: string[≤3]` + `if_accepted: string`.
  El servidor: `target_ref` → `RefMap` (misma tabla; `update` exige ref), convierte cada `value` al tipo del campo
  (`FIELD_TYPES`: número, texto, lista, booleano), arma el `ChangePayload` y lo pasa por `parseChange`. Cualquier fallo →
  `change` descartado, la sugerencia queda como hoy. Un valor con `[nombre]` tras `redactNames` → descartado.
- **Clave (D12):** con `change`: `review:` + fnv(element|table|op|id|claves ordenadas|valores actuales de esas claves).
  Sin `change`: la de hoy. Valores actuales en la clave = tras aplicar, una propuesta nueva sobre el mismo campo puede volver.
- **`executeAutomaticReview(db, orgId, now)`** → `{ status: fresh|reused|no_data|paused_cap|paused_unread|error, created }`.
  Llama `aiPaused()` ANTES de `runReview`; pausa → no hay `ask`. `ask` con `capChecked:false` (el gateway re-chequea).
- **`weeklyForOrg(db, orgId, now)`**: si ya hay informe o no es lunes ≥06 UTC → nada. Reclama; corre la revisión; arma el
  informe leyendo de la base las sugerencias `:review:` creadas desde el lunes (no del resultado en memoria) y los
  `strategy_changes` `applied` de 7 días; inserta; entrega. Sin Inngest: máx. 3 revisiones por corrida; desde las 12 UTC
  el informe sale sin revisión («La revisión de estrategia no corrió esta semana»).
- **`applyStrategySuggestion({ id, reason?, overwrite? })`** → `{ ok, changeId?, code?, message, undoUntil? }`. Idempotente:
  si la sugerencia ya está aprobada y su cambio `pending`, aplica ese. `needs_confirmation`/`stale` → devuelve `changeId`
  y el código; la UI pregunta y reintenta con `applyStrategyChange(changeId, overwrite)` (existente).
- **Rechazar:** `decideSuggestion(dismiss, reason)`; chips + texto en `reason` (≤500, `MAX_REASON`).
- **Etiquetas:** `fieldLabel(table, key)` cubre todo `WRITABLE`; test que falla si falta una clave. Sin clave cruda en UI.

## Orden de ejecución
1. Puro y con tests: etiquetas, `FIELD_TYPES`, esquema/`parseReview` con `change` y `why`, clave D12, `parseStrategy`.
2. `executeAutomaticReview` + `weeklyForOrg` + informe (pausa, sin datos, reusada, PGlite/mocks; sin modelo real).
3. Permisos en código (S3, S6, S7) con tests por rol (AE, SDR, Deal Desk, Owner).
4. `applyStrategySuggestion` + cola/`queue-why` + marca en Estrategia + Inicio, tras la dirección visual elegida (D2).
5. Revisión independiente + Oli → merge → publicar (sin migración). El primer lunes, mirar `integration_usage` del job.

## Lo que descarté
- Migración para `trigger`/`outcome` en `strategy_reviews`: `created_by` null y el reclamo alcanzan.
- Revisión dentro del bucle de `runWeeklyReports` para 200 empresas: N llamadas en serie dentro de un request de 5 min.
- Que la IA devuelva UUID o `values` libres: no los conoce y el modo estricto no admite objetos de claves arbitrarias.
- RPC SQL que apruebe y aplique en una transacción: duplica `applyChange` en SQL; el `pending` visible cubre el fallo.
- Reabrir rechazos por cambio de título: es justo lo que D12 evita.
