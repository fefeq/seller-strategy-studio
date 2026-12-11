# Escenarios — Bucle visible
Revisado: 2026-12-11 · Carril: GRANDE · Total: 25 (ALTA 19 · MEDIA 6 · BAJA 0)

Dirección visual A (D16). Tests en vitest/PGlite junto a los existentes: `strategy-review*.test.ts`, `strategy-review.pg.test.ts`, `strategy-changes-permissions.pg.test.ts`, `decision-queue*.test.ts`, `queue-view.test.tsx`, `queue-summary.test.tsx`, `weekly-report.test.ts`, `proactive.test.ts`. Sin modelo real: `ask` mockeado. Moneda US$ (tope de IA).

## Matriz de cobertura
| Origen | Escenarios |
|---|---|
| CA1 | T1 · CA2 | T2, T3 · CA3 | T4 · CA4 | T5, T6, T7 · CA5 | T8, T9, T10, T11 |
| CA6 | T12, T13, T14 · CA7 | T15, T16 · CA8 | T17, T18 · CA9 | T19, T20 · CA10 | T24 |
| E1, E3 | T21 · E2 | T2, T3, T4, T21 · E4, E5, E6 | T5, T7 · E7 | T8 · E8 | T9 · E9 | T12 · E10 | T10 · E11, E12 | T17, T18 · E13 | T19 |
| S3 · S7 | T19 · T20 · S4 | T1, T2, T24 · S5 | T1 · S6 | T16 · S8 | T6 · S9 | T13, T14 · S10 | T10, T11 · S11 | T15 · S12 | T5 |
| D13, D14 | T19, T16 · D15 (deep link, Telegram sin decidir) | T22, T15 · D12 | T13 |
| Navegación (estado tras Aplicar/Rechazar) | T23 |
| Regresión: sugerencias sin `change`, «Lo hice a mano», revisión manual, cuenta de la cola | T25 |

S1, S2 (documentación) no son probables como escenario. No hay ficha B en el pedido: ver bloque de entrega.

## Escenarios
### T1 · El lunes corre una revisión por empresa y re-correr el job no repite · FELIZ · ALTA
Cubre: CA1 · S4 · S5 · Se verifica: AUTO (integración PGlite) `strategy-review-db` / `strategy-weekly`
Dado/Cuando: una empresa con datos, lunes ≥06 UTC; el job horario corre dos veces seguidas (y con 5 empresas sin Inngest).
Entonces: una sola revisión y un solo informe; `strategy_reviews.created_by` nulo; `integration_usage` con `user_id` nulo, `trigger:"automatic"`; la 2.ª corrida no llama al modelo; sin Inngest, máx. 3 revisiones por corrida. Martes a domingo o lunes antes de las 06: nada.
### T2 · Tope de IA alcanzado: no corre y el informe lo dice · FALLO · ALTA
Cubre: CA2 · E2 · S4 · Se verifica: AUTO (integración) + MANUAL el texto en Inicio
Dado/Cuando: empresa con gasto del mes ≥ tope, llega el lunes.
Entonces: `aiPaused()` antes de `runReview`: cero llamadas a `ask`; mail/Telegram/Inicio dicen «La revisión de estrategia espera: se llegó al tope de IA.»; Owner ve «Ver el tope», Sales Leader «Pídele al Owner que lo revise». Sin enlace a propuestas.
### T3 · No se puede leer el gasto, o el job llega tarde · FALLO · ALTA
Cubre: CA2 · E2 · Se verifica: AUTO (integración)
Dado/Cuando: (a) la lectura de gasto falla; (b) el proveedor falla y ya pasaron las 12 UTC del lunes.
Entonces: (a) no hay llamada al modelo y el texto dice «no pude leer el gasto de IA»; (b) el informe sale igual con «La revisión de estrategia no corrió esta semana.», sin código ni culpa.
### T4 · Nada nuevo desde la última revisión: no se gasta · BORDE · ALTA
Cubre: CA3 · E2 · Se verifica: AUTO (unitario `strategy-review-core`)
Dado/Cuando: el lunes con la misma entrada (`input_fingerprint`) que la última revisión.
Entonces: cero llamadas al modelo; estado `reused`; Inicio y mail dicen «Sin datos nuevos desde la última revisión: nada que proponer.» Con datos que cambiaron, sí llama una vez. Una empresa sin datos: `no_data`, sin llamada.
### T5 · El Owner ve el porqué y el antes/después con palabras · FELIZ · ALTA
Cubre: CA4 · E4 · S12 · Se verifica: AUTO (`queue-view.test.tsx`, `strategy-labels.test`) · MANUAL a 375 y 1440 px
Dado/Cuando: el lunes hay una propuesta válida (win rate objetivo 25 → 30 %, N=11) y el Owner abre el ítem.
Entonces: «Qué pasó» (≤3 viñetas), «Basado en 11 datos», «Antes | Propuesto» con etiqueta humana, «Si aceptas: …»; botones Aplicar · Rechazar · Más tarde; ni `win_rate_target` ni `k: base → valor` en ninguna pantalla. Un test falla si falta la etiqueta de cualquier clave de `WRITABLE`.
### T6 · La IA propone algo que no se puede escribir · FALLO · ALTA
Cubre: CA4 · S8 · Se verifica: AUTO (unitario `parseReview`/`parseChange`)
Dado/Cuando: el modelo devuelve un `change` con clave fuera de `WRITABLE` (p. ej. «primario/secundario»), un `target_ref` inexistente, un `update` sin ref, un valor de tipo equivocado o con `[nombre]`.
Entonces: cada `change` se descarta y la sugerencia queda como hoy (sin antes/después); no hay UUID ni `values` libres; las demás sugerencias de la revisión no se pierden.
### T7 · Pocos datos, alta nueva y valor vacío · BORDE · MEDIA
Cubre: CA4 · E5 · E6 · Se verifica: AUTO (`queue-view.test.tsx`)
Dado/Cuando: propuesta con N=6; otra `create`; otra cuyo valor actual está vacío.
Entonces: «Temprano · basado en 6 datos» (N<10; sin color); «Antes: No existe»; «Antes: Sin valor». Listas largas: ≤3 campos y «y N campos más».
### T8 · «Aplicar» con un solo clic · FELIZ · ALTA
Cubre: CA5 · E7 · Se verifica: AUTO (`strategy-execute.pg.test.ts`) · MANUAL el aviso
Dado/Cuando: el Sales Leader toca Aplicar en la propuesta del T5.
Entonces: sugerencia aprobada, cambio `applied`, `undo_until` +24 h, `decided_by` = quien aplicó, con su sesión (nunca `service_role`). Un solo aviso pasa de «Aplicando · Se aplica en 5 s · Deshacer» a «Estrategia actualizada · Puedes deshacerlo hasta el <fecha, hora> · Deshacer · Ver en Estrategia». El valor cambió en el bloque.
### T9 · Falla al aplicar: nada queda a medias · FALLO · ALTA
Cubre: CA5 · E8 · Se verifica: AUTO (integración con `applyChange` fallando)
Dado/Cuando: Aplicar con la escritura rechazada (sin conexión o RLS).
Entonces: aviso con `errorText()` (nunca «[object Object]»); el cambio queda `pending` y reaparece en la cola como «Cambio de estrategia» con Aplicar y las mismas etiquetas; la estrategia no cambió. Reintentar aplica ese mismo cambio, sin duplicarlo.
### T10 · Alguien escribió ese valor a mano: «Sustituir» · BORDE · ALTA
Cubre: CA5 · E10 · S10 · Se verifica: AUTO (integración) · MANUAL el texto y que no haya atajos
Dado/Cuando: un compañero cambió «Win rate objetivo» a 25 % tras la propuesta y el Owner toca Aplicar.
Entonces: no se pisa nada; el ítem pregunta «Tu equipo escribió «25 %» en Win rate objetivo. ¿Lo sustituyes por «30 %»?» (`role="alert"`, sin atajos ni gestos). «Sustituir» aplica (+1 clic); «Dejar el actual» rechaza y el ítem sale. Nunca `overwrite` por defecto.
### T11 · Doble clic o reintento no aplica dos veces · BORDE · MEDIA
Cubre: CA5 · S10 · Se verifica: AUTO (integración)
Dado/Cuando: dos Aplicar seguidos (doble clic, o dos pestañas) sobre la misma sugerencia, y un reintento con la sugerencia ya aprobada y su cambio `pending`.
Entonces: un solo `strategy_change`, un solo valor escrito; el segundo clic no da error visible ni crea un ítem fantasma.
### T12 · Rechazar con y sin motivo · FELIZ · MEDIA
Cubre: CA6 · E9 · Se verifica: AUTO (`decideSuggestion` + cola) · MANUAL chips a 375 px
Dado/Cuando: el Owner toca Rechazar; (a) toca «No aplica»; (b) no toca nada; (c) escribe texto largo.
Entonces: aviso «Rechazado · <título> · Se aplica en 5 s» con chips «No aplica», «No es prioridad», «Dato equivocado» y Deshacer; el chip se suma a `reason` (≤500); ignorarlos cuesta 0 clics y guarda sin motivo. Deshacer dentro de 5 s devuelve el ítem a la cola.
### T13 · Un rechazo no vuelve aunque el modelo cambie el título · DOMINIO · ALTA
Cubre: CA6 · D12 · S9 · Se verifica: AUTO (unitario clave + integración PGlite)
Dado/Cuando: rechazada una propuesta sobre «Win rate objetivo» de Mid-market; el lunes siguiente el modelo propone lo mismo con otro título y con la misma evidencia.
Entonces: no se crea ítem nuevo (misma clave: elemento|tabla|op|id|claves|valores actuales). Si hay evidencia nueva (cambia `evidence_fingerprint`), sí puede volver.
### T14 · Tras aplicar, una propuesta futura sobre el mismo campo puede volver · BORDE · MEDIA
Cubre: CA6 · S9 · Se verifica: AUTO (unitario clave)
Dado/Cuando: se aplicó 25 → 30 %; semanas después los datos sugieren 35 %.
Entonces: la clave cambia (el valor actual ya es 30) y la propuesta aparece; el cambio aplicado no bloquea.
### T15 · El mail y el Telegram del lunes cierran el bucle · FELIZ · ALTA
Cubre: CA7 · S11 · D15 · Se verifica: AUTO (`proactive.test.ts`, `weekly-report.test.ts`) · MANUAL el enlace en un mail real de prueba
Dado/Cuando: Owner y Sales Leader, con una propuesta nueva y un cambio aplicado hace 6 días.
Entonces: orden «Cambiaste tu ICP el <fecha>» · «Esto pasó» · «Proponemos» (título, Antes → Propuesto, «Decidir en Nokko» → `/inbox?item=<key>`) · cuerpo actual. Las propuestas se leen de la base (sugerencias `:review:` desde el lunes). Telegram: 1 propuesta + «y 2 más», sólo enlaza, no decide. Cambio de hace 8 días: no aparece. Sin propuestas ni cambios: sin bloque.
### T16 · Sin cifras inventadas ni «respuestas»; el cuerpo compartido no filtra · DOMINIO · ALTA
Cubre: CA7 · S6 · D14 · Se verifica: AUTO (`weekly-report.test.ts`)
Dado/Cuando: se arma el informe con deals/leads de dos semanas y una propuesta sobre `products.price`.
Entonces: la comparación usa sólo deals y leads por etapa/segmento; «respuestas» = «sin dato», sin porcentajes inventados; primera semana sin comparación = «sin dato». El cuerpo guardado que lee todo miembro no trae «Proponemos», «Cambiaste tu…», precios ni cambios de `products`.
### T17 · El cambio queda a la vista y se deshace dentro de 24 h · FELIZ · ALTA
Cubre: CA8 · E11 · Se verifica: AUTO (`strategy-screens.test.tsx`, PGlite) · MANUAL a 375 px
Dado/Cuando: cambio aplicado hace 3 h en Posicionamiento; el Owner abre Estrategia.
Entonces: bajo el título del bloque «Cambiado el <fecha> por la revisión con IA · ver antes/después» (`aria-expanded`); despliega «Antes | Después», «Aplicado por <quién>» y «Deshacer» con la fecha límite. Deshacer restaura el valor anterior una sola vez. Con 3 cambios: «y 2 cambios más».
### T18 · Pasadas las 24 h: sigue visible, ya no se deshace · BORDE · ALTA
Cubre: CA8 · E12 · Se verifica: AUTO (PGlite con reloj simulado)
Dado/Cuando: el mismo cambio, 25 h después; y un intento de deshacer por llamada directa.
Entonces: la línea y el antes/después siguen; no hay botón y dice «Ya no se puede deshacer: edítalo en este bloque». La llamada directa a deshacer se rechaza y el valor no cambia. En /inbox «Cambios de estrategia aplicados» sigue con la fecha límite por fila.
### T19 · AE, SDR, otros roles, invitado y demo no ven nada · PERMISOS · ALTA
Cubre: CA9 · E13 · S3 · D13 · D14 · Se verifica: AUTO (`strategy-changes-permissions.pg.test.ts`, `decision-queue-guards.test.ts`) · MANUAL invitado y demo
Dado/Cuando: una propuesta con `change` pendiente; entra un AE, un SDR, un rol sin `canAcceptStrategy`, un invitado y el modo demo.
Entonces: no la ven en cola, Inicio, bloque de Estrategia, cuenta de la cola, mail, Telegram ni digest; y llamando a `decideSuggestionCore`/`applyStrategySuggestion` no pueden aceptar, rechazar ni posponer (el rechazo de un AE no silencia la propuesta). Invitado/demo: las server functions se rechazan. Owner y Sales Leader sí la ven y deciden.
### T20 · Deal Desk sólo Productos; los precios, a quien los ve · PERMISOS · ALTA
Cubre: CA9 · S7 · Se verifica: AUTO (permisos)
Dado/Cuando: propuestas sobre ICP, Posicionamiento y `products.price`; entra Deal Desk (y un rol sin acceso a precios).
Entonces: Deal Desk ve sólo la de Productos y la de precio según `needsPriceAccess`; nadie sin acceso a precios la ve ni en la cola, ni en el aviso, ni en el mail. El cambio de precio lleva causa `price:`.
### T21 · Inicio: la línea de «Esto pasó» y sus estados · FELIZ · MEDIA
Cubre: E1 · E2 · E3 · Se verifica: AUTO (`queue-summary.test.tsx`) · MANUAL 375 y 1440 px
Dado/Cuando: el Owner abre Inicio con propuestas; luego sin propuestas; luego con la lectura fallando; luego un AE.
Entonces: con propuestas, arriba de «Hoy», «Esto pasó: …» y «Proponemos: … y 2 más →» (fila entera enlace ≥44 px, 1 clic a la primera propuesta); sin propuestas, la línea quieta del estado correspondiente, sin enlace; cargando, esqueleto; si la lectura falla la línea no se muestra y la cuenta de la cola sigue; el AE no ve nada. Desaparece cuando no quedan propuestas.
### T22 · Enlace directo `/inbox?item=<key>` · FELIZ · MEDIA
Cubre: D15 · Se verifica: AUTO (`queue-view.test.tsx`) · MANUAL en celular («2 de 5»)
Dado/Cuando: el Owner abre el enlace del mail con varios ítems; luego un enlace a un ítem ya decidido, a una clave inexistente y uno abierto por un AE.
Entonces: selecciona esa fila (en celular abre la carta en esa posición); con ítem ya decidido o inexistente muestra la cola normal sin error; el AE no ve la propuesta ni su título.
### T23 · Recargar, atrás y otra pestaña tras Aplicar o Rechazar · NAVEGACIÓN · ALTA
Cubre: CA5 · CA6 · Se verifica: MANUAL (no hay test de navegador en el repo)
Dado/Cuando: justo después de Aplicar (caso A) o de Rechazar (caso B), el Owner recarga con F5, va atrás y adelante, y abre el mismo enlace `?item=` en otra pestaña.
Entonces: A: el ítem no vuelve a la cola, no hay segundo aplicado ni segundo aviso, el valor sigue en 30 %. B: el ítem sigue rechazado, sin registro fantasma ni segunda decisión. Ningún estado anterior vuelve.
### T24 · No se guardan prompts ni respuestas de IA · DOMINIO · ALTA
Cubre: CA10 · S4 · Se verifica: AUTO (unitario sobre la fila de `integration_usage`)
Dado/Cuando: una revisión automática exitosa y otra con error del proveedor.
Entonces: las filas de uso tienen sólo contadores, costo, `need:"strategy_review"`, `trigger:"automatic"`; ni prompt, ni respuesta, ni texto de error del proveedor en usage ni en logs.
### T25 · Lo que ya andaba sigue igual · REGRESIÓN · ALTA
Cubre: D5 · D6 · Se verifica: AUTO (`strategy-review.test.ts`, `strategy-suggestions.test.ts`, `decision-queue*.test.ts`, `strategy-execute*.test.ts`)
Dado/Cuando: sugerencia sin `change`; ítem «Cambio de estrategia» ya existente (`op='manual'`); revisión manual de la pestaña «Revisión con IA»; tope de gasto en EUR.
Entonces: la sugerencia sin `change` se acepta/descarta como hoy (sin «Antes | Propuesto»); el ítem viejo muestra etiquetas humanas y no claves crudas, «Lo hice a mano» sigue; la revisión manual funciona igual; la cuenta de la cola cuenta el ítem; el tope en EUR no se toca.

## Prueba antes del merge
Con una empresa de prueba (datos inventados) como Owner en la preview, forzando la corrida del lunes:
1. Forzá la corrida del job dos veces: ¿hay una sola revisión y un solo informe? (CA1)
2. Con el tope de IA en 0: ¿Inicio y el mail dicen que la revisión espera por el tope y no se gastó nada? (CA2)
3. Con propuestas: ¿Inicio muestra «Proponemos» y un clic abre el ítem? ¿Se ve «Qué pasó», «Antes | Propuesto» y «Si aceptas», sin ninguna clave cruda, también a 375 px? (CA4)
4. Tocá Aplicar: ¿el aviso dice «Estrategia actualizada» con la fecha límite y el bloque de Estrategia cambió? Recargá con F5 y atrás: ¿no se repite nada? (CA5, T23)
5. Mirá el bloque en Estrategia y «ver antes/después»; tocá Deshacer. Con un cambio de más de 24 h: ¿sigue la línea y no hay Deshacer? (CA8)
6. Rechazá otra propuesta con un chip; forzá otra revisión con el mismo dato: ¿no vuelve? (CA6)
7. Cambiá a mano el valor antes de Aplicar: ¿pregunta «Sustituir» y no pisa por su cuenta? (CA5)
8. Abrí el mail y el Telegram del lunes: ¿están «Cambiaste tu…», «Esto pasó» y «Proponemos» con enlace, sin «respuestas»? (CA7)
9. Entrá como AE, SDR, Deal Desk, invitado y demo: ¿nadie ve las propuestas, y Deal Desk sólo Productos? (CA9)
