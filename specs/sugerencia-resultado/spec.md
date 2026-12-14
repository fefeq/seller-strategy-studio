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

## Criterios de aceptación (borrador; Sergio, Maga y Varo los ajustan)
- **CA1** El resultado se guarda en la base por empresa y lo ve todo el equipo con permiso. Test PGlite de la migración y de la RLS.
- **CA2** Migración de lo local a la base sin pérdida ni duplicados. Test.
- **CA3** Métricas muestra los resultados registrados, ligados a la sugerencia aceptada. Test.
- **CA4** Un miembro de otra empresa no ve ni escribe nada. Test.
- **CA5** lint, tsc, test, build en verde; migración re-ejecutable, al final del journal.
