# O-001 — Una sugerencia no puede ejecutar una acción plantada por un miembro

Estado: **lista con condiciones** (Sergio, 2026-12-10; plan técnico aprobado por Marcelo, D4). Carril: GRANDE (toca RLS y la ejecución de herramientas del agente).
Fecha: 2026-12-10. Hallazgo: `docs/audits/hallazgos.md` O-001 (Oli, confirmado por el orquestador).

## 1. Problema

- `suggestions` deja que cualquier miembro de la empresa haga INSERT y UPDATE desde el navegador. Lo único que pide
  es `is_org_member(org_id)` (migraciones 0007:95-100 y 0013:7-11), y no limita `action`, `title`, `body`,
  `priority` ni `user_id`.
- Al aprobar, `decideSuggestionCore` (`src/lib/agent.functions.ts:462-491`) ejecuta `executeTool(ctx, action.tool,
action.args)` con el contexto de quien aprueba. Encima, `canUseTool` mira los roles del que aprueba, no los del que
  creó la sugerencia.
- Así, un SDR o un AE puede plantar o editar una sugerencia con una acción que sólo puede correr el Owner, ponerle
  un título inocente, prioridad 1 y `user_id` del Owner. Con un toque del Owner (en la app o en Telegram, por
  `notifyUrgent`), esa acción se ejecuta con los permisos del Owner.
- El guard de 0073 (`suggestions_strategy_guard`) sólo cubre los detectores `strategy_*`.
- Lo que complica la solución: las sugerencias legítimas también se escriben con el cliente del usuario.
  `refreshSuggestions` llama a `syncSuggestions` (`src/lib/org-data.ts:462-485`) con `ctx.db` del usuario, y la
  fila trae `action`. Por eso no alcanza con revocar la columna.
- Vector relacionado, a confirmar: `agent_pending_actions` (0007:70-75) deja que cada usuario inserte sus propias
  filas con argumentos hechos a mano, y `decidePending` las ejecuta. Si se ejecutan con el rol del mismo usuario
  no hay escalada, pero desde Telegram corren con el cliente privilegiado.

## 2. Objetivo

Que una acción guardada en una sugerencia, o en una acción pendiente, sólo se ejecute si la escribió el servidor
(o el agente en nombre de quien la va a ejecutar), y que nadie pueda editarla desde el navegador. El flujo
legítimo tiene que seguir igual: los detectores, el piloto automático y Telegram.

## 3. Decisiones

- **D1 — Fix de backend con migración nueva**, re-ejecutable, con su test en PGlite. Se agrega al final del
  journal. La aplica el agente de Lovable con autorización de Marcelo.
- **D2 — El diseño técnico es de Sergio**: cómo distinguir una acción confiable (por ejemplo, escribir la
  sugerencia con el cliente de servicio, un trigger que impida a `authenticated` setear o cambiar `action`, o
  revalidar la acción al aprobarla). Se elige la opción más simple que cumpla los CA.
- **D4 (Marcelo, 2026-12-10):** se aprueba el plan técnico y la regla queda escrita en un ADR (`decisions/adr-001-*.md`, lo escribe Sergio).
- **D5 (Marcelo, 2026-12-10):** se cierra en este mismo PR el hallazgo O1 de Oli (un miembro podía plantar una
  sugerencia sin acción a nombre de otra persona, urgente y con texto libre, que le llegaba al Owner por Telegram). La
  política «org insert» de `suggestions` exige membresía, `user_id` propio o vacío, `priority >= 2` y un detector de los
  que inserta la app con la sesión de la persona (`setup_question`, `account_cooling`). El `link` de una sugerencia sólo
  se abre si es una ruta interna.
- **D3 — Sin cambios de UI**, salvo que el plan técnico demuestre que hacen falta.

## 4. Criterios de aceptación

- **CA1:** un miembro con rol `authenticated` no puede crear ni modificar una sugerencia con `action` distinta de
  la que generó el servidor. Test en PGlite con un SDR o AE de la empresa A.
- **CA2:** un miembro no puede cambiar `title`, `body`, `priority` ni `user_id` de una sugerencia ajena para
  disfrazar o redirigir una acción. Se mantienen la reasignación para Owner y Sales Leader y los cambios de
  `status` y `snoozed_until` que hoy hace la app.
- **CA3:** aprobar una sugerencia sigue ejecutando su acción cuando la generó un detector, el piloto automático o
  el agente. Los tests actuales de sugerencias, estrategia (0073) y piloto automático siguen en verde.
- **CA4:** una acción pendiente (`agent_pending_actions`) sólo se ejecuta por o para quien la originó. Desde
  Telegram no corre con más permisos que los del rol de esa persona.
- **CA5:** la empresa B no se ve afectada por nada de la empresa A (multiempresa).
- **CA6:** lint, typecheck, test y build en verde. La migración se puede volver a correr sin error.

## 5. Fuera de alcance

Los demás hallazgos de la auditoría (O-002 a O-007).

## 5b. Datos y seguridad

- **Política de INSERT (D5):** 0118 reemplaza «org insert» (antes sólo `is_org_member(org_id)`). Con JWT de usuario
  quedan dos inserts: `src/components/setup/ai-fill.tsx:98` (`setup_question`, sin asignar, prioridad 2) y
  `src/lib/autopilot-ai.server.ts:123` (`account_cooling`, para quien confirma, prioridad 2). El resto escribe con
  `service_role` o por funciones SECURITY DEFINER. La vuelta atrás de la política está comentada en 0118.
- No hay tablas ni columnas nuevas y no se toca ninguna fila. Se agrega la migración `0118_suggestions_action_column_grants.sql`
  (SQL en `plan-tecnico.md`, sección Datos).

| Rol                                                                   | `suggestions`                                                                                                                                                                                          | `agent_pending_actions`                                                                                                          |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| `authenticated` (navegador y server functions con el JWT del usuario) | Lee igual que hoy (RLS). Inserta sin `action`, `strategy` ni `status`, y (D5) sólo para sí o sin asignar, con prioridad 2 o 3 y detector `setup_question` o `account_cooling`. Sólo cambia `status`, `snoozed_until`, `user_id` (la RLS de 0013 deja reasignar sólo al Owner y al Sales Leader) y `updated_at` | Lee e inserta las suyas (RLS). Sólo cambia `status`, `result` y `decided_at`; `tool`, `args`, `summary` y `user_id` quedan fijos |
| `anon`                                                                | Nada                                                                                                                                                                                                   | Nada                                                                                                                             |
| `service_role` (jobs, Telegram, el escritor confiable nuevo)          | Sin cambios (ALL)                                                                                                                                                                                      | Sin cambios (ALL)                                                                                                                |

- «Actualizar sugerencias», «Generar informe» y `save_play_plan` pasan a escribir con `trustedSuggestionsDb()`
  (service role), después de comprobar membresía y rol con la sesión del usuario.
- Regla nueva del proyecto, confirmada por Marcelo (ADR-001, D4): lo que una sugerencia ejecuta (`action`,
  `strategy`) sólo lo escribe el servidor.

## 5c. Riesgos y vuelta atrás

- **Orden de salida (S2):** primero se publica el código y después se aplica 0118. Al revés, se rompen «Actualizar
  sugerencias», «Generar informe» y el plan de plays (`permission denied`). El código funciona con 0118 aplicada o sin
  ella.
- **Un escritor que no está en el inventario** daría `permission denied`. Prueba de humo después de aplicar: actualizar,
  generar informe, preguntas de la IA, aprobar, posponer, reasignar y confirmar una pendiente.
- **Lo que ya esté plantado** no se arregla con permisos: lo detecta el precheck de sólo lectura (S4). No se toca ningún
  dato. Si aparece algo raro, se frena y se le avisa a Marcelo.
- **Vuelta atrás:** volver a otorgar exactamente la foto de permisos previa (S3; en el repo es `GRANT SELECT, INSERT,
UPDATE` a `authenticated`), con una migración nueva al final del journal. El script queda comentado en 0118. El
  código no hace falta revertirlo.
- **Aplicación en producción:** la hace el agente de Lovable con la autorización de Marcelo, igual que 0114-0117. La
  foto de permisos y el precheck son consultas de sólo lectura que se le piden al mismo agente.
- En `src/lib/AGENTS.md:58` se nombra `check-migration-journal.mjs`, que no existe (R-001). El chequeo del journal lo
  hace `src/lib/migrations-journal.test.ts`.

## 6. Plan

1. Sergio: revisar la spec y escribir `plan-tecnico.md` (datos, permisos, contratos, orden).
2. Marcelo aprueba el plan técnico.
3. Build en una sesión aparte: rama `fix/o-001-sugerencias-accion`, test que falla primero, PR.
4. Revisión independiente y Oli verifica O-001.
5. Merge con OK de Marcelo y aplicación de la migración por Lovable con autorización.

## 7. Validación

Sergio: LISTA CON CONDICIONES · 2026-12-10 (revalidada; plan técnico aprobado, regla en `decisions/adr-001-acciones-de-sugerencias-solo-servidor.md`)

- **S1 (resuelto):** §5b «Datos y seguridad» (grants por rol y tabla) y §5c «Riesgos y vuelta atrás» ya están escritas.
- **S2 (CONDICIÓN):** el código se publica ANTES de aplicar 0118. Se verifica en el PR: el refresh, el informe y el plan de
  plays escriben por `trustedSuggestionsDb()` y los tests pasan sin 0118 aplicada.
- **S3 (CONDICIÓN):** antes y después de 0118, foto de `relacl`/`attacl` de `suggestions` y `agent_pending_actions` con su
  grantor, pedidas al agente de Lovable como consultas de sólo lectura; la diferencia tiene que ser exactamente la del SQL de 0118. La migración la aplica el agente de Lovable con autorización de Marcelo; el journal lo verifica
  `src/lib/migrations-journal.test.ts`.
- **S4 (CONDICIÓN):** precheck de sólo lectura: conteo de sugerencias pendientes con acción por `detector` y
  `action->>'tool'` (sólo conteos), más funciones no-DEFINER que escriban `suggestions`. Si aparece una combinación que el
  código no genera, frenar y avisar a Marcelo. No se borra ni se modifica ninguna fila.
- **S5 (CONDICIÓN):** los tests de `plan-tecnico.md` («Tests que fallan primero») se escriben en rojo antes del código, uno
  por CA. Los tests de 0073 en `strategy-f0.pg.test.ts` (líneas 699 y 757) no se editan: describen el camino con el JWT del
  usuario que desaparece y siguen en verde porque no aplican 0118.
- **S6 (CONDICIÓN):** una línea en `src/lib/AGENTS.md`: `action` y `strategy` de `suggestions` sólo los escribe
  `service_role`; el navegador tiene grants por columna (status, snoozed_until, user_id, updated_at). Cita ADR-001.
