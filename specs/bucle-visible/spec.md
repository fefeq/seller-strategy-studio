# Bucle visible: «esto pasó → proponemos cambiar tu estrategia»

Estado: **spec** (2026-12-11). Carril: **GRANDE** (IA automática con gasto, toca `strategy_changes` y acciones de
servidor, varias pantallas). Origen: decisiones 1 y 2 de Marcelo sobre `docs/discovery/competencia/` (05 «Siguiente» 1;
06 «El recorrido del bucle visible», M11–M14) y la «versión completa» para la UAT de Fede (`docs/estado-actual.md`).
Fede (socio) se saltea: la idea llega de discovery.

## 1. Problema

El diferencial de Nokko es cerrar estrategia → ejecución → medición → cambio de estrategia, pero hoy está repartido
y no se ve (05 §1.1). Recorrido actual: Estrategia → 9.ª pestaña «Revisión con IA» → elegir casillas → «Pedir
revisión» → esperar → Sugerencias → aceptar la sugerencia → aparece otro ítem «Cambio de estrategia» → «Aplicar» sin
el porqué al lado, con claves crudas (`k: base → valor`) → a las 24 h no queda rastro. 4 pasos, 4 decisiones, 6+
clics, 4 dudas (06). Además (relevamiento 2026-12-11):

- **G1.** La revisión con IA (`strategy-review.ts`, `parseReview`) no produce un cambio estructurado: aceptar crea un
  `strategy_changes` `op='manual'` que se cierra con «Lo hice a mano». No hay «Antes | Propuesto» real.
- **G2.** La revisión es sólo manual (`requestStrategyReview`); nada la corre el lunes.
- **G3.** Dos decisiones en cadena (aceptar sugerencia → aplicar cambio), claves crudas en `queue-why.tsx:172-177`,
  sin «Qué pasó» ni «Si aceptas» al lado, y el cambio aplicado desaparece de la vista a las 24 h
  (`strategy-execute.tsx:262`).
- **G4.** El informe del lunes (`weekly-report.ts`) es texto plano de deals y leads, sin comparar con la semana
  anterior ni mencionar la estrategia.

## 2. Objetivo

Que el lunes el Owner o Sales Leader vea, sin pedirlo: qué pasó (con cifras y N de datos), qué propone Nokko cambiar
en su estrategia con el antes y el después, y que lo decida con un clic; y que el cambio quede a la vista en el
bloque de Estrategia y se retome en el informe siguiente.

## 3. Decisiones

- **D1 — Revisión automática los lunes** (Marcelo, 2026-12-11; M12). La revisión estratégica con IA corre sola cada
  lunes junto con el informe semanal, por empresa, como **IA automática** (`trigger: "automatic"`): respeta el tope de
  IA en US$ (D7 de `tope-ia-usd`). Con el tope alcanzado o sin poder leer el gasto, no corre y el informe lo dice
  («La revisión de estrategia espera: se llegó al tope de IA»). Sin estimar costos; el gasto queda en
  `integration_usage` como cualquier llamada.
- **D2 — Modo desatendido** (Marcelo, 2026-12-11): construir, revisión independiente (+ Oli si toca permisos),
  mergear, migrar por Lovable con control y foto, regenerar tipos y publicar. Frena sólo para decisiones de producto
  o gasto y para que **Marcelo elija la dirección visual** (`docs/design/direcciones-bucle-visible.html`).
- **D3 — Sin gasto repetido** (Claude). Si la entrada de la revisión no cambió desde la última (`input_fingerprint`,
  ya existe en `runReview`), no se llama al modelo. Una revisión por empresa y por lunes (clave idempotente como la del
  informe). La revisión manual de la pestaña sigue igual.
- **D4 — La IA propone cambios que se pueden aplicar** (Claude; cierra G1). El esquema de la revisión suma un
  `change` opcional por sugerencia, limitado a las tablas y claves que ya se pueden escribir (`WRITABLE` de
  `strategy-execute.ts`) y validado con `parseChange`; un `change` inválido se descarta y la sugerencia queda como hoy
  (sin antes/después). Nada fuera de esas claves (por ejemplo «primario/secundario», que no existe como campo).
- **D5 — Una sola decisión** (Claude, según 06; cierra parte de G3). Una sugerencia de la revisión con `change`
  válido se decide en un solo ítem de la cola: «Aplicar» aprueba la sugerencia, crea el cambio y lo aplica en una sola
  acción de servidor (ADR-001), reutilizando `decide_strategy_suggestion`, `create_strategy_change` y `applyChange`.
  Si la aplicación falla, el cambio queda `pending` en la cola como hoy. «Rechazar» rechaza la sugerencia con motivo
  opcional (ya existe `strategy_decisions.reason`). Sin `change`, el flujo actual no cambia.
- **D6 — El ítem muestra el porqué** (M13). Detalle: «Qué pasó» (hasta 3 viñetas con cifras y «basado en N datos»;
  si N es bajo, la palabra «temprano»), «Antes | Propuesto» en dos columnas con **etiquetas humanas** (mapa clave →
  etiqueta nuevo, cubre todo `WRITABLE` y posicionamiento; nunca la clave cruda) y «Si aceptas: …» (qué cambia, en
  una línea, sin cifras inventadas). Aplica también a los ítems «Cambio de estrategia» que ya existen.
- **D7 — Motivo de rechazo con chips** (M3). Al rechazar, chips opcionales «No aplica», «Ahora no», «Dato
  equivocado» además del texto libre; ignorarlos cuesta 0 clics. Se guardan en el motivo existente.
- **D8 — El informe del lunes cierra el bucle** (M11, alcance acotado). El informe suma: (a) «Proponemos» con las
  propuestas nuevas de la revisión y enlace a cada ítem; (b) «Cambiaste tu <bloque> el <fecha>» por cada cambio
  aplicado en los últimos 7 días; (c) si la revisión no corrió, por qué (tope, sin datos nuevos). La comparación con la
  semana anterior sólo con cifras que ya se pueden calcular (deals, leads por etapa y por segmento); **no se calculan
  «respuestas»** (no hay dato, M16): «sin dato» antes que inventar.
- **D9 — El cambio queda a la vista** (M14). En cada bloque de Estrategia con cambios aplicados (ICP, Segmentos,
  Posicionamiento, Productos): «Cambiado el <fecha> por la revisión semanal · ver antes/después», leído de
  `strategy_changes` (`status='applied'`), también pasadas las 24 h. El deshacer sigue siendo de 24 h y el texto dice
  hasta cuándo («Puedes deshacerlo hasta el 16 dic», P5).
- **D10 — Inicio «Hoy»** (06 paso 1–2). Cuando hay propuestas de la revisión del lunes, Inicio muestra arriba una
  línea «Esto pasó» + «Proponemos: …» que abre el ítem en `/inbox` (1 clic). Forma exacta: Maga y Varo.
- **D11 — Quién** (sin cambio de permisos). Ven y deciden lo que hoy ven y deciden: Owner y Sales Leader
  (`canUseAdvisor`, RLS de `strategy_changes` de 0122). Deal Desk sólo Productos, como hoy.
- **D12 — Un rechazo no vuelve sin dato nuevo** (06 paso 7). Se reutiliza el `evidence_fingerprint` de
  `strategy_decisions`; además la dedupe de la IA no puede depender sólo del título (hoy `hash(element|título)`):
  incluye el `change` (tabla, id, claves) cuando lo hay.

- **D13 — Sólo Owner y Sales Leader ven y deciden las propuestas** (Marcelo, 2026-12-11; responde S1). Una
  sugerencia de estrategia con `change` no se lista ni se decide (aceptar, rechazar ni posponer) para AE, SDR u otros
  roles sin `canAcceptStrategy`: cola, acción de servidor, Telegram y digest. Deal Desk sigue viendo sólo Productos (y
  precios según `needsPriceAccess`). Reemplaza el «como hoy» de D11.
- **D14 — El bloque de estrategia del informe es sólo para Owner y Sales Leader** (Marcelo, 2026-12-11). El cuerpo
  del informe que ve todo el equipo en la app no cambia de alcance (sin propuestas, sin «Cambiaste tu…», sin precios).
  «Proponemos», «Cambiaste tu … el …» y el motivo si la revisión no corrió van en el mail y el Telegram que ya reciben
  Owner y Sales Leader y, en la app, en la línea de Inicio de D10 (sólo para ellos) y en los ítems de la cola (D13).
  Esto ajusta D8: no se guardan en el cuerpo compartido; la restricción la garantiza el servidor o la RLS, no la UI.

- **D15 — Respuestas a Maga** (Claude, 2026-12-11). (1) El chip «Ahora no» pasa a «No es prioridad» (no se confunde
  con «Más tarde», que pospone). (2) «Dejar el actual» rechaza: el ítem sale y por D12 no vuelve sin dato nuevo.
  (3) «Temprano» cuando N < 10 (usa la regla existente de `evidence_level`: baja y media). (4) Se suma el enlace directo
  `/inbox?item=<key>` (Inicio, mail y Telegram). (5) El origen se muestra «por la revisión con IA» salvo que el build
  distinga la semanal sin migración. (6) Editar el «Propuesto» antes de aplicar queda fuera.
- **D16 — Dirección visual A «El cambio a la vista»** (Marcelo, 2026-12-11, mirando
  `docs/design/direcciones-bucle-visible.html`). El botón E del ítem dice «Rechazar» (D5), no «Descartar» (Claude).
- **D17 — Respuestas a Elisa** (Claude, 2026-12-11). (1) «Deshacer» dentro de las 24 h no pisa una edición
  manual posterior: si el campo ya no tiene el valor aplicado, se bloquea con el aviso «Alguien cambió este campo
  después; edítalo en Estrategia» (T17). (2) Si la revisión del lunes falla por el proveedor, el job horario reintenta
  hasta las 12 UTC; después queda «no corrió» con el motivo (T3b). (3) La línea «NO LISTA» de Sergio queda como
  historial; S1 y S2 se resolvieron en §5–§8 y el estado vigente es LISTA CON CONDICIONES (S3–S12).
- **D18 — S3 también en la base** (Marcelo, 2026-12-11; O1 de Oli). Una migración agrega una política RESTRICTIVE de
  SELECT y UPDATE en `suggestions` para las filas `action_type = 'strategy_change'` con `strategy->'change'` (no
  experimento): sólo Owner o Sales Leader, o Deal Desk si la tabla del change es `products`; y
  `decide_strategy_suggestion` chequea el rol para aceptar, descartar y posponer. Excepción a D2 (sin migración):
  autorizada por Marcelo; se aplica por Lovable con control antes y foto después, antes de publicar.

## 4. Criterios de aceptación

- **CA1:** el lunes, con el job horario, cada empresa con datos corre una revisión automática (una por lunes, re-correr
  el job no duplica), registrada como `trigger: "automatic"` en `integration_usage`.
- **CA2:** con el tope de IA alcanzado o el gasto sin leer, la revisión no llama al proveedor y el informe lo dice.
- **CA3:** sin cambios en la entrada desde la última revisión, no hay llamada al modelo.
- **CA4:** una sugerencia con `change` válido muestra «Qué pasó», «Antes | Propuesto» con etiquetas humanas y «Si
  aceptas»; ninguna pantalla muestra una clave cruda (`win_rate_target:`). Un `change` fuera de `WRITABLE` se descarta.
- **CA5:** «Aplicar» en ese ítem deja la estrategia cambiada con un solo clic (sugerencia aprobada, cambio `applied`,
  `undo_until` +24 h) y muestra «Estrategia actualizada · Deshacer» con la fecha límite. Si falla, nada queda a medias
  sin aviso: el cambio queda `pending` y se ve en la cola.
- **CA6:** «Rechazar» acepta chips y texto opcionales; el rechazo no se vuelve a proponer sin evidencia nueva, aunque
  el modelo cambie el título.
- **CA7:** el mail y el Telegram del lunes a Owner y Sales Leader incluyen «Proponemos» y «Cambiaste tu … el …» cuando corresponde, sin cifras
  inventadas ni «respuestas».
- **CA8:** cada bloque de Estrategia con un cambio aplicado muestra «Cambiado el … · ver antes/después» pasadas las
  24 h.
- **CA9:** nadie gana permisos: un AE/SDR no ve ni decide estos ítems; Deal Desk sólo Productos (tests).
- **CA10:** no se guardan prompts ni respuestas de IA en logs de uso (sólo contadores y costo).

## 5. Datos y seguridad

- Sin migración (plan técnico). La corrida automática usa `service_role` sin persona: `strategy_reviews.created_by`
  nulo e `integration_usage` con `user_id` nulo y `trigger: "automatic"` (S4). Respeta el tope de IA antes de llamar.
- Quién ve qué: D13 y D14. Un AE/SDR no recibe por ninguna vía (cola, server function, Telegram, mail, cuerpo del
  informe) una propuesta de estrategia ni su evidencia; Deal Desk sólo Productos y precios con `needsPriceAccess`.
- «Aplicar» corre con la sesión de quien decide (ADR-001), nunca con `service_role`; no sustituye un valor escrito por
  una persona sin un segundo clic «Sustituir» (S10).
- No se guardan prompts, respuestas ni texto de error de IA en logs de uso (CA10). Los datos que van al modelo son los
  registros anonimizados que ya usa la revisión manual.
- Revisa Oli las partes marcadas [OLI] del plan.

## 6. Riesgos y vuelta atrás

- Gasto: la revisión de los lunes es IA automática nueva por empresa; la acota el tope (D1), la reutilización por
  `input_fingerprint` (D3) y una corrida por lunes (S5). Sin tope cargado no hay freno: lo mitiga
  `specs/tope-puesta-en-marcha/`.
- Una propuesta mala aplicada: deshacer 24 h y antes/después visible (D9).
- Vuelta atrás: revertir el PR. La revisión automática deja de correr; sugerencias, cambios y revisiones ya creados
  quedan como datos válidos y se siguen decidiendo con el flujo actual.

## 7. Fuera de alcance

- Contar respuestas o reuniones por segmento (pide dato nuevo; M16).
- «Envías tú con un clic», historial «Decidido» de la cola (M4), materiales desactualizados.
- Cambiar el plazo de deshacer (24 h) o el tope de IA.
- Campos nuevos de estrategia (por ejemplo prioridad primario/secundario).

## 8. Preguntas abiertas

- Migración: no hace falta (Sergio, plan técnico).
- Para Marcelo: la dirección visual (D2).

## 9. Validación

S1 y S2 resueltos (§5, §6, D13, D14) con decisiones de Marcelo: **LISTA CON CONDICIONES** (S3–S12).
Maga: flujo en `diseno.md` · 3 pasos (antes 5), 2 clics (antes 8) · 2026-12-11.
Varo: direcciones-bucle-visible.html · 2 direcciones · P16 · 2026-12-11
Elisa: escenarios.md · 25 escenarios (ALTA 19) · 2026-12-11
Pendiente: patrones (Mobbin para «Antes | Propuesto», P16) → Maga → Varo (direcciones) → **Marcelo elige** → Elisa → build →
revisión independiente + Oli → merge → migración (si hay) → publicar.

### Revisión de Sergio
Sergio: NO LISTA · 2026-12-11 (historial; vigente LISTA CON CONDICIONES, D17; plan: `specs/bucle-visible/plan-tecnico.md`; sin migración, sin ADR nuevo)

- **S1 BLOQUEANTE.** Falta «Datos y seguridad». D11 dice «como hoy», pero hoy un AE/SDR ve y puede descartar las
  sugerencias de estrategia sin asignar (`canActOnSuggestion`; `decide_strategy_suggestion` sólo frena «aceptar»), y con
  D12 su rechazo silencia la propuesta. CA9 pide lo contrario. La sección tiene que decir quién ve y decide qué.
- **S2 BLOQUEANTE.** Falta «Riesgos y vuelta atrás» (revertir el PR, la revisión automática se detiene, los datos quedan).
- **S3.** Por defecto se aplica CA9: una `strategy_change` con `change` no se lista ni se decide (tampoco rechazar ni posponer)
  para quien no cumple `canAcceptStrategy`: cola, `decideSuggestionCore`, Telegram (`notifyUrgent`, digest). Test por rol.
- **S4.** La corrida automática usa `service_role` sin persona: `strategy_reviews.created_by = null`, `integration_usage`
  con `user_id` null y `trigger:"automatic"`. Llama `aiPaused()` antes de `runReview`; pausada no hay `ask` (CA2).
- **S5.** Una revisión por empresa y lunes con reclamo en `job_locks`; ejecuta en el paso `weekly` de `orgMaintenance`;
  sin Inngest, máx. 3 por corrida. Re-correr el job no llama al modelo (CA1, CA3).
- **S6.** El cuerpo del informe lo lee todo miembro: sin precios ni cambios de `products`; «respuestas» = «sin dato».
- **S7.** Un `change` sobre `products.price` lleva causa `price:` y queda oculto a quien no ve precios (`needsPriceAccess`).
- **S8.** La IA no da UUID ni `values` libres: `target_ref` + `fields[{key,value}]`, conversión por tipo de campo y
  `parseChange`; cualquier falla descarta el `change`. Un valor con `[nombre]` se descarta.
- **S9.** Clave D12 = elemento|tabla|op|id|claves|valores actuales: un rechazo no vuelve aunque cambie el título, y un
  cambio aplicado no bloquea propuestas futuras sobre el mismo campo.
- **S10.** «Aplicar» = `decideSuggestionCore` + `applyChange` con la sesión, idempotente. Si pide sustituir un valor de una
  persona (`needs_confirmation`), CA5 admite un segundo clic «Sustituir»; nunca `overwrite` por defecto.
- **S11.** El informe lee las propuestas de la base (sugerencias `:review:` desde el lunes), no del resultado en memoria.
- **S12.** El mapa de etiquetas cubre todo `WRITABLE` con un test que falla si falta una clave (CA4).

### Build (2026-12-11, rama `feat/bucle-visible`, desatendido, sin migración)

Hecho (lint 0 errores, `tsc` limpio, 7752 tests en verde, build OK):
- **D1, S4, S5:** `executeAutomaticReview` (`strategy-review-db.ts`): `aiPaused()` antes de todo, `created_by` null,
  uso con `user_id` null y `trigger:"automatic"`. Lunes por empresa en `strategy-weekly.server.ts` (`weeklyForOrg`):
  reclamo en `job_locks` (`strategy_weekly:<org>`), paso `weekly` de `orgMaintenance`, inline máx. 3; estado de la
  revisión en `job_locks.paused_reason`; reintento hasta las 12 UTC y después «no corrió» (D17(2)).
- **D4, S8, S9, S12:** `change` estructurado (`target_ref` + `fields`), `buildChange` + `parseChange` + `WRITABLE`, clave
  D12 con valores actuales; `price:` en cambios de precio (S7). Etiquetas en `strategy-labels.ts` con test de cobertura.
- **D5, S10:** `applySuggestionCore` (`strategy-apply.ts`) + server fn `applyStrategySuggestion`: aceptar + crear + aplicar
  con la sesión, idempotente; `needs_confirmation` → «Sustituir» / «Dejar el actual» (rechaza), nunca por defecto.
- **D6, D7, D15, D16:** `StrategyDiff` (dirección A) en la cola; «Qué pasó», «basado en N datos» (Temprano < 10),
  «Si aceptas»; chips de rechazo; aviso «Estrategia actualizada» con Deshacer y «Ver en Estrategia»; `/inbox?item=`.
- **D9:** `StrategyChangeMark` en ICP, Modelos de venta, Posicionamiento y Productos; «Cambios de estrategia aplicados»
  con etiquetas y fecha límite por fila. **D10:** `StrategyWeekLine` arriba de `QueueSummary` (server fn
  `strategyWeekLine`, sólo `canUseAdvisor`).
- **D8, D13, D14, S3, S6, S11:** bloque de líderes (mail y Telegram) leído de la base; el cuerpo compartido no cambia; cola,
  `decideSuggestionCore`, Telegram (urgente y digest, ahora con `detector,dedupe_key` para el filtro de precio) filtran
  por `canViewStrategy`.

Automatizado: T1–T4, T5 (etiquetas), T6, T8–T14, T15/T16 (contenido), T17, T18, T19, T20, T21, T22, T24, T25 (suites
existentes en verde).

Queda manual (lista de prueba antes del merge): T2 texto en Inicio (Owner «Ver el tope», SL «Pídele al Owner…») · T5/T7
a 375 y 1440 px · T8 aviso con Deshacer y «Ver en Estrategia» · T10 sin atajos ni gestos · T12 chips a 375 px · T15 mail
real a Owner/SL (y que AE no recibe el bloque) · T17 marca a 375 px · T19 invitado y demo · T22 enlace desde el celular ·
T23 navegación tras Aplicar/Rechazar. Pendiente además: revisión independiente + Oli sobre las partes [OLI].


Ronda 2: R1–R8, R10, O2–O4 resueltos (2026-12-11, misma rama, test en rojo primero en cada uno). R1: sólo la falla del
proveedor se reintenta, hasta 12 UTC y máx. 3 intentos por empresa y lunes (`attempt:N` en `job_locks.paused_reason`);
una respuesta ilegible queda «no corrió». R6: gasto sin leer se reintenta hasta 12 UTC y después «no corrió esta semana:
no pude leer el gasto de IA». R5: las sugerencias se escriben antes de guardar la revisión. O1 (RLS restrictiva) queda
fuera de este PR.

Ronda 3: O1 en la base (migración 0126, `0126_strategy_proposals_visibility.sql`, D18). Dos políticas RESTRICTIVE
(`strategy proposals read` / `strategy proposals update`) y `decide_strategy_suggestion` con chequeo de rol para las tres
decisiones cuando la fila trae `change`; SECURITY INVOKER y grants como en 0122. PGlite:
`src/lib/strategy-proposals-visibility.pg.test.ts` (16 casos, re-ejecutable). Falta aplicarla por Lovable con la consulta
de control antes y la foto después (cuerpo del PR #230), antes de publicar.
