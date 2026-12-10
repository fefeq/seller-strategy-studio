# Gasto en integraciones: que el tope frene y que nada se pague dos veces (G-001 a G-007)

Estado: **lista para construir**. Carril: MEDIANO; si hace falta migración, pasa a GRANDE. Fecha: 2026-12-10.
Hallazgos: `docs/audits/hallazgos.md` G-001 a G-007, auditados por George.

## Decisiones

- **D1 (Marcelo, 2026-12-10):** un tope mensual en 0 pausa todo lo automático. Si el campo queda vacío, no hay tope.
  Vale para el tope en EUR y, cuando exista, para el de USD.
- **D2 (Marcelo):** si Apollo da timeout, la cadena se frena: no se pasa a Clay. La llamada queda registrada como
  «sin dato» (`cost_kind='unknown'`, `cost` nulo).
- **D3 (Marcelo):** los costos fijos estimados (precios del planner, Firecrawl en el onboarding) se muestran aparte,
  como «aprox.». No suman al gastado real ni cuentan para el tope, y marcan el presupuesto como incompleto. Nunca
  se mezclan con lo medido.
- **D4 (técnica):** el gasto del mes se suma en la base, con una función o vista de agregado, o con `fetchAll`
  paginado. Nada de un `select` cortado a 1000 filas. Si la lectura falla, el resultado es «en pausa»: el freno
  falla cerrado.
- **D5 (técnica):** todos los gateways de proveedores (OpenRouter, Gemini, Lovable, Clay, Apify, Parallel y Jev)
  usan `AbortSignal.timeout`. Un error de red (status 0) después de enviar la llamada no pasa al siguiente
  proveedor.
- **D6 (técnica):** hay un solo cálculo de gasto, `monthBudget` o `spendTotals`. `budgetFor` de los plays a medida
  lo reutiliza y suma sólo EUR.
- **D7 (técnica):** los jobs pagos reservan el trabajo antes de gastar (lease en `job_locks` o marca previa) y
  revisan el error de su escritura final.
- **D8 (Marcelo, 2026-12-10): modo desatendido para esta tanda.** Esta spec, `tope-ia-usd` y `arreglos-auditoria`
  quedan autorizadas para:
  - mergear PRs en verde (los 4 chequeos y la revisión independiente aprobada);
  - publicar en Lovable;
  - aplicar migraciones por el agente de Lovable, con la consulta de control antes y la foto después. Si algo sale
    raro, se frena;
  - escribir las specs D6 y D7 (cola única y onboarding) hasta el diseño.

  Cualquier acción que no esté en esta lista frena la sesión hasta que vuelva Marcelo.
- **D9 (técnica):** los jobs pagos no se reintentan solos; un 503 transitorio queda `failed` y se repite a mano.
- **D10:** un tope en 0 o una lectura fallida no frena lo que pide una persona (onboarding, revisión estratégica).
  Con un tope mayor que 0 ya alcanzado, esas dos acciones se siguen frenando como antes.

## Criterios de aceptación

- **CA1 (G-001):**
  - Si la lectura del gasto falla, lo automático queda en pausa.
  - Con más de 1000 filas en el mes, el total sigue siendo exacto.
  - Un tope en 0 pausa; un tope vacío no.
  - Todo esto tiene tests, y los tests actuales de `planner` y `runner` siguen en verde.
- **CA2 (G-002):**
  - `APOLLO_TIMEOUT` no pasa a Clay y queda registrado en `integration_usage` como `unknown`.
  - Ningún gateway queda sin timeout; lo cuida un test de fuente.
  - Un error de red no repite la llamada en otro proveedor de IA.
- **CA3 (G-003):** el gasto de Apollo se registra justo después de la llamada paga, aunque fallen las escrituras.
  El reveal de teléfono deja la fila `pending` antes de escribir los contactos, y un reintento no vuelve a pagar.
- **CA4 (G-004):** `background-job` y `enrichLead` reservan el trabajo antes de gastar y no repiten trabajo pago en
  un reintento. El barrido horario no re-enriquece un lead reservado.
- **CA5 (G-005):** la revisión estratégica registra `currency='USD'` y `cost` nulo. Los estimados se muestran
  aparte como «aprox.», no suman al gastado y marcan «incompleto». El panel lo muestra así.
- **CA6 (G-006):** `budgetFor` usa el cálculo único, suma sólo EUR y no cuenta un «sin dato» como 0.
- **CA7 (G-007):**
  - La sincronización de Gmail recorre todos los leads en `contacted`, paginando.
  - Un error en el insert del receipt se informa y no se pierde.
  - `pollTaskRun` de Parallel no se traga los errores.
- **CA8 (P-031, P-032):**
  - Si la lectura del panel de gasto falla, aparece un error con «Reintentar»; no desaparece.
  - Con el tope vacío, dice «Sin límite: no habrá avisos ni pausa».
  - El campo del tope muestra «€».
- **CA9:** lint, typecheck, test y build en verde. Si hay migración, es re-ejecutable y lleva su test en PGlite.

## Notas de construcción (2026-12-10, rama `fix/gasto-integraciones`)

- **Sin migración.** El gasto del mes se suma con `fetchAll` paginado (D4).
- **Consecuencia de D3:** los precios del planner son estimados, así que hoy casi nada suma al tope en EUR. En la
  práctica el tope frena con 0, con un fallo de lectura o con cargos medidos en EUR.
- **Jobs (D7, D9):** sólo `posthog_sync` y `weekly_report` conservan reintentos; el resto corre una sola vez.
- **`strategy_reviews.cost`:** ya no se escribe ningún importe. La columna es `NOT NULL DEFAULT 0` y nada la lee;
  guardar nulo necesita migración.
- **Queda afuera:**
  - Inicio («Lo que hice solo», `src/components/briefing.tsx`) no pide `cost_kind` ni `currency`, así que no muestra
    ningún importe. Para mostrarlo: sumar esas columnas a su consulta, paginarla y formatear en la moneda del cargo.
  - Una RPC de agregado para `monthBudget` (necesita migración).
  - Cómo cuentan los estimados para el tope: espera decisión de Marcelo.

## Fuera de alcance

El tope de IA en USD (`specs/tope-ia-usd/`) va después, sobre esta base.
