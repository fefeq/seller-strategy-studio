# Tope mensual de IA en USD por empresa

Estado: **borrador, esperando 2 decisiones de Marcelo (§5)**. Carril: Mediano (toca esquema, gasto y una pantalla).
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
- **D6 — El agente.** La herramienta `integration_budget` suma `gastado_ia_usd`, `limite_ia_usd` e `ia_en_pausa`.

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

## 5. Preguntas abiertas (decide Marcelo)

- **P1 — ¿Qué se frena al llegar al tope?**
  - (a) Sólo la IA automática: Autopilot, jobs de fondo, lecturas programadas. El chat y lo que la persona pide a mano
    sigue funcionando y registra su gasto. Es coherente con la regla Q-6 del tope en EUR.
  - (b) Toda la IA de la empresa, incluido el chat, hasta el mes siguiente o hasta que el Owner suba el tope.
- **P2 — ¿Qué hacemos con las llamadas sin costo medido (Gemini, pasarela de Lovable)?**
  - (a) Cuentan como «sin dato»: el presupuesto queda «incompleto» y no suman al tope. Si el proveedor de producción
    no informa el costo, el tope no frena nunca. Hay que confirmar con Fede qué proveedor usa producción.
  - (b) Se estiman por tokens con una tabla de precios por modelo, guardada aparte como `estimate`. Rompe la regla
    «nunca estima» y requiere el OK de Fede.

## 6. Fuera de alcance

- Convertir USD a EUR o unificar los dos topes.
- Topes por persona o por feature.
- Cobrarle al usuario: Fede paga los tokens y después cobra (decisión del 2026-12-09).

## 7. Plan de construcción (después de §5)

1. Migración y tipos.
2. `aiBudgetState` con sus tests.
3. Registro en `ask()`, el chat y los demás caminos, con el test de fuente.
4. Freno según P1.
5. Panel y herramienta del agente.
6. Revisión visual del panel.
