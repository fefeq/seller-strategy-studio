# Plan técnico — cola única («Sugerencias»)
Revisado: 2026-12-11 · Spec: specs/cola-unica/spec.md · Respeta: D1–D18 · ADR-001 · ADR-002 (aceptado)

## Cómo encaja en lo que ya existe
- Nuevo `src/lib/decision-queue.ts` (puro, testeado): tipos `QueueItem` (`s:` sugerencia, `g:` acción pendiente, `a:` aprobación,
  `c:` cambio de estrategia, D16; el piloto agrupa sus `g:` por `args.account_id`, D13),
  `decisionQueue(rows, scope)` (filtra, ordena, etiqueta origen) y `queueCount`. Origen por `source`: `autopilot` → «Piloto
  automático», `mcp` → «Asistente de IA», `agent` u otro → «Agente» (P-029). Sin texto de máquina en el ítem.
- Nuevo `src/lib/decision-queue-data.ts`: `loadDecisionQueue(db, {orgId, userId, roles})`, patrón `loadFunnelDiagnosis`. Sirve con
  el cliente del navegador (RLS), el de la sesión (`userCtx`) y el privilegiado (mail, Telegram): filtros SIEMPRE explícitos.
  No importa ningún `.server.ts` (lo usa el navegador). Lee con `fetchAll`, nunca `.limit()` fijo.
- Nuevo `src/lib/approvals.functions.ts`: `decideApprovalNow` (requireSupabaseAuth → `userCtx` → `executeTool(ctx, "decide_approval")`).
  Envoltorio fino del core que ya existe (claim primero, vuelta del deal si falla): cumple D6 sin lógica paralela.
- Se tocan: `components/suggestions.tsx` (`useSuggestions` → `useDecisionQueue`), `routes/_authenticated/inbox.tsx`,
  `components/assistant-actions.tsx` (se funde en la lista), `components/home/today-inbox.tsx` + `lib/today-inbox.ts` (según P1),
  `components/briefing.tsx` + `lib/briefing.ts`, `lib/daily-email.server.ts`, `lib/agent/tools/autopilot.ts`,
  `lib/agent/tools/core-read.ts` (total), `lib/autopilot.server.ts:153` (texto), `components/agent.tsx` (D12),
  `components/strategy-execute.tsx` (`StrategyChanges` sale de `/inbox`; su deshacer de 24 h queda, fuera del número),
  `components/home/guide-card.tsx:113` + `homeFocus` en `lib/today-inbox.ts:139` («Ahora» sin `SuggestionDeck`, D18).
- NO se tocan: `decideSuggestionCore`, `decidePending`, el core de `decide_approval`, `strategy-execute-core.ts`,
  `strategy.functions.ts`, `swipe.ts`, RLS, grants, migraciones,
  archivos NUNCA del CLAUDE.md, `routeTree.gen.ts` (no hay rutas nuevas; `/approvals` queda para historial y alta manual).

## Datos
Sin tablas, columnas, vistas ni migraciones. Ninguna fila se toca. Vuelta atrás: revertir el PR.

## Permisos (por fuente; la cola no amplía nada — D5, D7, CA11)
| Fuente | Quién la ve en la cola | Filtro explícito del loader (replica la RLS) | Quién decide y dónde se verifica |
|---|---|---|---|
| `suggestions` | dueño o sin asignar | `org_id`, `status=pending`, `user_id is null or =userId`, `canViewStrategy`, `limitStrategy` | `decideSuggestionCore`: `canActOnSuggestion` + `canViewStrategy` + grants 0118 |
| `agent_pending_actions` | sólo su autor | `org_id`, `user_id=userId`, `status=pending` | `decidePending`: `user_id` + `canUseTool` con los roles de esa persona |
| `approvals` | `canDecideApprovals` (owner, sales_leader, deal_desk) | `org_id`, `status=pending`, y nada si el rol no decide | core `decide_approval` (`roles`) + trigger `guard_approval` |
| `strategy_changes` | quien puede decidirlo: owner, sales_leader; deal_desk sólo `target_table=products` | `org_id`, `status=pending`, `canApplyChange(roles, target_table)` (manual → sólo owner/sales_leader) | `applyStrategyChange` / `rejectStrategyChange` / `doneByHandStrategyChange` (`strategy.functions.ts:25-28`) con la sesión: `planApply`/`canApplyChange` + RLS «leaders update» (0070) |
- `strategy_changes`: la RLS de lectura deja ver a todo miembro; la cola filtra a quien decide (como CA3), así nadie cuenta
  lo que no puede decidir y `product_price` sólo llega a roles `canPrice`. Se decide SÓLO con la sesión de la persona: `applyChange`
  usa la RLS de update como segunda barrera (CA-38); con el cliente privilegiado esa barrera no existe. Telegram no los decide.
- El navegador sólo LEE (RLS). Toda decisión va por server function; la cola no escribe ninguna de las tres tablas desde el cliente.
- Con cliente privilegiado (mail diario, Telegram) el filtro explícito es la única barrera: el test del loader lo verifica.
- Objetos nuevos: ninguno, sin `GRANT` que declarar.
- Telegram NO decide aprobaciones: `guard_approval` lee `auth.uid()` (gap conocido, `src/lib/AGENTS.md`); abrirlo es migración.

## Contratos
- `loadDecisionQueue(db, scope) → { items: QueueItem[], failed: Fuente[] }`. Si una fuente falla, las demás se muestran y la
  pantalla dice cuál no se pudo leer; NUNCA muestra «Estás al día» con una fuente fallida (falso vacío).
- `decideApprovalNow({ id, decision: "apply"|"skip" }) → { estado, mensaje? }`; AE → «Tu rol no permite esta acción».
- Decisiones de la cola: `s:` → `decideSuggestion` (server fn existente, `agent.functions.ts:364`); `g:` → `decideAgentAction`;
  `a:` → `decideApprovalNow`; `c:` → `applyStrategyChange` | `rejectStrategyChange` | `doneByHandStrategyChange` (op manual).
  Todas se disparan al vencer la ventana del `SwipeDeck` (5 s), también en escritorio (CA7).
  Cerrar la pestaña dentro de la ventana = no se decide nada (dirección segura).
- `c:` con `code: "needs_confirmation"`: el ítem vuelve con `askConfirm` «Sustituir»; `overwrite: true` sólo tras ese sí.
  El deshacer de 24 h de lo aplicado (`undoStrategyChange`) no es ítem ni cuenta: bloque aparte en `/inbox`.
- Piloto (D14, D17): al vencer la ventana, `decidePending(confirm)` para los pasos que quedan y `decidePending(cancel)` para
  los quitados. No vuelven: el índice único `agent_pending_autopilot_operation_uidx` (0107) no filtra por estado, así que
  el piloto choca con 23505 y no re-propone. Sin migración. Salir sin confirmar no cancela nada.
- Lecturas que gastan (`SPENDING_READS`): al confirmar, la cola muestra el `result` completo (A2: lo pagado no se pierde).
- CA6 sin realtime (las tres tablas no están en `supabase_realtime`; sumarlas es migración): la consulta de la cola refresca
  al volver el foco y cada 30 s, e invalida `["decision-queue"]` después de cada decisión.

## Un solo cálculo de pendientes (D8, CA5)
Hoy hay cinco cálculos distintos: mail y briefing cuentan aprobaciones sólo a owner/sales_leader (`daily-email.server.ts:154,187`,
`briefing.tsx:122,154`) y la app a `canDecideApprovals` (suma deal_desk); el mail excluye precios por `dedupe_key` y la app por
`canViewStrategy` + tope de 7 estratégicas; el agente corta en 15 (`core-read.ts:455`); límites 50/100/200.
Regla: `queueCount(loadDecisionQueue(...))` es el número en cola, Inicio, briefing, mail, el total que informe el agente y el
resumen de Telegram si da un número. Efecto visible: un Deal Desk empieza a ver sus aprobaciones contadas en mail y briefing.

## Orden de ejecución
1. Tests en rojo: `decision-queue.test.ts` (orden, conteo, origen, gates por rol, fuente fallida ≠ vacío); loader con fake
   client que graba filtros (como `expectScoped`): AE sin aprobaciones ni cambios de estrategia, deal_desk sólo cambios de
   `products`, acciones sólo propias, precio sólo `canPrice`; piloto: paso quitado → cancelado y no re-propuesto (D17);
   `decideApprovalNow` (AE rechazado, doble decisión aplica una vez); guarda de fuente: ningún archivo de la cola escribe
   `suggestions`, `agent_pending_actions` ni `approvals` con el cliente del navegador. Tests de 0118 siguen en verde (CA11).
2. Puro + loader. 3. `decideApprovalNow`. Antes de la UI porque las pantallas dependen de los dos.
4. Lectores de conteo (mail, briefing, Inicio, agente) al loader: cierra CA5 sin cambio de pantalla; se publica solo.
5. UI de `/inbox` con el flujo de Maga y la dirección de Varo (CA1–CA4, CA7–CA9): lista única, origen, «Estás al día».
6. Quitar decisión de otros lugares (AssistantActions, «Mis pendientes» del Agente, «Hoy» según P1) y textos de CA10.
7. lint, tsc, test, build; PR; revisión independiente; Oli sobre loader privilegiado y `decideApprovalNow`.
Cada paso es un PR revertible por separado; ninguno depende de producción.

## Riesgos para producción
- Loader privilegiado sin filtro → el mail le cuenta a alguien lo que no ve. Mitigación: test de filtros + revisión de Oli.
- Falso «Estás al día» si falla una lectura: contrato `failed` y test.
- Duplicado del piloto: resuelto por D13 (la `account_researched` no suma ítem, CA1), con test.
- `strategy_changes` decidido con cliente privilegiado: pierde la RLS de update. Mitigación: sólo server fn con sesión; test.

## Lo que descarté
- Vista SQL `UNION` o RPC: migración, grants nuevos y `security_invoker`; el filtro por rol de aprobaciones vive en código igual.
- Tabla `decision_items` materializada: duplica estado de tres tablas y hay que sincronizarla.
- Realtime de las tres tablas: migración de publicación; el refresco por foco y 30 s alcanza para CA6.
- Decidir aprobaciones con el `update` del navegador (`approvals.tsx:49-65`): mueve el deal antes de reclamar la aprobación.
- Server function de lectura nueva: el loader con cliente del navegador ya respeta RLS (regla de `AGENTS.md`).
