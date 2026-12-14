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

## Construcción — parte visible (2026-12-14, `feat/f024-resultado-ui`)
- Escritura sólo por `record_suggestion_outcome` (deshacer = outcome NULL; `p_edited` NULL = conservar, `true` sólo si
  este dispositivo tiene un borrador editado). La migración local usa `upsert(..., { onConflict: 'suggestion_id',
  ignoreDuplicates: true })` de a una fila, con sólo las columnas con grant (O11). Lógica pura en
  `src/lib/suggestion-outcomes.ts`, lecturas y escrituras en `src/lib/suggestion-outcomes-data.ts` (ambos con test).
- UI en `src/components/outcomes/`: `OutcomeChips` (P24, radiogroup de Radix, 44 px; `sm` 36 px sólo en la tabla de
  Equipo md+), `useMarkOutcome` (optimista, toast «Guardado: X · Deshacer» 5 s; un «Deshacer» viejo no se aplica si el
  valor guardado cambió, T15), `HowDidItGo`, `OutcomeCountsPanel` y `useLocalOutcomeMigration` (montado en /inbox, en
  cualquier vista y ancho).
- D13 (decisión del build): `suggestions` no guarda fecha de aprobación; se usa `updated_at` (último cambio de estado;
  una reasignación o edición posterior también lo mueve) y, sin él, `created_at`.
- Textos de la migración local: los de Maga (U6), no «N migrados · M fuera». Las ya registradas por el equipo no
  cuentan como fuera. Con una falla, la marca no avanza.
- Equipo: chips si `canActOnSuggestion` (D6: sin asignar, cualquiera; asignada, dueño, Owner y Sales Leader); si no,
  texto quieto «Respondió · marcó Ana» o «Sin marcar».
- Al aceptar en la cola, el aviso suma «Cuando sepas cómo salió, márcalo en «¿Cómo salió?».» (`OUTCOME_HINT`).
- Métricas: período del trimestre elegido como [inicio, inicio del siguiente) (`p_to` exclusivo en la función).
- Capturas (datos inventados, harness sin commitear): `docs/design/capturas/sugerencia-resultado/` a 375×812 y 1440,
  claro y oscuro: «¿Cómo salió?» (con y sin marca), Equipo con Resultado, Métricas con datos y vacío. Medido en el
  harness: chips 2×2 de 44 px a 375, una fila de 44 px a 1440, sin desborde horizontal ni errores de consola.
  Pendiente: revisión visual de Varo/Maga sobre esas capturas.
- Chequeos: lint (0 errores), `tsc`, `vitest` (618 archivos) y `build` en verde.

## Revisión del PR #266 (independiente + Varo) — 2026-12-14
- **C1** La marca de la migración local guarda `{ at, pending }`: las sugerencias todavía sin decidir (pending,
  snoozed) no cuentan como «fuera» ni se mencionan en el aviso; se reintentan en cada apertura hasta que se decidan
  (al aprobarse suben, y ON CONFLICT evita duplicar). La marca vieja (sólo fecha) se sigue leyendo.
- **C2** El error tiene su propio aviso (`outcome-error:<id>`) y se cierra el «Guardado» anterior: nunca hereda su
  «Deshacer».
- **C3 (límite aceptado, sin cambio de SQL):** al deshacer (outcome NULL) la fila queda con `updated_by`/`updated_at`
  de quien deshace; `recorded_by`/`recorded_at` conservan los de la última marca (el trigger no los toca con NULL).
  Si la persona vuelve a marcar, pasa a ser la autora.
- **C4** «Deshacer» sólo aplica si la fila guardada es la misma marca que hizo: mismo resultado, `recorded_by` y
  `recorded_at` (`sameMark`).
- **C5** Si el borrador vuelve al original, se borra su variante local (`clearVariant`): no viaja «editado» de más.
- **V1** tarjetas de Equipo en celular con `px-5`. **V2** el chip queda encendido hasta que una lectura traiga otro
  valor guardado (el optimista recuerda sobre qué valor se eligió); el contador «sin marcar» se mueve al instante.
  **V3** chips a `px-3` y `gap-1.5` bajo md; una etiqueta larga puede ir en dos líneas en lugar de desbordar.
  **V4** desde md el Check reserva su lugar apagado: los chips quedan alineados entre filas (medido: mismas x).
  **V6** los nombres llegan: `profiles read` permite leer a quien comparte empresa (`shares_org`, 0002).
  **V7** la cuenta no se repite si ya está en el título. **V8** «Hecha hace 6 d» con espacios sin corte.
  **V9** el panel usa el mismo valor que el selector de trimestre (`2026-Q4`). **V10** «Ir a Sugerencias» en
  `text-accent-text` y esqueleto de chips mientras carga la columna de Equipo. **V5** capturas con el `Toaster` del
  producto (`ui/sonner`).
- Recapturas en `docs/design/capturas/sugerencia-resultado/` (375×812 y 1440, claro y oscuro; 1.er intento del
  harness): sin desborde de chips, sin scroll horizontal, chip encendido tras guardar, sin errores de consola.
