# Puesta en marcha (onboarding-v2) — diseño

## Flujo y usabilidad

**Tarea** (Maga, 2026-12-10; patrones por ID de `DESIGN.md` §8). Quién: founder o responsable comercial B2B, primera vez, en escritorio o en el celular entre dos llamadas.
Qué quiere: «ver que Nokko entendió mi negocio y saber cuánto pipeline necesito». Terminó: ve «El pipeline que
necesitas» con la cuenta, o sabe qué dato falta y dónde ponerlo. Alcance: desde que lanza la lectura hasta Inicio;
Lo básico, Profundidad, Tus fuentes y Líneas de negocio no cambian.

**FLUJO ACTUAL:** P1 Nokko lee (espera, confirma/edita/descarta cada hallazgo, «Seguir a tu diagnóstico») → P2 Líneas
de negocio → P3 Aprobar (6 bloques en una página; 3 botones por bloque y 2 por punto; «Ver tu roadmap») → P4 Tu
roadmap (enlaces, ningún número) · pasos 4 · decisiones 14 (con 8 hallazgos) · clics 11 (19 si confirma los hallazgos) · dudas 6

**PROBLEMAS**
- U1 · P1 · confirma hallazgos que en P3 vuelve a aprobar como bloques; «¿tengo que confirmarlo todo?» (la pantalla necesita un texto para aclararlo) · Nielsen 8 + Krug · 3
- U2 · P1 · a 375 px el primer hallazgo queda a 2 pantallas, detrás del log y de la guía (P-037) · Nielsen 1 · 2
- U3 · P3 · seis «Aprobar bloque» índigo, más «Rehacer con IA» y «Saltar», en una sola vista: no hay acción principal · Hick, P12, §11 · 3
- U4 · P3 · hallazgo de una sola línea, «ACV ?–?», objetivo sin moneda: aprueba lo que no puede leer · Nielsen 6, D6 · 3
- U5 · P3 · «Descartar» por punto es un botón que pasa a «Descartado»; no dice cuántos puntos se guardan · Nielsen 1 · 2
- U6 · P4 · termina sin número: «¿y ahora qué?» (M-002) · Nielsen 1 · 3
- U7 · P4 nuevo · si la lectura no trae cuota o win rate, el final dice «sin dato» y lo manda afuera sin vuelta: el premio queda a 3 o más clics y fuera del recorrido · Nielsen 5 (prevenir > informar) · 3
- U8 · P1 · al terminar la lectura queda una pantalla con un solo botón · Krug · 2

**FLUJO PROPUESTO**
- **P1 Lectura (sólo avance, CA1).** «Paso N de M · faltan X min», barra y cada fuente con su estado (leyendo · leída · no
  pude leerla). Sin botones mientras corre; «Puedes salir: te avisamos cuando termine». Al terminar, avanza sola a P2 con
  el aviso «Lectura terminada: leí 3 de 4 fuentes».
- **P2 Líneas de negocio.** Sin cambios.
- **P3 Revisión (acordeón, un bloque abierto a la vez).** Orden del arquetipo, con «Empresa y moneda» siempre primero y
  Productos al final. Cabecera: «Bloque 3 de 7» y una línea de fuentes («No pude leer precios.pdf»). Cada bloque trae:
  - Puntos con casilla marcada por defecto (CA3), cada uno con su detalle legible; una cifra que falta dice «sin dato»
    y todo monto lleva su moneda (P11, CA4).
  - «Lo que leí»: los hallazgos del bloque en 1 o 2 líneas + «Fuente: …» o «Sin fuente atribuida» (CA2); el nivel
    Confirmado/Deducido/Supuesto queda a la vista (P13).
  - Principal «Aprobar N y seguir» (N = puntos marcados; el último bloque lleva al paso final); secundaria «Saltar por
    ahora»; «Rehacer con IA» en «Más acciones» (P12, D3). Editar un punto se hace en el lugar.
  - Al aprobar, se cierra en «Aprobado · 4 puntos · Deshacer» (P5) y se abre el siguiente.
  - **Productos (D9, CA5).** Una tarjeta por producto. El precio viene con su fuente o como campo vacío «Precio (EUR)»
    con «Sin precio no se crea»; mientras esté vacío no cuenta en N y no traba al resto. Si el nombre existe: «Ya está en
    Productos», sin casilla.
  - **Propuesta U7 (ver DECISIONES_PM):** si falta la cuota (Objetivos) o el win rate de un segmento (Segmentos), la
    tarjeta lo pide como pide el precio. Usa `set_quota`/`upsert_segment`, que ya existen.
- **P4 El pipeline que necesitas (D10, CA7).** Titular-conclusión (P1): «Necesitas 400.000 € de pipeline este trimestre»;
  debajo, la cuenta: «Cuota 100.000 € ÷ win rate 25 % (Mid-market)». Con varios segmentos: «Entre 300.000 € y
  500.000 €» y una línea por segmento («si todo viniera de…»). Principal «Ir a Inicio»; secundaria «Buscar empresas por
  ICP ahora» (F-004, no se toca); «Te toca a ti» queda debajo, como lista quieta.
- Conteo: pasos con acción 3 (antes 4) · decisiones 8 (7 bloques + final) · clics 10 · dudas 2 (precio que falta, moneda si saltó «Empresa»).

**POR QUÉ ES MEJOR:** se revisa una sola vez, con la fuente dentro del bloque (U1, U4: Nielsen 8 y 6) · una acción índigo
por vista y el bloque siguiente se abre solo (U3: Hick, Fitts, P12) · «Aprobar 4 y seguir» dice qué se guarda y deshacer
no pide confirmar (U5: Nielsen 1, P5) · pedir cuota y win rate en la revisión evita el «sin dato» del final (U7: prevenir
le gana a informar) · la lectura no pide nada y avanza sola (U2, U8: Krug, revelación progresiva).

**ESTADOS**
- Cargando: lectura con progreso (más de 10 s; se puede salir). Revisión y final con esqueleto (P2): nunca «0 €» ni un texto suelto.
- Lectura fallida entera: «No pude terminar la lectura» + qué pasó y qué hacer (P4); principal «Volver a tus fuentes»,
  secundaria «Seguir sin lectura». Igual con tope mayor que 0 alcanzado (D4), con el motivo; un tope en 0 lee igual (CA9).
  Fallo parcial: avanza igual y la cabecera de P3 nombra la fuente que falló.
- Moneda (S7): si se saltó «Empresa y moneda» y la propuesta trae otra moneda, Objetivos y Productos piden confirmarla
  arriba de los montos; «Aprobar» queda desactivado y dice por qué.
- Sin cuota: «Pipeline necesario: sin dato · falta tu cuota del trimestre»; principal «Completar tu cuota», secundaria «Ir
  a Inicio». Sin win rate: ese segmento dice «sin dato · falta su win rate» y los demás calculan; si no calcula ninguno, igual.
- Rol sin permiso de precios (CA12): Productos aparece cerrado, sin casilla: «Sólo Owner, Sales Leader o Deal Desk
  cargan productos con precio». No cuenta como pendiente para llegar al final.

**375 y 1440 px.** A 375: una columna; «Lo que leí (3)» plegado bajo los puntos; la principal y la secundaria van en una barra
pegajosa sobre la barra inferior, con safe-area y destinos de 44 px o más (P8). A 1440: puntos a la izquierda y «Lo que leí»
con las fuentes a la derecha, en la misma fila del bloque abierto (la fuente al lado, §2 de la spec).

**Salida y vuelta.** Cada bloque aprobado queda guardado (`block_status`); si sale con ediciones sin aprobar,
`useUnsavedGuard` le avisa. Al volver: lectura en curso → P1; lectura terminada → P2 o P3 según lo guardado; en P3 se abre
el primer bloque pendiente; P4 recalcula desde la base, así que al volver de Completar ya ve el número.

**Choques con la spec (marcados, no cambiados)**
- S6 dice que una sesión en `reading` con la lectura terminada «abre la revisión», pero entre medio está Líneas de negocio, que
  define el orden de los bloques.
- CA12 hoy no se puede alcanzar: sólo owner y sales_leader entran al recorrido completo (`onboarding.tsx:71`) y los dos
  tienen permiso de precios; deal_desk y el resto van a la bienvenida de invitado.
- CA11: hay que renombrar «Onboarding», «Crea tu estrategia GTM», «Nokko lee», «Aprobar», «Tu roadmap» y «Bienvenida».

**LO QUE NO CAMBIARÍA:** Lo básico, Tus fuentes, Líneas de negocio, `protectManual` («Mantengo lo que ya habías escrito»),
deshacer por bloque sólo del Owner, el aviso que lo trae de vuelta, la búsqueda por ICP del final y `/onboarding/completar`.

## Dirección visual
Revisado: 2026-12-11 · Superficie: existente (rediseño) · Respeta: D1, D3, D6, D9, D10, D11, D14, D15 · Dirección **B «Tarjeta con
la cuenta»**, elegida por Claude con la recomendación de Varo (D14), pendiente de que la mire Marcelo: `docs/design/direcciones-onboarding-v2.html`.
- **Mandato de la superficie:** una sola tarjeta abierta. Ves cuánto se guarda antes de aprobar, y lo que falta lo escribes ahí mismo.
  Sale de §1 de `DESIGN.md` («Nokko ya hizo la cuenta y te deja la decisión»). No se toca `DESIGN.md`: tokens, familias y componentes existentes.
- **Momento firma:** en P3, el bloque abierto es la **única superficie blanca** (Card) sobre el papel y lleva el contador «2 de 4 se
  guardan» en `metric`. En P4, **la cuenta escrita en vertical**: la cuota arriba y una fila por segmento, «÷ win rate = pipeline».
- **Palancas (oficio §0):** 4 (una superficie con decisión: blanco sólo donde se decide), 8 (voz: «Aprobar 2 y seguir», «sin dato»)
  y 1, ya existente (Space Grotesk sólo para cifras y `h1`).
- **Descartada, A «Informe anotado»:** sin contenedor y con la fuente al margen. A 375 px la lista de casillas se lee como un formulario de ajustes.

## Jerarquía y layout
- **Cabecera (todas):** `Page` con eyebrow «Puesta en marcha» (CA11) + `h1` titular-conclusión (P1) + la tira de pasos actual con
  los nombres nuevos: 1 Lo básico · 2 Profundidad · 3 Tus fuentes · 4 Lectura · 5 Líneas de negocio · 6 Revisión · 7 El pipeline que necesitas.
  P-038 (la tira a 375 px) queda fuera de alcance.
- **P1 Lectura:** domina «Paso N de M · faltan X min» (`head`) + `Progress` índigo. Debajo, una fila por fuente con su estado en palabra.
  Sin botones mientras corre (CA1). A 375 px el avance queda arriba del pliegue y la guía de lectura, debajo.
- **P3 Revisión.** Orden: línea de fuentes (`text-body` `ink-mid`, con el nombre de la que falló en `ink` 600) → acordeón.
  - Bloques cerrados: fila plana de 52 px sobre el papel, con filete `hairline` abajo, número en un círculo de 24 px (`paper-sunk`;
    aprobado: `state-ok` + palabra), nombre `section-title` y estado a la derecha («Aprobado · 2 puntos» + «Deshacer» ghost `sm`).
  - Bloque abierto: Card (`rounded-lg` + borde + `shadow-xs`). Cabecera: eyebrow «Bloque 3 de 7» + `h2` en `head` (DM Sans, no
    display: X1) y, a la derecha, el contador en `metric` («2 de 4») con «se guardan» en `text-meta`.
  - Escritorio (≥ md): dos columnas dentro de la tarjeta, `minmax(0,1fr) 340px`. A la izquierda, los puntos en filas de grilla
    (casilla 16 · nombre + chip de segmento + `text-meta` · valor 1 · valor 2 · «Editar»), con los valores alineados en columnas
    y `tabular-nums`. A la derecha, «Lo que leí (N)» en caja `paper-sunk` sin borde (la caja «Por qué ahora» de §4, no es una tarjeta
    dentro de otra). Pie: filete + resumen `ink-mid` a la izquierda y, a la derecha, «Más acciones» · «Saltar por ahora» · «Aprobar N y seguir» (P12).
  - 375 px: una columna. Los valores van en una línea bajo el nombre, «Lo que leí (3) · Ver fuentes» queda plegado (`Collapsible`)
    al pie de la tarjeta y «Más acciones» pasa a la cabecera. Barra pegajosa sobre la barra inferior (P8): «Saltar por ahora» outline
    + «Aprobar N y seguir» índigo, que ocupa el resto.
  - Punto desmarcado: opacidad 60 % + «No se guarda» en `text-meta`. La fila entera es el destino táctil (≥ 44 px).
  - Al aprobar, la tarjeta se cierra en la fila «Aprobado · N puntos» y se abre la siguiente (Accordion de Radix, 200 ms; sin
    animación con `prefers-reduced-motion`). Es el único movimiento nuevo.
- **P4 El pipeline que necesitas.** `h1` = conclusión con la cifra o el rango (P1). Debajo, una Card «la cuenta» de 720 px como
  máximo: cuota (eyebrow «Cuota del trimestre · oct – dic 2026», `metric`, «La cargaste en Objetivos y cuota») y una fila por
  segmento con la grilla `24 · 1fr · 24 · 200`: «÷» `ink-faint` · win rate en Space Grotesk 20 + nombre del segmento en `text-meta` ·
  «=» · resultado en `metric`, alineado a la derecha. Las filas que dan los extremos del rango dicen «el más alto» y «el más bajo».
  Pie: «Cada fila supone que todo el pipeline vendría de ese segmento. No promedio ni reparto.» Acciones bajo la tarjeta, a la
  derecha: «Buscar empresas por ICP ahora» outline + «Ir a Inicio» índigo (en 375 px van apiladas en la barra pegajosa, la índigo
  arriba). Al final, «Nokko hará solo» y «Te toca a ti» como listas quietas en dos columnas, con filete arriba y sin tarjeta.
- **Tablet (md–lg):** igual que escritorio; «Lo que leí» baja debajo de los puntos si la tarjeta mide menos de 720 px.

## Componentes
Existen: `Page` (`src/components/page.tsx`) · `Button` (`ui/button.tsx`) · `Checkbox` (`ui/checkbox.tsx`, tinta) · `Card`
(`ui/card.tsx`) · `Accordion` (`ui/accordion.tsx`, `type="single"`) · `Collapsible` (`ui/collapsible.tsx`) · `DropdownMenu`
(`ui/dropdown-menu.tsx`, «Más acciones») · `Input` (`ui/input.tsx`) · `Progress` · `Skeleton` · `ScreenState`/`Empty` (`page.tsx`) ·
`Field` (`setup/ai-fill.tsx`, para editar en el lugar) · `askText` (`confirm-dialog.tsx`, «Rehacer con IA») · `IconText` · `useCurrency()`.
Nuevos, dentro de `src/components/onboarding/` y no en `ui/`:
- **`ReviewBlock`**: la tarjeta del bloque abierto y su fila cerrada. Reemplaza el `<section>` de `blocks.tsx`.
- **`MissingField`**: `Input` con borde punteado `ink-faint` (3:1 o más sobre blanco), rótulo con la unidad («Precio (EUR)»,
  «Win rate (%)», «Cuota del trimestre (EUR)») y el motivo en `text-meta`. Lo usan Productos, Segmentos y Objetivos (D9, D15).
- **`PipelineMath`**: la tarjeta de la cuenta de P4 (operandos rotulados, una fila por segmento).
Los tres son la base de los patrones propuestos de abajo. Si Marcelo los aprueba, pasan a `DESIGN.md` §8 como P15 y P16.

## Patrones propuestos (para §8, los pidió Maga; no se escriben en DESIGN.md hasta que Marcelo los apruebe)
- **P15 · Revisión por bloque con puntos marcables:** acordeón con un bloque abierto, que es la única Card. Contador «N de M se
  guardan» arriba a la derecha y la primaria «Aprobar N y seguir» con el mismo N. Casilla marcada por defecto y la fila entera como
  destino. El dato que falta va en un campo punteado en su fila y no cuenta en N. Al cerrar: «Aprobado · N puntos · Deshacer» (P5).
- **P16 · Cifra con la cuenta a la vista:** `h1` con la conclusión; debajo, los operandos en vertical, cada uno con su rótulo y su
  origen, y el resultado alineado a la derecha en `metric`. Con varios casos, una fila por caso, sin promediar. Si falta un
  operando, ese operando y el resultado dicen «sin dato» y la primaria lleva a completarlo.

## Estados
| ID | Paso | Estado | Qué ve el usuario | CA |
|---|---|---|---|---|
| E1 | P1 | carga | «Paso 2 de 4 · faltan 3 min», barra índigo, fuentes «leyendo · leída · no pude leerla», «Puedes salir: te avisamos cuando termine» | CA1 |
| E2 | P1→P2 | éxito | Avanza sola; en P2, una línea quieta: «Lectura terminada: leí 3 de 4 fuentes» | CA1 |
| E3 | P1 | error / tope > 0 | `ScreenState` de error: «No pude terminar la lectura» + motivo + qué hacer; «Volver a tus fuentes» índigo · «Seguir sin lectura» | CA9 |
| E4 | P3 | carga | Esqueleto: 2 filas cerradas + una tarjeta con 3 filas; nunca «0 €» | CA4 |
| E5 | P3 | bloque abierto | Tarjeta con puntos marcados, contador y «Lo que leí»; cada hallazgo con «Confirmado/Deducido/Supuesto · fuente» | CA2, CA3 |
| E6 | P3 | fallo parcial | Línea de fuentes: «Leí 3 de 4 fuentes. No pude leer precios-2026.pdf.» | CA2 |
| E7 | P3 | cifra que falta | El valor dice «sin dato» en `ink-mid`, nunca «?» ni «–» | CA4 |
| E8 | P3 | campo que falta | `MissingField` en la fila + motivo («Sin precio no se crea», «Sin win rate no entra en la cuenta»); no suma en N | CA5, CA13 |
| E9 | P3 | moneda sin confirmar | Arriba de los montos: «Esta propuesta viene en USD y tu empresa usa EUR. Confirma la moneda» + selector; «Aprobar» desactivado con el motivo debajo | CA4 |
| E10 | P3 | N = 0 | «Aprobar y seguir» desactivado + «Marca al menos un punto o salta el bloque» | CA3 |
| E11 | P3 | aprobado | Fila «Aprobado · 4 puntos» + «Deshacer» (Owner) o «Deshacer lo puede hacer el Owner» | CA3 |
| E12 | P3 | saltado | Fila «Saltado» + «Revisarlo ahora» ghost | — |
| E13 | P3 | producto existente | Fila sin casilla: «Ya está en Productos» | CA5 |
| E14 | P3 | sin permiso de precios | Productos cerrado, sin casilla: «Sólo Owner, Sales Leader o Deal Desk cargan productos con precio» | CA12 |
| E15 | P4 | carga | Esqueleto de la tarjeta de la cuenta; nunca «0 €» | CA7 |
| E16 | P4 | un segmento | `h1` «Necesitas 400.000 € de pipeline este trimestre»; cuota + una fila | CA7 |
| E17 | P4 | varios segmentos | `h1` «Necesitas entre 250.000 € y 500.000 €…»; una fila por segmento, con los extremos rotulados | CA7 |
| E18 | P4 | sin cuota | `h1` «Pipeline necesario: sin dato»; la cuota en punteado «sin dato · falta tu cuota del trimestre»; «Completar tu cuota» índigo · «Ir a Inicio» | CA7 |
| E19 | P4 | segmento sin win rate | Esa fila: «= sin dato · falta su win rate»; el resto calcula; si no calcula ninguna, igual que E18 | CA7 |

## Textos clave
- `h1` P1: «Estoy leyendo tus fuentes» · P3: «Entendí tu negocio en 7 bloques: te quedan 5 por revisar» (baja con cada bloque; al
  final: «Revisaste los 7 bloques») · P4: E16–E18.
- Botones: «Aprobar 2 y seguir» · «Aprobar 2 y ver tu pipeline» (último bloque) · «Saltar por ahora» · «Más acciones» → «Rehacer
  con IA» · «Deshacer» · «Revisarlo ahora» · «Ir a Inicio» · «Completar tu cuota» · «Volver a tus fuentes» · «Seguir sin lectura».
- Contador: «2 de 4 / se guardan». Pie: «1 espera su win rate». Punto fuera: «No se guarda».
- Cifras: «18.000 – 40.000 €», «25 %», siempre con su moneda (`useCurrency`, P11); lo que falta, «sin dato».

## Imagen
Ninguna: `DESIGN.md` §9 (la marca es la llave). El carácter sale de la superficie y la cifra.

## Accesibilidad
- Cada casilla es un `<label>` que envuelve la fila. Su nombre accesible es el del punto («Distribuidoras medianas, Mid-market»).
- El contador y «Aprobar N» se actualizan juntos. El contador lleva `aria-live="polite"` y el botón cambia su nombre.
- El acordeón mueve el foco al `h2` del bloque que se abre. «Deshacer» queda en el orden de tabulación de su fila.
- Borde punteado `ink-faint` sobre blanco: 5,6:1. El `hairline-firm` no llega a 3:1 en un campo que falta.
- La cuenta de P4 se lee en orden lógico: «100.000 € dividido por 25 % igual a 400.000 €» (`aria-label` en la fila; «÷» y «=» con `aria-hidden`).
- A 375 px, la barra pegajosa no tapa el foco: `scroll-padding-bottom` igual a la barra + la barra inferior + la safe-area.
