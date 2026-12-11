# Diseño — bucle-visible

## Flujo (Maga)

**Tarea.** Owner o Sales Leader, lunes a la mañana, escritorio o celular, apurado: «enterarme de qué pasó y decidir si
cambio la estrategia». Terminó cuando ve «Estrategia actualizada» (o rechazó) y después encuentra el cambio en su bloque.
AE, SDR y el resto no ven nada de esto (D13, D14): ni línea, ni ítem, ni bloque del informe.

**FLUJO ACTUAL** (código de hoy): P1 Estrategia → pestaña 9 «Revisión con IA» · P2 casillas + «Pedir revisión» y esperar ·
P3 /inbox → buscar la sugerencia → «Aceptar» · P4 buscar el ítem nuevo «Cambio de estrategia» → «Aplicar» (clave cruda,
`queue-why.tsx:172`) · P5 a las 24 h no queda rastro (`AppliedChanges` filtra `undo_until`, y vive en /inbox, no en
Estrategia). **Pasos 5 · decisiones 4 · clics 8 · dudas 5** (¿cuándo la pido?, ¿qué casillas?, ¿qué es `win_rate_target`?,
¿por qué hay otro ítem?, ¿qué cambié la semana pasada?).

**PROBLEMAS**
- U1 · P1–P2 · nadie sabe cuándo pedirla; el lunes nada avisa · Nielsen 1 visibilidad · 4 (lo cierran D1 y D10).
- U2 · P3–P4 · dos decisiones en cadena para un solo «sí» · Hick, Krug · 3 (D5).
- U3 · P4 · clave cruda y el porqué en otro ítem · Nielsen 2 y 6 (reconocer, no recordar) · 3 (D6).
- U4 · Inicio → /inbox · /inbox no acepta abrir un ítem concreto (sin `validateSearch`): con varios ítems, hay que buscarlo ·
  Nielsen 7 · 3. Hace falta `/inbox?item=<key>` para el «1 clic» de D10 y para los enlaces del mail.
- U5 · aviso · hoy hay dos deshaceres distintos (ventana de 5 s del mazo y 24 h en otro bloque) sin decir cuál es cuál ·
  Nielsen 4 consistencia · 2.
- U6 · chips · «Ahora no» como motivo de **rechazo** choca con «Más tarde» (H): quien quiere posponer rechaza, y por D12 la
  propuesta no vuelve sin dato nuevo · Nielsen 5 prevención de errores · 3 → DECISIONES_PM 1.
- U7 · Sustituir · «Dejar el mío» deja el cambio `pending` en la cola (otro ítem que reaparece) y «mío» es ambiguo si lo
  escribió otra persona · Nielsen 2 y 3 · 2 → DECISIONES_PM 2.

**FLUJO PROPUESTO**
- P1 **Inicio, arriba de «Hoy»** (D10; sólo Owner/SL; encima de `QueueSummary`, que sigue contando el ítem). Dos líneas, toda
  la fila es un enlace: «Esto pasó: Mid-market: 3 deals nuevos (+2 vs. la semana pasada)» / «Proponemos: Subir el win rate
  objetivo de Mid-market · y 2 más →» → `/inbox?item=<primera propuesta>`. 1 clic. Desaparece cuando no quedan propuestas.
- P2 **Ítem en /inbox** (P9: lista + detalle). En «Por qué ahora», en este orden: «Qué pasó» (≤3 viñetas + «basado en N
  datos»; con N bajo, la palabra «Temprano» delante) · «Antes | Propuesto» en dos columnas con etiqueta humana por campo
  (op `create`: Antes = «No existe»; vacío = «Sin valor») · «Si aceptas: …» (una línea; si la IA no la dio, no se muestra).
  Acciones (P9, P12): **Aplicar** ↵ (única primaria) · Rechazar E · Más tarde H. Sin «Resolver con el agente» en este ítem
  (Hick: 3 opciones). «Motivo (opcional)» sigue como hoy. 1 clic.
- P3 **Aviso** (P5, un solo aviso que cambia de texto, mismo id): «Aplicando · <título> · Se aplica en 5 s · Deshacer» →
  al confirmar el servidor: «Estrategia actualizada · Puedes deshacerlo hasta el 16 dic, 17:34 · Deshacer · Ver en
  Estrategia». 0 clics. Al rechazar: «Rechazado · <título> · Se aplica en 5 s» + chips «No aplica» · «Dato equivocado»
  (+ el tercero que decida el PM) + Deshacer; un chip suma el motivo, ignorarlos cuesta 0 clics (D7, M3).
- P3b **Sustituir** (S10; solo si `needs_confirmation` o `stale`; sin atajos, como hoy): el ítem vuelve con «Tu equipo
  escribió «25 %» en Win rate objetivo. ¿Lo sustituyes por «30 %»?» · **Sustituir** · Dejar el actual. +1 clic.
- P4 **Estrategia, en el bloque cambiado** (D9; ICP, Modelos de venta por segmento, Posicionamiento, Productos): línea
  quieta bajo el título «Cambiado el 15 dic por la revisión con IA · ver antes/después» (el último; si hay más, «y 2 cambios
  más» dentro). «Ver antes/después» abre el mismo componente «Antes | Propuesto» de P2 (rotulado «Antes | Después»), con
  fecha, quién lo aplicó y Deshacer sólo dentro de las 24 h; pasado el plazo: «Ya no se puede deshacer: edítalo en este
  bloque». El bloque de /inbox «Cambios de estrategia aplicados» queda, con etiquetas y la fecha límite por fila.
- **Mail/Telegram del lunes** (D8, D14; sólo Owner/SL), en este orden: «Cambiaste tu ICP el 8 dic» (cierra el bucle
  anterior) · «Esto pasó» (≤3 viñetas con delta; nunca «respuestas») · «Proponemos» (título + «Antes → Propuesto» en una
  línea + «Decidir en Nokko» → `/inbox?item=`) · el cuerpo actual del informe. Telegram: 1 propuesta + «y 2 más», sólo
  enlaza; no se decide desde ahí (no entra el antes/después ni el «Sustituir»).
**Pasos 3 · decisiones 1 · clics 2 (3 con Sustituir) · dudas 1** («¿alcanzan estos datos?»: la responden N y «Temprano»).
Desde el mail: 2 clics. P4 es consulta, no suma a la tarea.

**ESTADOS Y TEXTOS** (P2, P3, P4; mismo texto en Inicio, mail y Telegram)
- Tope de IA: Inicio, línea quieta «La revisión de estrategia espera: se llegó al tope de IA.» + «Ver el tope» sólo para el
  Owner (sólo él lo cambia); para el SL: «… Pídele al Owner que lo revise.» Gasto sin leer: «… no pude leer el gasto de IA».
- Corrió y no propone: «La revisión del lunes no propone cambios esta semana.» Sin datos nuevos: «Sin datos nuevos desde la
  última revisión: nada que proponer.» Ambas quietas, hasta el lunes siguiente (sin ellas, el usuario no sabe si corrió).
- No corrió (error o pasadas las 12 UTC): «La revisión de estrategia no corrió esta semana.» Sin culpa ni código (P4).
- Falla al aplicar: aviso `errorText()` y el ítem vuelve a la cola como «Cambio de estrategia» `pending` con Aplicar (CA5).
- Carga de la línea de Inicio: hereda el esqueleto de `QueueSummary`; si falla la lectura, la línea no se muestra (la
  cuenta de la cola sigue).

**POR QUÉ ES MEJOR**
- Llega sola el lunes al lugar que ya abre (Nielsen 1; elimina P1–P2 y 2 decisiones). Un ítem, un «sí» (Hick, D5).
- El porqué y el antes/después donde se decide, con palabras (Nielsen 6; Krug). Un aviso, un deshacer con fecha (P5).
- El cambio queda donde vive la estrategia y el lunes siguiente lo retoma (Nielsen 1; M14, M11).

**LO QUE NO CAMBIARÍA**: el mazo y sus atajos (P9); la ventana de 5 s; «Sustituir» como segundo clic deliberado (S10);
la revisión manual de la pestaña; sugerencias sin `change` (D5). Editar el «Propuesto» antes de aplicar (06 paso 4) queda
fuera: quien quiere otro valor rechaza y edita el bloque (1 paso más, aceptable para la v1).

## Dirección visual (Varo)

Revisado: 2026-12-11 · Superficie: existente · Respeta: D5, D6, D7+D15, D9, D10, D13, D14 · Patrones: P5, P9, P10, P12, P13,
P16 (nuevo). Página para elegir: `docs/design/direcciones-bucle-visible.html` (5 pantallas × 375/1440 por dirección).
Las dos viven dentro de DESIGN.md: mismos tokens, tipografía y componentes; cambian qué domina y dónde se abre el antes/después.

**Momento firma (A):** «25 % → 30 %» en cifra grande, con el único color vivo sobre lo que escribe «Aplicar».

| | A · El cambio a la vista (recomendada) | B · El registro del cambio |
|---|---|---|
| Domina en el detalle | «Antes \| Propuesto» en dos columnas; cifras en `metric` (Space Grotesk 28), texto en 14 | el título; el cambio es una tabla de 14 px Campo · Antes · Propuesto |
| Marca de lo propuesto | filete `rule-major` índigo 3 px sobre «Propuesto»; «Antes» en `ink-mid` | peso 600 en la celda; sin color |
| «Si aceptas» | última línea de «Por qué ahora» | fuera de la caja, pegado a los botones; en celular, dentro de la barra fija |
| Ver antes/después (Estrategia) | se despliega dentro del bloque (Collapsible), caja `paper-sunk`; «Después» con filete tinta 2 px | panel lateral (`ui/sheet.tsx`; abajo en celular) con el historial del bloque |
| Inicio | primera fila de «Hoy», filete índigo 3 px, «Proponemos» a 16/24 600 | una fila más de «Hoy», mismo filete tinta 1 px que `QueueSummary` |
| Riesgo | listas y textos largos no ganan con la cifra: ≤3 campos a la vista + «y N campos más» | correcta pero callada; el panel tapa el bloque que cambió |

**Recomendación: A.** Contesta «¿qué cambia?» de un vistazo también en el celular (Maga: lunes, apurado), deja Deshacer al lado
del cambio sin capa encima (P4) y no suma componentes. Si Marcelo elige B, se edita la composición en P16, no se versiona.

### Jerarquía y layout
- /inbox escritorio: libro de P9 sin cambios (lista 1,55 fr + detalle 1 fr, dentro de una Card). Todo lo nuevo va en la caja
  «Por qué ahora» (`paper-sunk/60`), nunca como Card (X14). Celular: carta del mazo + barra fija con las acciones (P8).
- `/inbox?item=<key>` selecciona la fila y, en celular, abre la carta en esa posición («2 de 5»).
- Estrategia: la línea va bajo el `section-title` del bloque (ICP, Modelos de venta por segmento, Posicionamiento, Productos).
- Inicio: la línea va arriba de `QueueSummary`, dentro de «Hoy». Toda la fila es un enlace (destino ≥ 44 px).

### Componentes
Existentes: `queue-book.tsx`, `queue-deck.tsx`, `queue-why.tsx` (reemplaza la lista `k: base → valor`, líneas 171–180),
`queue-actions.ts` (`Descartar` → `Rechazar` en este ítem; `Dejar el mío` → `Dejar el actual`), `ui/sonner.tsx`,
`ui/collapsible.tsx` (A) o `ui/sheet.tsx` (B), `ui/button.tsx`, `home/queue-summary.tsx` como modelo de fila.
Nuevo: `StrategyDiff` (un solo componente, rótulo «Propuesto» o «Después») usado en /inbox y en Estrategia; entra en P16.

### Estados
| ID | Paso (Maga) | Estado | Qué ve el usuario | CA |
|---|---|---|---|---|
| E1 | P1 | propuestas el lunes | línea «Esto pasó: … / Proponemos: … · y 2 más →» | — (D10) |
| E2 | P1 | tope / gasto sin leer / sin propuestas / sin datos / no corrió | línea quieta con el texto de Maga, sin enlace | CA2 |
| E3 | P1 | carga / error de lectura | esqueleto de `QueueSummary` / la línea no se muestra | — |
| E4 | P2 | propuesta con N ≥ 10 | «Basado en N datos» | CA4 |
| E5 | P2 | propuesta con N < 10 | «**Temprano** · basado en N datos» (palabra, sin color) | CA4 |
| E6 | P2 | op `create` / valor vacío | «Antes: No existe» / «Sin valor» | CA4 |
| E7 | P3 | aplicando (5 s) → aplicado | un aviso que cambia de texto, mismo id | CA5 |
| E8 | P3 | falla al aplicar | aviso `errorText()`; vuelve «Cambio de estrategia» con Aplicar | CA5 |
| E9 | P3 | rechazado (5 s) | aviso + chips opcionales + Deshacer | CA6 |
| E10 | P3b | valor escrito por una persona | pregunta + Sustituir / Dejar el actual, sin atajos ni gestos | CA5 |
| E11 | P4 | dentro de 24 h | «Antes \| Después» + Deshacer + fecha límite | CA8 |
| E12 | P4 | pasadas 24 h | «Ya no se puede deshacer: edítalo en este bloque» | CA8 |
| E13 | todos | AE, SDR, otros roles | nada: ni línea, ni ítem, ni bloque | CA9 |

### Textos clave (finales)
- Origen (eyebrow del detalle): «<Urgencia> · Del agente · por la revisión con IA».
- Detalle: «Por qué ahora» · «Qué pasó» · «Basado en 11 datos» / «Temprano · basado en 6 datos» · «Antes» · «Propuesto» ·
  «Si aceptas: <if_accepted>» · «Motivo (opcional)» · «Aplicar» ↵ · «Más tarde» H · «Rechazar» E.
- Sustituir: «Tu equipo escribió «25 %» en Win rate objetivo. ¿Lo sustituyes por «30 %»?» · «Sustituir» · «Dejar el actual».
- Avisos: «Aplicando · <título>» / «Se aplica en 5 s» / «Deshacer» → «Estrategia actualizada» / «Puedes deshacerlo hasta el
  16 dic, 17:34» / «Deshacer» · «Ver en Estrategia». Rechazo: «Rechazado · <título>» / «Se aplica en 5 s · Si quieres, dinos
  por qué:» + «No aplica» · «No es prioridad» · «Dato equivocado» + «Deshacer».
- Estrategia: «Cambiado el 15 dic por la revisión con IA · ver antes/después» · «Antes» · «Después» · «Aplicado por ti el 15
  dic, 17:34 · por la revisión con IA» · «Deshacer» · «y 2 cambios más» · «Ya no se puede deshacer: edítalo en este bloque».
- Inicio y estados quietos: los de Maga (arriba, «ESTADOS Y TEXTOS»), sin cambios.

### Accesibilidad
- «Antes | Propuesto» con `role="group"` y `aria-label` «<campo>, antes y propuesto» (A) o `<table>` con `th scope` (B); el
  lector no depende del color ni del filete. «Antes» sin tachado (legibilidad).
- La pregunta de Sustituir es `role="alert"`; el aviso, `role="status"`. Chips con `aria-pressed`, destino ≥ 44 px en celular.
- «ver antes/después» con `aria-expanded` (A) o foco atrapado y devuelto al cerrar el panel (B).
- Contraste verificado: `ink-faint` sobre `paper-sunk/60` 4,9:1; índigo sobre el mismo fondo 6,8:1.
