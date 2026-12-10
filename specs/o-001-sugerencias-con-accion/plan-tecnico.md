# Plan técnico — O-001 sugerencias con acción

Revisado: 2026-12-10 · Spec: specs/o-001-sugerencias-con-accion/spec.md · Respeta: D1, D2, D3, D4 · ADR-001 · Precedente: 0082 (grants por columna)

## Idea

Una server function con el cliente del usuario manda el mismo JWT que el navegador: la base no las distingue. Por eso: el navegador
pierde las columnas peligrosas (grants por columna) y los 3 escritores de servidor con JWT de usuario pasan a `service_role`.

## Inventario de lo que se escribe hoy (fuera de service_role)

Navegador: `setup/ai-fill.tsx:97` upsert de preguntas (payload de `setup-questions.ts:25-34`, manda `action: null`) ·
`suggestion-board.tsx:105` update `user_id`. En `agent_pending_actions` el navegador sólo lee (agent.tsx:145,
assistant-actions.tsx:20, briefing.tsx:95, today-inbox.tsx:71).
Servidor con JWT del usuario: `refreshSuggestions` (agent.functions.ts:343-347) → org-data.ts:477 (upsert con `action`), 505, 536,
566 (title/body), 576, 578, 596, 602, 609 y strategy-suggestions-sync.ts:139 (strategy/title/body/priority), 146 (upsert con action y
strategy) · `save_play_plan` play-diagnosis.ts:168-183 (upsert con action), 191-206 (reabre: action, user_id, notified_at) ·
`generateWeeklyReport` weekly-report.functions.ts:14 → weekly-report.server.ts:210 (upsert con merge de todas las columnas) ·
`decideSuggestionCore` agent.functions.ts:439, 450, 455, 482, 499 y RPC `decide_strategy_suggestion` (status, snoozed_until, updated_at) ·
`assign_suggestion` inbox.ts:86 (user_id) · `autopilot_review_account` autopilot-ai.server.ts:87 (status), 123 (insert sin action) ·
pendientes: insert en agent.functions.ts:109, 474, agent.server.ts:240, mcp/tools/agent-tools.ts:199; update en decidePending
agent.functions.ts:171, 185, 211, 240 (status, decided_at, result).
Ya con service_role (no cambian): proactive.ts:89, tasks.server.ts:19, autopilot.server.ts, lead-tasks.server.ts, discoveries.server.ts,
weekly-report.server.ts:101/133, onboarding.server.ts:237 y runner.ts:297 (jobCtx), Telegram (channelCtx).

## Datos

Sin tablas ni columnas nuevas; ninguna fila se toca. Migración `drizzle/migrations/0118_suggestions_action_column_grants.sql`, al final del journal:

```sql
REVOKE ALL ON public.suggestions FROM anon, authenticated;
GRANT SELECT ON public.suggestions TO authenticated;
GRANT INSERT (org_id, user_id, detector, dedupe_key, priority, title, body, link) ON public.suggestions TO authenticated;
GRANT UPDATE (status, snoozed_until, user_id, updated_at) ON public.suggestions TO authenticated;
REVOKE ALL ON public.agent_pending_actions FROM anon, authenticated;
GRANT SELECT, INSERT ON public.agent_pending_actions TO authenticated;
GRANT UPDATE (status, result, decided_at) ON public.agent_pending_actions TO authenticated;
```

Re-ejecutable (el REVOKE de tabla borra también los grants por columna). RLS, 0073 y 0087 sin cambios. Vuelta atrás (comentada,
no corre): re-otorgar EXACTAMENTE la foto previa (caso repo: `GRANT SELECT, INSERT, UPDATE` a authenticated). El código anda con y sin 0118.

## Permisos

`authenticated`: lee igual que hoy (RLS); inserta sugerencias SIN action/strategy/status; sólo cambia status, snoozed_until,
user_id (la RLS de 0013 deja reasignar sólo a Owner y Sales Leader) y updated_at. En pendientes inserta las suyas (RLS
`user_id = auth.uid()`) y sólo cambia status/result/decided_at: tool, args, summary y user_id quedan fijos.
`anon`: nada (no tiene políticas; se limpia). `service_role`: sin cambios (ALL de 0007). Sin objetos nuevos.
CA4: `decidePending` filtra `user_id = ctx.userId` y `executeTool` exige `canUseTool` con los roles de esa persona, también en
Telegram (channel-ctx.server.ts:26), cuyo agente ya le ofrece esas herramientas: una pendiente propia no suma permisos.

## Contratos (sin cambio de firma ni de UI)

- Nuevo `src/lib/suggestions-writer.server.ts`: `trustedSuggestionsDb()` = `supabaseAdmin` por import dinámico (como autopilot.functions.ts:13).
- `refreshSuggestions`: `userCtx` (membresía), `touched` filtrado a ids que el usuario ve con su cliente, y luego lo mismo que el
  job horario (`maintainSuggestions`, tasks.server.ts:14, que hoy no recibe touched: sumarle ese parámetro) con service_role y `ctx.orgId`.
- `save_play_plan` (play-diagnosis.ts:156-206): lee y escribe `suggestions` con el writer, `org_id`/`user_id = c.userId` explícitos.
- `generateWeeklyReport`: `saveWeeklyReportNow(trustedSuggestionsDb(), ctx.orgId)`, después del chequeo de rol que ya tiene.
- `questionSuggestions` (setup-questions.ts:32): sin la clave `action` (con el grant por columna, `action: null` da 42501).

## Tests que fallan primero

1. `src/lib/suggestions-action-grants.pg.test.ts` (modelo: strategy-f0.pg.test.ts + agent-turns-migration.pg.test.ts; aplica
   0013, 0068, 0073, 0087 y 0118): CA1 un AE de A no inserta ni cambia `action`/`strategy` · CA2 un AE no cambia title, body,
   priority, detector, dedupe_key; Owner y Sales Leader reasignan; el AE pospone/descarta una operativa; `decide_strategy_suggestion`
   sigue andando · CA3 service_role inserta con action y refresca texto; el payload de `questionSuggestions` entra como AE ·
   CA4 el AE no cambia tool/args/summary/user_id de su pendiente y sí status/result/decided_at · CA5 el Owner de B no ve ni toca A ·
   CA6 correr 0118 dos veces deja la misma foto de `information_schema.column_privileges`; `anon` sin privilegios.
2. Unit (fake client + `vi.mock` del writer): refreshSuggestions y save_play_plan escriben por el writer; decidePending con ctx de
   Telegram, rol AE y tool de Owner → «Tu rol no permite esta acción»; id de otra persona → «Acción no encontrada».

## Orden de ejecución

1. Tests en rojo. 2. Código (writer, 3 escritores, setup-questions). 3. 0118 + journal (lo verifica `src/lib/migrations-journal.test.ts`).
2. Una línea en src/lib/AGENTS.md (quién escribe action/strategy; cita ADR-001). 5. lint, tsc, test, build; PR; Oli. 6. Producción:
   publicar código → precheck → 0118 la aplica el agente de Lovable con autorización de Marcelo → foto posterior → humo.
   Precheck y fotos: consultas de sólo lectura que se le piden al agente de Lovable (no hay acceso directo a `supabase_migrations`). Foto `relacl`/`attacl` de ambas tablas con grantor; funciones no-DEFINER que escriban `suggestions`;
   conteo de pendientes con acción por `detector` y `action->>'tool'` (sólo conteos, sin texto). Combinación que el código no genera → frenar y avisar.

## Riesgos para producción

- Escritor con JWT de usuario fuera del inventario → `permission denied`. Humo: actualizar, generar informe, preguntas de la IA,
  aprobar, posponer, reasignar, confirmar pendiente. 0118 antes del código rompe refresh, informe y plan de plays (paso 6).
- Lo ya plantado no lo arreglan los grants: lo cubre el precheck; no se toca ningún dato. Refresh con service_role cierra lo
  mismo que el job horario, sólo antes.

## Lo que descarté

- Trigger estilo 0073: mismo efecto con más código, y con el JWT del usuario tampoco distingue servidor de navegador.
- Revalidar al aprobar re-corriendo el detector: lead_enriched, field_proposal y plays_diagnosis no tienen detector que las regenere.
- Columna `action_trusted`: igual obliga a mover los escritores a service_role. RPC DEFINER para el sync: duplica syncSuggestions en SQL.
- Ejecutar con roles del creador: nadie registra al creador y los args siguen falsificables. Quitar INSERT de pendientes: rompe agente y MCP.

## Desvíos del build (2026-12-10)

- **Dos escritores que faltaban en el inventario**, los dos con JWT del usuario y con `strategy`: la revisión estratégica con
  IA (`strategy-review-db.ts`) y la decisión de un experimento (`experiments-core.ts`, que corría en el **navegador**). Con
  0118 habrían fallado en silencio (`syncStrategySuggestions` no mira el error). Ahora escriben con `trustedSuggestionsDb()`;
  el experimento pasa por la server function nueva `experiments.functions.ts` (`decideExperimentNow`), sin cambio visual.
- Dos guardas de código fuente (`onboarding-stalled-sync.test.ts`, `plays/detect-gating.test.ts`) listaban
  `agent.functions.ts` como llamador de `syncSuggestions`/`detect`: ahora exigen que delegue en `maintainSuggestions`.
- Prueba de humo posterior a 0118: sumar «revisión estratégica con IA» (gasta IA) y «decidir un experimento con cambio
  propuesto».

### Segunda ronda (revisión independiente y Oli, 2026-12-10)

- Decidir un experimento (`decideExperimentNow`) queda sólo para Owner y Sales Leader, igual que el informe semanal. Antes
  lo podía hacer cualquier miembro, con o sin cambio propuesto; la pantalla no cambia y al resto le avisa el error.
- `refreshSuggestions`: si falla la lectura de los ids visibles, lanza el error en vez de seguir con `touched` vacío.
- `save_play_plan` filtra además por `detector = plays_diagnosis` al leer y al reabrir.
- ADR-001 (consecuencias): cualquier miembro dispara «Actualizar sugerencias», sin cooldown (aceptado por ahora).
- El `WITH CHECK` del insert quedó para la tercera ronda (D5).

### Tercera ronda (D5, hallazgo O1 de Oli)

- 0118 suma la política «org insert»: membresía, `user_id` propio o vacío, `priority >= 2`, detector `setup_question` o
  `account_cooling`. Ningún escritor legítimo hubo que moverlo.
- `link`: `linkTarget` devuelve `null` si no es una ruta interna (`//`, barra invertida, tabulación o salto de línea
  incluidos); el tablero de equipo ya no asume que hay destino. Telegram no manda `link`: sus botones son sólo decisiones.
- La foto previa y posterior (S3) suma las políticas de `suggestions` (`pg_policies`): tiene que haber una sola de INSERT.
- Queda abierto: un miembro todavía puede dejar una `setup_question` o `account_cooling` sin asignar, de prioridad 2, con
  título libre; el Owner la ve en Sugerencias y puede entrar en el resumen diario de Telegram (no en el aviso urgente).

