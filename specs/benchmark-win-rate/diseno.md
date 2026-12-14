# Diseño — Win rate inicial con benchmark citado (F-012)

## Flujo y usabilidad
Maga · 2026-12-14 · respeta D1–D4 y S1–S5. Tarea: un Owner o Sales Leader sin deals cerrados quiere un win rate de
partida que pueda defender; terminó cuando el segmento tiene la cifra guardada y se ve de dónde salió.

FLUJO ACTUAL: onboarding (P1 ve el campo punteado «Win rate (%)» → P2 inventa una cifra → P3 «Guardar» del bloque) ·
editor (P1 celda «Win rate obj. %» → P2 escribe → P3 se guarda al salir, sin aviso) · pasos 4 · decisiones 2 · clics 3
+ tipeo · dudas 4 (dos «¿qué número pongo?», «¿es razonable?», «¿se guardó?»).
PROBLEMAS:
- U1 · onboarding P2 · sin deals no hay de dónde sacar la cifra: inventa o abandona · Nielsen 6, reconocer > recordar · 3
- U2 · editor P2 · lo mismo en la tabla, sin ninguna pista · Nielsen 6 · 2
- U3 · origen · hoy `sourceText` diría «Automático · …» de una cifra que eligió la persona · Nielsen 2 · 2
- U4 · editor · chips en cada celda vacía ensanchan una tabla de 8 columnas · revelación progresiva · 2
FLUJO PROPUESTO (lo mismo en los dos lugares, misma terminología «Referencia de mercado», ya usada en `motions.tsx`):
- **Onboarding**, debajo del campo y de la línea de siempre («Sin win rate no entra…»), sin plegar:
  «Elige una referencia de mercado o escribe el tuyo:» + dos botones píldora «19 % · nuevo logo» «45 % · expansión»
  (≥ 44 px, P8; `aria-pressed`) + «Nuevo logo: vender a clientes nuevos. Expansión: vender más a quienes ya son
  clientes.» + línea `text-meta`: «Ebsta + Pavilion, GTM Benchmarks Report 2025 · datos 2024, tech/SaaS global ·
  oportunidades ganadas sobre abiertas · Ver estudio» (enlace con icono + texto, P6, «se abre en otra pestaña»).
- **Editor de segmento**, sólo en celdas vacías: bajo el campo, botón texto «Ver referencia» → Popover (clic, no
  hover) con el mismo bloque. Elegir guarda al instante como hoy el blur y cierra; se deshace borrando o editando (P5).
  En la tarjeta móvil del segmento, mismo botón.
- **Fuente**: línea visible, nunca tooltip (P8: nada importante depende de pasar el mouse; CA1 dice «a la vista»).
ESTADOS:
- **Sin dato**: campo vacío, se lee «sin dato» como hoy (CA2); ningún botón viene marcado.
- **Referencia elegida**: el campo muestra la cifra, el botón queda con ✓ y debajo «Referencia elegida: 19 % · nuevo
  logo. Puedes cambiarla.»; guardado, origen «Referencia · Ebsta + Pavilion 2025 · elegida por ti» (CA4, ver PM).
- **Editada después**: al cambiar la cifra se desmarca el botón, desaparece la línea de referencia y al guardar el
  origen pasa a «Escrito por ti · Confirmado» (`stampPerson`). Volver a tocar el botón la restablece.
- **Con dato propio** (`closedSample ≥ 1` en 365 días, S2): sin botones ni Popover. Una línea `text-meta` bajo la
  celda: «Referencia de mercado: 19 % nuevo logo · 45 % expansión (Ebsta + Pavilion, 2025) · Ver estudio». Sin
  «por encima/debajo», sin colores de estado ni orden que sugiera comparación (S5, P10).
FLUJO PROPUESTO (conteo): onboarding P1 elige o escribe → P2 «Guardar»; editor P1 «Ver referencia» → P2 elige (guarda)
· pasos 4 · decisiones 2 · clics 4, sin tipeo · dudas 1 («¿esto aplica si no soy SaaS?», dicho en la fuente).
POR QUÉ ES MEJOR: dos opciones visibles en vez de una cifra de memoria (Nielsen 6, Hick con 2); definición junto al
botón (Krug); Popover sólo en la tabla (revelación progresiva); origen honesto (Nielsen 2).
LO QUE NO CAMBIARÍA: el campo punteado y su línea de por qué; el guardado al salir del editor; el umbral de S2.

## Dirección visual
Revisado: 2026-12-14 · Superficie: existente · Respeta: D1–D4, S1–S5, decisiones de Marcelo del 2026-12-14 · Sin tokens
nuevos. Momento firma: ninguno nuevo; la referencia es una ayuda quieta, nunca compite con la cifra ni con «Guardar».
- **Botones de referencia** (onboarding y Popover): dos `Toggle` de `ui/toggle.tsx` (no ToggleGroup: Radix le pone
  `role="radio"`; acá van `aria-pressed`), con la receta de «Píldoras de filtro» (§7): píldora, `text-body` 500,
  cifra `tabular-nums`, alto 44 en < md y 40 desde md, `px-4`, gap 8, `flex-wrap`. Sin elegir: `paper-raised` +
  `border-hairline-firm` + `ink`. Elegido: `accent-brand-soft` + borde índigo + `IconText` con `Check` 16 delante
  (P6: el ✓ acompaña al texto, nunca solo) y `aria-pressed="true"`. Nunca `default` índigo lleno: la primaria sigue
  siendo «Guardar» (P12, §11). Grupo con `aria-labelledby` a «Elige una referencia de mercado o escribe el tuyo:».
- **Definición y fuente**: definición en `text-meta` `ink-mid`, `measure-body`; fuente en `text-meta` `ink-faint`
  (5,13:1 papel, 5,45 blanco: AA). «Ver estudio» = enlace `accent-text` subrayado + `IconText` `ExternalLink` 16
  detrás (P6), `target="_blank" rel="noopener noreferrer"`, `sr-only` «(se abre en otra pestaña)». Espaciado:
  campo → línea de siempre 4 · → pregunta 12 · → botones 8 · → definición 8 · → fuente 4.
- **«Ver referencia»** (editor, sólo celda vacía): `Button variant="link" size="sm"`, `IconText` `BookOpen` 16 + texto,
  alto 44 en < md (área táctil, P8) y 36 desde md, `aria-haspopup="dialog"` + `aria-expanded`. Abre `ui/popover.tsx`
  con clic (nunca hover), `side="bottom" align="start"` anclado a la celda, radio 20, `shadow-soft`, padding 20,
  ancho 320 (a 375 px: 100 % − 32 px, como P15). Dentro: «Referencia de mercado» `section-title` + el mismo bloque de
  onboarding. Esc o clic afuera cierra y devuelve el foco al disparador. Elegir guarda, cierra y lleva el foco al
  campo, que ya muestra la cifra (el disparador desaparece porque la celda dejó de estar vacía).
- **Línea con dato propio** (CA3, S5, P10): `text-meta` `ink-faint`, sin punto, sin icono de estado, sin color;
  «Ver estudio» igual que arriba. En la tabla (≥ md), la línea y el origen guardado no van en la celda: van en una nota
  debajo de la fila (fila extra sin filete superior, desde «Win rate obj. %» hasta el final, un renglón, sin fondo,
  `pb-3`, con `aria-describedby` desde el campo). En 375 quedan bajo el campo, y la tarjeta seleccionada no se tiñe si
  muestra la línea. Nunca dentro del bloque «Win rate real» (`bg-signal/5`): al lado se leería como comparación.
- **Origen guardado**: «Referencia · Ebsta + Pavilion 2025 · elegida por ti» en el mismo `text-meta` que hoy usa
  `sourceText`; editarla pasa a «Escrito por ti · Confirmado». Cambio de `sourceText` + `SOURCE_LABEL` (S3).

## Estados
| ID | Paso (Maga) | Estado | Qué ve el usuario | CA |
|---|---|---|---|---|
| E1 | Onb. P1 · Editor P1 | Sin dato | Campo punteado vacío, botones sin ✓ (onb.) o «Ver referencia» (editor); se lee «sin dato» | CA1, CA2 |
| E2 | Editor P2 | Popover abierto | Panel anclado a la celda con los dos botones, definición y fuente; foco en el primer botón | CA1 |
| E3 | Onb. P1–P2 · Editor P2 | Referencia elegida | Cifra en el campo, botón con ✓ + `aria-pressed`, «Referencia elegida: 19 % · nuevo logo. Puedes cambiarla.» (onb.); origen «Referencia · … · elegida por ti» | CA1, CA4 |
| E4 | Después de E3 | Editada | ✓ se va, desaparece la línea de referencia; origen «Escrito por ti · Confirmado» | CA4 |
| E5 | Cualquiera | Con dato propio | Sin botones ni «Ver referencia»; línea quieta de referencia bajo el campo | CA3 |
| E6 | Antes de E1/E5 | Cargando win rate real | Ni botones ni línea hasta saber si hay `closedSample` (nada aparece para irse) | CA3 |
| E7 | Editor P2 | Error al guardar | Toast con `errorText()` (P4), celda vuelve vacía y sin ✓; el Popover se puede reabrir | CA4 |

## 375 px
- Onboarding: los dos botones entran en un renglón (≈150 px c/u + 8 en 343 px); si no, `flex-wrap` sin cortar el texto.
- Tarjeta móvil del segmento: «Ver referencia» bajo el campo de su media columna; con dato propio, ese campo pasa a
  `col-span-2` para que la línea de referencia no quede en 6 renglones. Popover a ancho 100 % − 32 px, sin scroll lateral.
- Campos a 16 px (P8); ningún toque < 44 px.
