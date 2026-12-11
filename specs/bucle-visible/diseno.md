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
