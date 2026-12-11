# Tope mensual de IA en USD por empresa

Estado: **publicada** (2026-12-11: PR #198 mergeado en `3923ea5a`; 0120 aplicada por Lovable con 0121 de comentario y tipos en `ada9cf13`; nokko.ai la sirve). Menores abiertos: R-015 a R-020. Carril: Mediano (toca esquema, gasto y una pantalla).
Fecha: 2026-12-10.

## 1. Problema

El tope de gasto (`org_budgets.monthly_limit`) es mensual, por empresa y en EUR. El costo de IA se mide en USD y,
por la regla del repo, USD y EUR no se mezclan ni se convierten (`src/lib/AGENTS.md`; SDD A2: «USD aparte y
Presupuesto incompleto»). Resultado: **la IA no tiene tope**.

Es peor de lo que parece: la mayoría de las llamadas de IA ni siquiera registran su costo.

| Registra costo en USD hoy | No registra nada hoy |
|---|---|
| Bandeja de respuestas (`inbox_reply_receipts.cost_usd`) | Chat del agente (`agent/agent.server.ts`, cliente propio) |
| Autopilot, con `onCost` (`integration_usage`, `currency='USD'`) | Lectura de onboarding, memoria, descubrimientos, setup-extract, web-research, runner |
| Plays a medida, selección de señales (`custom_play_costs`) | Funciones de `ai.functions.ts` (brief, teardown, propuesta, ICP…), `jev.server.ts` |

Además, sólo OpenRouter devuelve el costo medido. Gemini y la pasarela de Lovable devuelven `null` («sin dato»).

## 2. Objetivo

Que cada empresa tenga un tope mensual de IA en USD, que el Owner lo vea y lo cambie, y que al alcanzarlo la IA se
frene según §5-P1, sin convertir monedas ni estimar costos.

## 3. Decisiones

- **D1 — Tope propio en USD.** Es una columna nueva `org_budgets.ai_monthly_limit_usd numeric` (nulo = sin tope,
  `>= 0`), aparte de `monthly_limit` en EUR. Elegido por Marcelo el 2026-12-10. El tope en EUR sigue igual.
- **D2 — Un solo registro del costo de IA.** Cada llamada de IA de la app deja una fila en `integration_usage` con
  `currency='USD'`, `service='ai'`, `cost_kind` `measured` (o `unknown` con `cost` nulo) y el `trigger` correcto
  (`manual` o `automatic`). Así se reutilizan `logUsage`, `spendTotals` y la RLS que ya existen. Los receipts de la bandeja y
  `custom_play_costs` siguen como están y se suman al total en USD al leer.
- **D3 — Dónde se mide.** Se mide en `ask()` (`src/lib/ai-gateway.ts`), que pasa a recibir un contexto de uso (`orgId`,
  `userId`, `trigger`, `need`), y en el chat del agente (`agent.server.ts`), que tiene su propio cliente. `askPinned`, `askOwn`
  directo (`jev.server.ts`) y `selectSignals` también se cubren. Un test de fuente impide llamar a un proveedor sin
  pasar por el registro.
- **D4 — Dónde se frena.** Se comprueba antes de cada llamada con `aiBudgetState(spentUsd, limitUsd)`, una función pura que
  reutiliza la regla de `budgetState`: aviso al 80 % y pausa al 100 %. Qué se frena depende de §5-P1.
- **D5 — Panel.** En «Gasto en integraciones este mes» se agrega un bloque «IA este mes»: lo gastado en USD, el tope, el
  porcentaje y el estado, más «N llamadas sin dato de costo» cuando las hay. El Owner edita el tope en USD. Los demás ven
  «Sólo el Owner puede cambiarlo». Se usa el mismo upsert y la misma RLS (sólo el Owner escribe).
- **D7 — Al llegar al tope se frena sólo la IA automática** (Marcelo, 2026-12-10; antes P1). Se frenan Autopilot,
  los jobs de fondo y las lecturas programadas. El chat y lo que la persona pide a mano siguen y registran su gasto, igual
  que la regla Q-6 del tope en EUR.
- **D8 — Una llamada sin costo medido cuenta como «sin dato»** (Marcelo, 2026-12-10; antes P2). No suma al tope y marca
  el presupuesto como «incompleto». Nunca se estima. Antes de construir hay que confirmar con Fede qué proveedor usa
  producción (`AI_PROVIDER`, `OPENROUTER_API_KEY`): si no es OpenRouter, el tope no va a frenar nada.
- **D6 — El agente.** La herramienta `integration_budget` suma `gastado_ia_usd`, `limite_ia_usd` e `ia_en_pausa`.
- **D9 — La memoria del chat es IA automática** (Marcelo, 2026-12-11). Lo que Nokko aprende solo del chat
  (`source: chat`) se frena con el tope. Lo que viene de notas de reunión y de decisiones (`meeting`, `decision`) cuenta
  como manual y sigue aprendiendo. Al frenarse no se registra un error: `learnFrom` devuelve `{ paused: true }` y el
  bloque «IA este mes» muestra «Memoria en pausa».
- **D10 — Sin tope por defecto** (Marcelo, 2026-12-11). Al publicar, todas las empresas arrancan con el campo vacío
  («Sin límite») hasta que su Owner cargue un monto. **Cambiada el 2026-12-11** por D1 de
  `specs/tope-puesta-en-marcha/spec.md`: la Puesta en marcha le pide el tope al Owner (sin sugerir número) o lo salta con aviso.
- **D11 — Los plays que leen con Apify o Firecrawl esperan** (Claude, 2026-12-11). Con el tope alcanzado esperan todos
  los plays a medida con un paso de IA, incluidos los que leen señales con Apify o Firecrawl, porque un modelo las elige
  en ese mismo paso. Así no se paga una lectura que no se puede filtrar. Corren los que sólo traen datos.


## 4. Criterios de aceptación

- **CA1:** la migración agrega `ai_monthly_limit_usd` (nulo o `>= 0`), se puede volver a correr y no cambia
  `monthly_limit`.
- **CA2:** toda llamada de IA de la app (chat, onboarding, pantallas, jobs) deja exactamente una fila de uso en USD. Un
  test de fuente falla si aparece un camino a un proveedor que no registra.
- **CA3:** una llamada sin costo medido queda con `cost` nulo y `cost_kind='unknown'`, nunca en 0 ni estimada.
- **CA4:** `aiBudgetState`: sin tope no hay aviso ni pausa; aviso desde el 80 %; pausa desde el 100 %. Tiene tests.
- **CA5:** al llegar al 100 %, lo que §5-P1 indique se frena antes de llamar al proveedor, con un mensaje en español que
  dice qué pasó y qué hacer (`errorText`). Lo demás sigue funcionando.
- **CA6:** el tope en EUR y su comportamiento no cambian (los tests actuales de `planner` y `runner` siguen en verde).
- **CA7:** sólo el Owner puede cambiar el tope en USD (RLS y UI). Los miembros lo ven.
- **CA8:** el panel muestra lo gastado en IA en USD, sin convertir, y las llamadas sin dato.
- **CA9:** nada de esto guarda prompts, respuestas ni texto de error (sólo contadores y costo).

## 5. Preguntas abiertas

Ninguna de producto: P1 y P2 se resolvieron en D7 y D8. Queda un dato que tiene que confirmar Fede: el proveedor de IA de
producción (ver D8).

## 6. Fuera de alcance

- Convertir USD a EUR o unificar los dos topes.
- Topes por persona o por feature.
- Cobrarle al usuario: Fede paga los tokens y después cobra (decisión del 2026-12-09).

## 7. Plan de construcción

1. Migración y tipos.
2. `aiBudgetState` con sus tests.
3. Registro en `ask()`, el chat y los demás caminos, con el test de fuente.
4. Freno de la IA automática (D7).
5. Panel y herramienta del agente.
6. Revisión visual del panel.

## 8. Notas de construcción (2026-12-10)

- **Proveedor de producción confirmado (D8):** OpenRouter con Gemini de respaldo; no existe `AI_PROVIDER`.
- **Una fila por llamada:** una petición rechazada (HTTP de error) no es un cargo y no deja fila; una que salió y no
  tuvo respuesta, o que contestó 200 con un error adentro, deja «sin dato» (o el costo, si lo informa).
- **Una llamada automática que no se puede registrar falla** (G1): si no, nunca llegaría al tope.
- **«Automático»** = nadie lo pidió: piloto que actúa solo, jobs programados y flujo de leads. Un job de fondo que
  lanzó una persona es manual, y una acción del piloto que confirma una persona también.
- **El total en EUR no incluye nada de IA:** `monthBudget` filtra las filas de IA y ya no lee los receipts de la
  bandeja (G2). Todo eso va en el bloque «IA este mes».
- **Orden de salida:** 1) merge, 2) consulta de control, 3) migración 0120 por Lovable, 4) foto, 5) regenerar tipos,
  6) publicar. Publicar sin la 0120 frena toda la IA automática (la lectura del tope falla).
- **Pendiente:** regenerar `src/integrations/supabase/types.ts` después de aplicar la migración, sumar la columna a
  `field-catalog.ts` (lo va a pedir `field-coverage.test.ts`) y quitar los dos casts locales.
- **Queda afuera:** `completeAccount` nunca llega a leer la web (el planner no lista `firecrawl` en
  `enrich_account`); es anterior a este cambio. Un test del planner lo fija: si se agrega esa opción, hay que dejar
  salir `AiPausedError` de ese paso y chequear el tope en el piloto.
- **El tope es aproximado con llamadas concurrentes:** se chequea antes de llamar, así que varias llamadas a la vez
  pueden pasar todas y superar el monto por lo que cuesten. Sumar el mes en SQL (y cerrar esa ventana) queda para
  R-015. El piloto chequea una sola vez, antes de reservar la acción.
- **Plays a medida con el tope alcanzado (D7):** sólo esperan los que tienen un paso de IA. Hoy lo tiene todo paso que
  trae señales (noticias, web, reseñas, casos, Drive), porque un modelo las elige, también cuando la lectura es de Apify
  o Firecrawl. Corren los que sólo traen datos (competidores, personas, empresa, PostHog).
