# UAT de Fede · ronda 1 (bugs de la Puesta en marcha)

Estado: **construida** en `fix/uat-fede-1` (2026-12-11), PR abierto; falta la revisión independiente, el merge y publicar. Carril: MEDIANO (cambia comportamiento de la Puesta en marcha; F-009 toca qué escribe la
IA). Origen: capturas de la UAT de Fede en nokko.ai (empresa «Postin Viernes»), pasadas por Marcelo. Ninguno de estos
bugs lo cubría lo publicado hoy (tanda de hallazgos, O-005).

## Bugs

- **F-007 · El paso vuelve atrás.** En el paso 5 «Líneas de negocio», al aceptar las líneas, la Puesta en marcha vuelve
  al paso 3 «Tus fuentes». Esperado: avanza a 6 «Revisión».
- **F-008 · «Editar» no edita.** En la revisión (bloque Posicionamiento) «Editar» no deja cambiar el texto. Esperado:
  edición del punto antes de aprobar.
- **F-009 · El texto de la IA inventa y se lee mal.** El posicionamiento generado trae afirmaciones sin respaldo
  («la primera solución nativa en español», «el doble de clientes», «análisis lingüístico profundo», «bloqueamos por
  código cualquier publicación»), campos duplicados («Cliente objetivo» y «Mejores clientes»; «Diferenciador» y
  «Diferenciación»), «Mejores clientes» presentado como evidencia cuando son hipótesis, y todo en un bloque corrido.
  Esperado: (a) el prompt prohíbe cifras, superlativos y capacidades que no estén en las fuentes, y marca como
  hipótesis lo que no está observado; (b) sin campos duplicados; (c) se muestra como «**Campo:** valor», un campo por
  línea, con el texto completo legible.
- **F-010 · No se puede crear un plan gratis.** Productos exige precio «Mayor que 0»
  (`src/components/onboarding/missing-field.tsx:9`). Esperado: 0 es válido (plan Free); vacío sigue siendo «sin dato».
- **F-011 · «Completar con IA» abre vacío.** Desde Inicio, «Completar con IA» lleva a `/onboarding/completar` con la
  web y los documentos vacíos, aunque la empresa ya cargó su web y fuentes en la Puesta en marcha. Esperado: precargar
  lo que ya tiene (web, fuentes leídas) o llevar al paso que corresponde. Ya pasaba ayer.
- **F-012 · Win rate inicial por benchmark** (pedido, no bug). Proponer un win rate de partida según tipo de negocio y
  cliente, que mejore con los datos de cada empresa. Choca con la regla «no inventar cifras»: necesita decisión de
  Marcelo (fuente citada o «sin dato»).
- **Nota · Clay sin cupo.** «Buscar empresas por ICP» falló porque el plan de Clay se agotó. No es un bug de Nokko;
  es gasto de un tercero (decide Marcelo).

## Decisiones

- **D1 — Modo desatendido** (Marcelo, 2026-12-11) para F-007 a F-011: construir, revisión independiente, mergear y
  publicar. **Sin migración**: si aparece una, se frena. Vale sólo para esta spec.
- **D2 — F-012 con fuente** (Marcelo, 2026-12-11): win rate inicial por tipo de negocio sólo si viene de un estudio
  publicado, citado al lado; sin fuente, «sin dato»; luego se ajusta con los deals de cada empresa. Va en su propia
  spec, después de estos bugs (fuera de este build).
- **D3 — Sin datos de clientes en el código** (CLAUDE.md §7): el texto que Fede reescribió no se carga en el repo ni en
  tests; los tests usan una empresa inventada.

## Criterios de aceptación

- **CA1.** F-007, F-008, F-010 y F-011 reproducidos con un test que falla antes del arreglo.
- **CA2.** F-009: test de que el prompt de posicionamiento incluye las prohibiciones y de que la vista muestra un
  campo por línea sin duplicados; prueba manual con la web de una empresa de prueba.
- **CA3.** Lint, typecheck, test y build en verde.

## Build (2026-12-11, `fix/uat-fede-1`)

Sin migración, sin dependencias nuevas. Tests con una empresa inventada (D3).

| Bug | Causa | Arreglo | Test que falló antes |
|---|---|---|---|
| F-007 | **No confirmada.** «Continuar con estas líneas» guarda «Revisión» (test). La captura muestra `step = "sources"` guardado. Al paso 3 sólo se llega con el indicador de pasos, con «Volver a tus fuentes» de una lectura fallida o eligiendo la profundidad. Además, un paso guardado que no se podía abrir mandaba al inicio. | `openStep` (`src/lib/onboarding.ts`): un paso guardado que no abre lleva al último alcanzable, no a «Lo básico». Volver a «3. Tus fuentes» con una lectura ya terminada pide confirmar (`backToSourcesNeedsConfirm` + `askConfirm`). | `-onboarding.test.tsx` («falls back…», «asks first…») |
| F-008 | **No confirmada del todo.** En el test, «Editar» guarda bien. La captura muestra el botón encima de un título largo de dos líneas: el título del punto era el `one_liner` y el botón podía encogerse. Además, cada campo se editaba en un input de una sola línea, con el texto cortado. | El título pasa a ser «Posicionamiento propuesto» y el botón lleva `shrink-0`. El editor muestra cada campo entero en un textarea (`Field multiline`) a una columna. | `blocks-review.test.tsx` («F-008 / F-009…») |
| F-009 | El prompt pedía los cinco campos de Dunford además de la frase de Moore, de ahí los pares duplicados. No prohibía cifras, superlativos ni capacidades sin fuente. La revisión mostraba el texto corrido. | `TRUTH_RULES` en `setup-extract.server.ts` (lectura, Completar y «Rehacer con IA»). `positioningFields` descarta «Mejores clientes» y «Diferenciación» cuando su par tiene valor, y así se ve y se guarda lo mismo. `PositioningLines` muestra «**Campo:** valor», uno por línea, en la revisión y en Completar. | `setup-prompt-truth.test.ts`, `review-items.test.ts` (los de F-009 se escribieron junto con el arreglo; CA2 no pide que fallen antes) |
| F-010 | `fillItem` y `MissingField` exigían un precio mayor que 0 (decisión D9 de onboarding-v2). El servidor (`upsert_product`, `nonnegative`) ya aceptaba 0. | Si la persona escribe o edita un 0, es un plan gratis. Vacío o negativo no se envía. Un 0 leído por la IA se sigue pidiendo (S5: nunca un relleno). | `review-items.test.ts`, `blocks-review.test.tsx` («F-010…»), `upsert-product.test.ts` |
| F-011 | `AiFill` arrancaba con estado vacío y no leía lo que la Puesta en marcha ya tenía. | `completarPrefill` (puro) precarga la web de la empresa (si no hay, la de la sesión) y el texto de cada fuente leída bien (entradas «Leído en la puesta en marcha · …» de Conocimiento), sin repetir la web y sin pisar lo que la persona escribió. No hace ninguna llamada paga. | `ai-fill-prefill.test.tsx`, `completar-prefill.test.ts` |

Chequeos: lint 0 errores (57 warnings, ninguno de archivos tocados), `tsc` limpio, 556 archivos y 7944 tests en verde,
build OK.

**Para probar a mano (nokko.ai, empresa de prueba):**

1. Paso 5: confirmar líneas, «Continuar con estas líneas» → «6. Revisión». Clic en «3. Tus fuentes» → pide confirmar.
   Si F-007 vuelve a pasar, anotar qué se tocó justo antes.
2. Revisión, Posicionamiento: campos en negrita, uno por línea, sin «Mejores clientes» ni «Diferenciación» junto a su
   par. «Editar» → textareas con el texto entero; editar y aprobar guarda lo editado.
3. Leer la web de una empresa de prueba: el posicionamiento no trae cifras, superlativos ni capacidades que la web no
   dice, y lo supuesto lleva «(hipótesis)». Es la prueba manual de CA2: depende del modelo.
4. Productos: precio 0 con cobro mensual → se crea en `/products` a 0. Vacío → no se crea.
5. Inicio → «Completar con IA»: la web y el texto de las fuentes leídas aparecen precargados.

### Ronda 2 (revisión independiente, 2026-12-11)

- Completar lee Conocimiento con `org_id` explícito y `limit(20)`, no sólo por RLS. La web se precarga aunque `me`
  llegue después que las fuentes: cada campo se cierra recién cuando trae su valor.
- `TRUTH_RULES` regla 1: se permiten los derivados que pide el prompt (ACV = precio × 12, cuota = anual / 4),
  explicados en notes o summary. Regla 4: «(hipótesis)» va sólo en los textos libres (one_liner, short_pitch,
  elevator_pitch, tagline). Los fragmentos de la frase (target_customer, need, category, key_benefit,
  competitive_alternative, differentiator) no lo llevan; su evidencia va en basis o en notes.
- Confirmar «volver a tus fuentes»: un test prueba que una lectura nueva no toca `business_lines` ni el diagnóstico,
  así que «tus líneas de negocio se mantienen» es cierto.
- Los tests de la precarga esperan con `waitFor` y no con esperas fijas.
