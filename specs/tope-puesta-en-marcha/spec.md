# Tope de IA en la Puesta en marcha

Estado: **spec** (2026-12-11). Carril: **MEDIANO** (cambia lo que ve el Owner al cerrar la Puesta en marcha; sin
migración, sin permisos nuevos). Origen: decisión 3 de Marcelo sobre `docs/discovery/competencia/05-producto.md` §6.1
(opción A) y `docs/estado-actual.md` («versión completa» para la UAT de Fede).

## 1. Problema

El tope mensual de IA en US$ existe (`specs/tope-ia-usd/`, publicado), pero D10 de esa spec deja a todas las empresas
sin tope hasta que el Owner lo cargue a mano en Conexiones. Hoy hay 0 empresas con tope: la promesa de
«gasto con freno» está construida y nadie la tiene activada (05 §1.2). Con la revisión estratégica automática de los
lunes (`specs/bucle-visible/`), la IA automática va a gastar más; el freno tiene que estar a la vista desde el día 1.

## 2. Objetivo

Que el Owner que termina la Puesta en marcha vea, en el mismo cierre, la pregunta por su tope mensual de IA: elige el
número o sigue sin tope sabiendo qué significa.

## 3. Decisiones

- **D1 — Cambia D10 de `tope-ia-usd`** (Marcelo, 2026-12-11). La Puesta en marcha pide el tope. El Owner elige el
  número; **Nokko no sugiere ninguno** (sin valor precargado, sin placeholder con cifra, sin «recomendado»). Puede
  saltarlo, y al saltar ve un aviso de qué implica. Las empresas existentes siguen como están (no hay backfill).
- **D2 — Modo desatendido** (Marcelo, 2026-12-11, registrado en `docs/estado-actual.md`): construir, revisión
  independiente, mergear y publicar sin preguntar. Esta spec no lleva migración; si apareciera una, se frena.
- **D3 — Dónde** (Claude, técnica/UX). Un bloque «Tope de IA» en el último paso, «El pipeline que necesitas»
  (`src/components/onboarding/pipeline.tsx`), entre la cuenta del pipeline y los botones de salida. No es un paso
  nuevo del stepper: no se toca `STEP_IDS`, `stepReachable` ni `onboarding_sessions`.
- **D4 — Quién lo ve** (Claude). Sólo el Owner (`roles` incluye `owner`), que es el único que puede escribir el tope
  (RLS de `org_budgets`, CA7 de `tope-ia-usd`). Un Sales Leader que hace la Puesta en marcha no ve el bloque. El
  recorrido de invitados (`guest.tsx`) no cambia.
- **D5 — Cuándo aparece** (Claude). Mientras la empresa no tenga tope (`org_budgets.ai_monthly_limit_usd` nulo o sin
  fila). Si ya hay tope, el bloque muestra una línea con el tope actual y un enlace a Conexiones (`/integrations`), sin pedir nada. Si la
  lectura del tope falla, el bloque no se muestra (no bloquea el cierre).
- **D6 — Saltar** (Claude). «Seguir sin tope» no guarda nada: cierra el bloque en esa visita y muestra el aviso en su
  lugar. No se insiste en otra pantalla; si el Owner vuelve a este paso sin tope, la pregunta vuelve a aparecer.
  Sin columna nueva para recordar el salto (evita migración).
- **D7 — Guardar** reutiliza la escritura de `AiMonth` en `src/components/orchestrator/budget-panel.tsx` (mismo upsert
  sobre `org_budgets` con `onConflict: "org_id"`, misma validación: número ≥ 0, coma o punto; vacío no se guarda desde
  acá). Se extrae a una función compartida para no duplicarla. Moneda: siempre US$, nunca EUR ni conversión.
- **D8 — Textos** (Claude, español neutro con «tú»; Varo los puede pulir sin cambiar el sentido):
  - Título: «Tope mensual de IA».
  - Cuerpo: «Nokko usa IA por su cuenta (piloto, lecturas programadas, la revisión de los lunes). Al llegar al tope,
    esa IA se pausa hasta el mes siguiente; el chat y lo que pidas tú siguen funcionando. Tú eliges el monto.»
  - Controles: «Guardar tope» (botón chico del campo) · «Seguir sin tope» (enlace). Ver D9.
  - Aviso al saltar: «Sin tope, la IA automática no tiene freno. Puedes ponerlo cuando quieras en Conexiones.»
    (enlace a `/integrations`).
  - Con 0: «Con 0 se pausa toda la IA automática.» (igual que en Gasto).
  - Toast al guardar: el mismo de Gasto («Tope mensual de IA: US$ N.»).
  - Con tope ya puesto: «Tope mensual de IA: US$ N · Cambiarlo en Conexiones».
- **D9 — P12 de `DESIGN.md` por paso** (corrige la v1 según S4 de Sergio; D3 y CA8 de `onboarding-v2`). El paso ya
  tiene su principal y su secundario: «Guardar tope» va como botón chico pegado al campo (`size="sm"`) y «Seguir sin
  tope» como enlace. La principal del paso no cambia y el bloque no bloquea la salida.

- **D10 — Detalles de Varo aceptados** (Claude, 2026-12-11). El monto inválido se muestra en línea bajo el campo (en
  Gasto sigue el toast). Con el tope en US$ 0 guardado, la línea agrega «la IA automática queda en pausa».

- **D11 — Montos ambiguos** (Claude, 2026-12-11, pregunta de Elisa). Un separador seguido de exactamente 3 dígitos
  («1.500», «1,500») se rechaza como ambiguo: «Escribe el monto sin separador de miles, por ejemplo 1500.». Vale en el
  helper compartido, así que Gasto también lo gana (única excepción a CA7). Recargar la página cuenta como visita nueva
  (D6): la pregunta vuelve si sigue sin tope.

## 4. Criterios de aceptación

- **CA1:** el Owner de una empresa sin tope ve el bloque «Tope mensual de IA» en «El pipeline que necesitas», con el
  campo vacío y sin ningún número sugerido.
- **CA2:** al guardar un monto válido, `org_budgets.ai_monthly_limit_usd` queda con ese valor (US$), aparece el toast
  y el bloque pasa a la línea «Tope mensual de IA: US$ N · Cambiarlo en Conexiones». El panel de Gasto muestra el mismo
  valor sin recargar (se invalida su query).
- **CA3:** un monto inválido (texto, negativo) no se guarda y muestra «Escribe un importe en US$, por ejemplo 20.».
  0 es válido y avisa que pausa toda la IA automática.
- **CA4:** «Seguir sin tope» no escribe nada y muestra el aviso con el enlace a Conexiones.
- **CA5:** un Sales Leader, un invitado y el modo demo no ven el bloque.
- **CA6:** si la lectura del tope o el guardado fallan, el cierre sigue funcionando: la lectura fallida oculta el
  bloque; el guardado fallido muestra `errorText()` y deja el valor escrito.
- **CA7:** el panel «IA este mes» de Gasto se comporta igual que antes (sus tests siguen en verde) y usa la misma
  función de guardado.
- **CA8:** ningún texto convierte ni estima montos; la única moneda es US$.

## 5. Datos y seguridad

Escribe sólo `org_budgets.ai_monthly_limit_usd`, con la RLS existente (0041: lectura para miembros, escritura sólo
Owner; columna de 0120). Sin tablas, columnas, políticas, grants ni server functions nuevas. La lectura reusa
`orchestratorStatus` (S2).

## 6. Riesgos y vuelta atrás

- Un Owner pone 0 sin leer y pausa toda la IA automática: lo mitiga el aviso de CA3.
- Vuelta atrás: revertir el PR. Los topes guardados son datos válidos y quedan; el Owner los cambia en Conexiones.

## 7. Fuera de alcance

- Pedir el tope en EUR (`monthly_limit`) en la Puesta en marcha.
- Recordar el salto entre visitas o insistir desde Inicio.
- Cambiar D7/D8 de `tope-ia-usd` (qué frena el tope y cómo cuenta lo «sin dato»).

## 8. Validación

S1 resuelto (§5, §6), S4 en D9, S5 en los textos: **LISTA CON CONDICIONES** (S2–S7 para el build).
Varo: `diseno.md` · 8 estados (E1–E8) · 2026-12-11.
Elisa: `escenarios.md` · 10 escenarios (ALTA 8) · 2026-12-11.
Build (2026-12-11, rama `feat/tope-puesta-en-marcha`): helper `src/components/orchestrator/ai-limit.ts` (S3, D11),
bloque en `pipeline.tsx`, ancla `tope-ia` en `AiMonth`. T1–T7 y T9 en `pipeline.test.tsx` (rojo antes de construir) y
un caso D11 en `budget-panel.test.tsx` (los previos sin tocar). Los montos se muestran con `usd()` («US$ 20,00»), igual
que en Gasto. Lint (0 errores), `tsc`, test (7588) y build en verde.
Sin probar a mano: T1 a 375 y 1440 px, T5 invitado y demo, T8 (Gasto sin recargar), T9 (el ancla), T10.
Revisión independiente (2026-12-11): APROBADO CON MENORES. Ronda 2, con test en rojo primero: un guardado que lanza
(red) también avisa con `errorText()` (CA6); el monto son sólo dígitos con coma o punto opcional (se rechazan «1e3»,
«0x10», «.5»), y D11 no aplica con parte entera 0 («0.125» vale); la línea de guardado sigue a la lectura refrescada.
Tests: `ai-limit.test.ts` y dos casos en `pipeline.test.tsx`. Lint, `tsc`, test y build en verde.
Pendiente: merge → publicar.

### Revisión de Sergio

Sergio: NO LISTA · 2026-12-11 — falta sólo documentación (S1); con S1 resuelta pasa a LISTA CON CONDICIONES (S2–S7).
Carril MEDIANO confirmado: no cambia esquema, RLS ni grants; suma una segunda entrada a una escritura ya revisada.

Verificado: `org_budgets` tiene `org_id DEFAULT current_org()`, grants a `authenticated` (SELECT/INSERT/UPDATE) y
políticas «org read» (miembros) y «owner write/update» (sólo Owner) en `0041`; la columna es de `0120`. No hace falta
migración, permiso ni objeto nuevo. `PipelineStep` sólo se monta en `onboarding.tsx:207` (no en `guest.tsx`). La IA
del onboarding es `trigger: "manual"` (`onboarding.functions.ts:101`, `onboarding.server.ts:330,349`): un tope en 0
no frena volver atrás en la Puesta en marcha, coherente con D4 de `onboarding-v2`.

- **S1 — BLOQUEANTE (sólo documentación, la escribe el orquestador).** Faltan «Datos y seguridad» y «Riesgos y vuelta
  atrás». Contenido verificado arriba: escribe `org_budgets.ai_monthly_limit_usd` sólo el Owner por RLS existente;
  sin objetos nuevos. Vuelta atrás: revertir el PR; los topes guardados son datos válidos y quedan; el Owner los
  vacía en Conexiones. Riesgo: un Owner pone 0 sin leer y pausa toda la IA automática (mitigado por el aviso de CA3).
- **S2 — CONDICIÓN (lectura, sin duplicar).** El bloque lee con `orchestratorStatus` y la misma `queryKey`
  `["orchestrator-status"]` que `BudgetPanel`; `ai.limit` sale de `readLimit` en `src/lib/ai-budget.ts`. La query va
  con `enabled` sólo si `me.roles` incluye `owner`. Se muestra sólo con `data` y `!data.ai.readFailed`; cargando o
  con error no renderiza nada ni frena el resto del paso. Prohibido un `select` nuevo sobre `org_budgets` o una server
  function nueva. Así CA2 (misma cache), CA6 y CA5 en demo (las server functions se rechazan) salen solos.
- **S3 — CONDICIÓN (guardado).** Extraer de `AiMonth` un helper de cliente en `src/components/orchestrator/` (no en
  `src/lib/ai-budget.ts`, que es de servidor): parseo (coma o punto, ≥ 0), `upsert` idéntico al actual con
  `onConflict: "org_id"`, toast con `usd()` exportado e invalidación de `["orchestrator-status"]`. `AiMonth` sigue
  aceptando vacío = sin tope; el bloque nuevo no (botón deshabilitado con el campo vacío). Errores con `errorText()`.
- **S4 — CONDICIÓN (D9 contradice D3 y CA8 de `onboarding-v2`, decisión de Marcelo).** El límite es por paso, no por
  bloque, y el paso ya tiene 1 principal y 1 secundario. «Guardar tope» va como control del campo (`size="sm"`, no
  `default`) y «Seguir sin tope» como enlace; la única principal del paso sigue siendo la actual. Varo lo confirma a
  375 y 1440 px, con la barra fija de móvil sin tapar el bloque.
- **S5 — CONDICIÓN (textos).** «Conexiones» no existe: la página es «Conexiones» (`/integrations`, como ya
  dice `AI_PAUSED_CAP`). Textos de D8 y el enlace apuntan a `/integrations`; se permite un `id` ancla en `AiMonth`.
- **S6 — CONDICIÓN.** Actualizar el comentario de `pipeline.tsx:107` («nothing is written here») citando esta spec.
  Tests nuevos en `pipeline.test.tsx` para CA1–CA6; `budget-panel.test.tsx` sin tocar y en verde (CA7).
- **S7 — NOTA.** El cuerpo de D8 dice que «el chat sigue»; la memoria del chat sí se pausa (D9 de `tope-ia-usd`).
  Es una simplificación aceptable; Varo puede pulirla sin cambiar el sentido.
