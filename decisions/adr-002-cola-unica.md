# ADR-002 — La cola de decisiones es un modelo de lectura en código; cada ítem se decide con su decisor de siempre

Estado: **aceptado (Marcelo, 2026-12-10)** · Fecha: 2026-12-10
Spec: `specs/cola-unica/spec.md` · Plan: `specs/cola-unica/plan-tecnico.md` · Se apoya en: ADR-001

## Contexto

- Lo que espera un sí o un no vive en tres tablas con permisos distintos: `suggestions` (dueño o sin asignar, grants por
  columna de 0118), `agent_pending_actions` (sólo su autor) y `approvals` (las decide owner, sales_leader o deal_desk).
- Hoy cada pantalla y canal las lee y las cuenta a su manera: Inicio, briefing, mail diario y agente dan números distintos
  para la misma persona, y el mail lee con el cliente privilegiado, que no tiene RLS.
- D6 de la auditoría unifica la decisión en «Sugerencias» sin cambiar grants ni RLS (D5, D7 de la spec).

## Decisión

1. La cola no existe en la base: es `loadDecisionQueue(db, scope)` + la función pura `decisionQueue` en `src/lib/`. Sin vistas,
   RPC, tablas ni publicación realtime nuevas.
2. El loader aplica SIEMPRE filtros explícitos que replican la RLS (org, autor, dueño o sin asignar, rol que decide), así el
   mismo código vale con el cliente del navegador, el de la sesión y el privilegiado.
3. Cada tipo de ítem se decide con su decisor existente, siempre en el servidor: sugerencia → `decideSuggestionCore`; acción
   pendiente → `decidePending`; aprobación → core de `decide_approval` vía `executeTool`. El navegador sólo lee.
4. Un solo número de pendientes: `queueCount` sobre el resultado del loader. Ninguna pantalla, mail ni canal cuenta por su lado.
5. Una fuente que no se pudo leer se informa; nunca se muestra «Estás al día» con una lectura fallida.

## Alternativas descartadas

- Vista SQL con `UNION` o RPC: migración y grants nuevos; el gate por rol de aprobaciones seguiría en código.
- Tabla materializada de ítems: duplica estado de tres tablas y exige sincronización.
- Realtime de las tres tablas: migración de publicación; refrescar por foco y cada 30 s cubre el caso.
- Decidir aprobaciones con el `update` del navegador: mueve el deal antes de reclamar la aprobación.

## Consecuencias

- Una fuente nueva de decisiones = un tipo más en `decisionQueue` + su decisor de servidor existente; nunca un decisor paralelo.
- D16 (2026-12-11) aplica la anterior: `strategy_changes` es el cuarto tipo; lo ve y cuenta sólo quien puede decidirlo
  (`canApplyChange`) y se decide con `applyChange`/`rejectChange`/`markDoneByHand` vía sesión, nunca con cliente privilegiado.
- Ampliar grants de `suggestions` o `agent_pending_actions` sigue requiriendo reemplazar ADR-001.
- Decidir aprobaciones por Telegram queda fuera hasta que una migración deje pasar al decisor en `guard_approval`.
- Vuelta atrás: revertir el código; no hay estado en la base que deshacer.
