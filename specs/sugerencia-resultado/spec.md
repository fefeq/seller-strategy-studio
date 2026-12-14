# Resultado de las sugerencias en la base y ligado a métricas (F-024)

Revisado: 2026-12-14 · Carril: GRANDE (migración + RLS) · Origen: feedback de Fede FD-25 · Hallazgo: F-024
Código: `src/components/suggestions.tsx:261` (`OutcomeCapture`: `readOutcomes`/`toggleOutcome` en el dispositivo), Métricas.

## Problema
«Capturar resultado» se guarda sólo en el dispositivo de quien lo marca: otro miembro o dispositivo no lo ve, se pierde al limpiar el navegador y no se vincula a ninguna métrica, así que nadie sabe si valió la pena aceptar la sugerencia (FD-25).

## Decisiones
- **D1** (Marcelo, 2026-12-14): se hace, con migración. La migración exige su OK explícito sobre el plan técnico antes de escribirla, y la aplica el agente de Lovable.
- **D2** (orquestador): tabla nueva por empresa con RLS `is_org_member`; el autor escribe lo suyo; el líder lee y corrige; nada se borra a escondidas (deshacer). Sergio define esquema, índices y grants; Oli revisa permisos.
- **D3** (orquestador): los resultados que ya están en el dispositivo se migran la primera vez que la persona abre Sugerencias, sin pérdida y sin duplicar.
- **D4**: cifras sólo de datos (P1): Métricas muestra conteos de resultados registrados por tipo, nunca estimaciones.
- **D5** (Marcelo, 2026-12-14): el resultado se registra sólo después de aceptar la sugerencia (la política de
  inserción exige que esté aceptada); Métricas muestra los resultados de las aceptadas.
- **D6** (Marcelo, 2026-12-14): un resultado por sugerencia; gana el último que marca. En una sugerencia sin asignar
  cualquiera del equipo puede corregirlo; en una asignada, su dueño, el Owner y el Sales Leader. «Aceptada» = estado
  `approved` o `resolved`. Lectura: cada persona ve sus resultados y los de las sugerencias que ya ve; Owner y Sales
  Leader, todos; Métricas del equipo sólo como agregados (`suggestion_outcome_counts`).
- **D7** (Marcelo, 2026-12-14): aprobó el plan técnico para escribir la migración (0130). Tras la revisión de Oli
  (O1–O7) el plan se corrigió el mismo día; la migración se escribe con el OK de Marcelo al plan corregido y la
  re-verificación de Permisos de Oli. Aplicarla en producción por el agente de Lovable pide su OK en ese momento.

## Criterios de aceptación (borrador; Sergio, Maga y Varo los ajustan)
- **CA1** El resultado se guarda en la base por empresa y lo ve todo el equipo con permiso. Test PGlite de la migración y de la RLS.
- **CA2** Migración de lo local a la base sin pérdida ni duplicados. Test.
- **CA3** Métricas muestra los resultados registrados, ligados a la sugerencia aceptada. Test.
- **CA4** Un miembro de otra empresa no ve ni escribe nada. Test.
- **CA5** lint, tsc, test, build en verde; migración re-ejecutable, al final del journal.

## Datos y seguridad
Ver `plan-tecnico.md` (Sergio): tabla `suggestion_outcomes` con RLS por empresa, grants por columna, sin DELETE desde el
navegador, función de conteo `suggestion_outcome_counts` (agregados, SECURITY DEFINER) y migración `0130`. Oli revisa
la sección Permisos antes de escribir la migración.

## Fuera de alcance
Borrar el log local · guardar borradores editados en la base (sólo viaja la marca «editado») · notificaciones.

## Riesgos y vuelta atrás
El código nuevo falla si la tabla todavía no existe: orden = migración aplicada en producción (foto de permisos antes y
después) y recién después publicar el código. Vuelta atrás: revertir el PR; la tabla queda sin uso y se puede dejar.

## Validación
- Sergio: NO LISTA → S1 secciones agregadas arriba; S2–S3 pendientes de decisión de Marcelo (cuándo se puede
  registrar el resultado; un solo resultado por sugerencia o uno por persona); S4 permisos como en el plan; S5 orden
  migración → código; S6 migración 0130 (journal idx 128, re-verificar); S7 el log local no se borra y la migración
  local es idempotente (2026-12-14).
- Sergio: LISTA CON CONDICIONES · 2026-12-14 (plan corregido con O1–O7 de Oli)
  - S8 `org_id` lo fija el trigger desde la sugerencia; ninguna política ni función compara `org_id` sin calificar tabla.
  - S9 «Aceptada» = `approved`/`resolved` en la política de INSERT, en el WITH CHECK de UPDATE y en `accepted` del conteo.
  - S10 El navegador escribe sólo vía `record_suggestion_outcome` (sin `upsert`); la migración local inserta de a una fila.
  - S11 Políticas con `org_id = current_org() AND is_org_member(org_id)`; lectura según D6.
  - S12 Los tests PGlite del plan (O1, O2, O3/D6, O5, O6, CA4) existen y pasan; la foto de permisos incluye las 3 funciones.
  - S13 La migración local corre en las dos superficies que montan `OutcomeCapture` y su marca guarda fecha.
- Maga: flujo propuesto · 2 pasos (antes 3, y sin camino para marcar tras aceptar) · 2026-12-14
- Varo: diseno.md · 9 estados · 2026-12-14
- Elisa: escenarios.md · 25 escenarios (ALTA 20) · 2026-12-14

## Decisiones de Marcelo — 2026-12-14 (flujo)
- D8: las «resueltas solas» se marcan sólo desde Equipo; Para mí muestra lo que la persona aprobó.
- D9: el bloque «¿Cómo salió?» va debajo de la cola en Para mí (últimos 30 días, sugerencias aprobadas).
- D10: Métricas no separa borrador editado de no editado (sólo conteos por tipo, sin porcentajes). La migración local corre al abrir /inbox en cualquier pestaña y ancho (una sola superficie monta OutcomeCapture: queue-book.tsx:138).

## Decisiones técnicas tras Elisa — 2026-12-14
- D11: la migración local corre al abrir /inbox; toast único «N migrados · M fuera» por dispositivo y org+usuario, con marca de fecha (entradas posteriores migran después).
- D12: `draft_edited` se conserva cuando otra persona o dispositivo corrige el resultado (p_edited NULL = conservar; nunca pasa de true a false).
- D13: «últimos 30 días» y «Hecha hace N d» cuentan desde la aprobación; si no existe fecha de aprobación, se usa la mejor fecha disponible (decisión del build, documentada).
