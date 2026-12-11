# DESIGN.md — Nokko

Revisado: 2026-12-10 · Dueño: Varo · Cambios: los aprueba Marcelo.
Documenta el sistema **tal como está** en el código y en producción, para medir la revisión visual. No es un
rediseño. Gana el código (`src/styles.css`, `src/components/ui/`, `src/components/page.tsx`): este archivo cita
tokens, no repite valores (salvo marca). `[INCONSISTENTE]` = lo que el código o las capturas contradicen; cada
uno lleva ID (X1…) para que la revisión lo mida y lo cierre.

## 1. Mandato (aprobado por Marcelo, 2026-12-10, D5)

- **Para quién y cuándo:** un founder o responsable comercial B2B, entre dos llamadas, que necesita saber qué
  mover hoy en su pipeline sin abrir una planilla.
- **Qué tiene que sentir:** que Nokko **ya hizo la cuenta y le deja la decisión**: cada pantalla abre con una
  conclusión, y nada sale sin su permiso («Nada sale sin tu permiso», Inicio).
- **Contra qué está:** contra el CRM de carga de datos y el panel de administración: ninguna pantalla abre con
  una tabla vacía, un número inventado o diez botones iguales.

## 2. Referentes (verificados el 2026-12-10)

- **Attio** (https://attio.com) — CRM; tablas densas con salud «Healthy / Watch / At risk». Tomamos: la densidad
  de herramienta y los tres estados de salud con color propio (`state-ok/watch/alarm`).
- **Gráficos de The Economist** (fuera del software; lecciones verificadas en
  https://www.thedataschool.de/johann-shin/visual-storytelling-done-right-5-lessons-from-the-economist/) —
  el título dice la conclusión; neutros apagados y un solo color vivo para el dato clave. Tomamos: el titular-
  conclusión (P1) y la regla «el índigo sólo marca lo accionable». De ahí salen papel, tinta y filetes.
- **Calibración de densidad** (biblioteca de gusto de Marcelo): más datos que Toggl, menos adorno que Deel.
- Linear **no** es referente (Marcelo, 2026-12-10, D5); se quita también del comentario de `styles.css`. Los atajos
  visibles (⌘K, ⌘J, ↵ H E en Sugerencias) se quedan por mérito propio: son de herramienta, como Attio.

## 3. Tipografía

| Rol                       | Familia                 | Uso                                      | Utilidad                                                   |
| ------------------------- | ----------------------- | ---------------------------------------- | ---------------------------------------------------------- |
| Título de página y cifras | Space Grotesk 600       | sólo `h1` y números                      | `page-title` 24/30 → 28/34 desde md, `metric` 28/34        |
| Todo lo demás             | DM Sans 400 / 500 / 600 | cuerpo, rótulos, `h2`/`h3`               | `text-body` 14/20, `section-title` 14/20 600, `head` 18/24 |
| Rótulo / antetítulo       | DM Sans 500             | eyebrow sobre el título, etiqueta de KPI | `eyebrow` 12/16 `ink-faint`                                |
| Dato secundario           | DM Sans                 | fechas, origen, «ahora»                  | `text-meta` 12/16                                          |

- Cifras siempre tabulares (`tabular-nums`, regla base en `table td/th` y `.font-mono`); nunca monoespaciada.
- Tracking −0,02em en Space Grotesk, −0,01em en `h2/h3`. Texto largo: `measure-body` (64ch).
- Escala título/cuerpo: 2× (28/14). Más baja que la vara de 3–4×; es una herramienta densa, se acepta.
- [INCONSISTENTE] X1 · `h2` debería ser DM Sans (regla base), pero 27 `h2` en 22 archivos usan `font-display` o
  `text-2xl+` («Cambios de las últimas 24 horas» en Estrategia, «Pipeline de leads» y «Conversión de los leads»
  en Leads móvil): compiten con el `h1`.
- [INCONSISTENTE] X2 · Se cargan 6 pesos (Space Grotesk 500/600/700 + DM Sans 400/500/600); el sistema usa 4.
  Quedan utilidades de «Nokko Edición» sin rol actual: `lede-xl` 84, `lede-l`, `lede-m`, `figure` 62,
  `figure-s`, `smallcaps`, `kicker` (= `eyebrow`), `note`, `evidence`; `font-mono` y `font-tipo` = DM Sans.
- [INCONSISTENTE] X3 · 12 tamaños sueltos `text-[Npx]` en 8 archivos (agent, ai-text, advisor, abm…).

## 4. Color

**Marca:** índigo `#3b45d6` (claro) / `#8e97ff` (oscuro); tinta `#14161a`; papel `#f6f6f4`.

| Token                                             | Significa                              | Cuándo                                                         |
| ------------------------------------------------- | -------------------------------------- | -------------------------------------------------------------- |
| `background` = `paper`                            | fondo de la app (gris cálido)          | siempre                                                        |
| `card` = `paper-raised`                           | superficie de bloque                   | tarjetas, paneles, popovers                                    |
| `muted`/`secondary` = `paper-sunk`                | hundido                                | pistas de Tabs, cajas «Por qué ahora», chips                   |
| `foreground` = `ink` · `ink-mid` · `ink-faint`    | texto principal · secundario · rótulos | `ink-faint` ≥ 5:1 sobre papel (AA)                             |
| `border` = `hairline` · `input` = `hairline-firm` | filete · borde de campo y vacío        |                                                                |
| `accent-brand` (índigo)                           | acción principal y selección           | botón primario, ítem activo de nav, barra de progreso          |
| `accent-brand-soft`                               | selección suave                        | fondo del ítem activo en sidebar, `::selection`, Badge default |
| `accent-text` / `signal`                          | enlace y cifra accionable              | links «Del agente», `Kpi tone="signal"`                        |
| `state-ok` · `state-watch` · `state-alarm`        | sano · atención · riesgo               | sólo estado, salud, urgencia; siempre con palabra              |
| `paper-alarm`                                     | fondo de alarma                        | Badge destructive                                              |
| `series-1…5`, `series-rest`                       | gráficos                               | tinta, índigo, teal, naranja, gris                             |
| `focus`                                           | anillo de foco                         | `:focus-visible` 2 px + 2 px de separación                     |

- 60-30-10 en producción: papel / tarjetas blancas y tinta / índigo. Un acento.
- Tema oscuro con `.dark` (ThemeToggle, `nokko-theme`): mismos tokens; en oscuro `destructive-foreground` es tinta
  porque blanco sobre `#f87171` da 2,77:1.
- [INCONSISTENTE] X4 · Alias heredados: `lime`, `blue`, `red`, `signal` valen el mismo índigo. El código usa los
  alias 171 veces (77 archivos) y los semánticos `accent-brand/accent-text` 2 veces. «red» es índigo y el rojo de
  verdad es `state-alarm`: el nombre engaña. Comentarios de `button.tsx` todavía dicen «lima».
- [INCONSISTENTE] X5 · Dos rellenos fuertes compiten: índigo (`Button default`) y tinta negra (`secondary`: botón
  «Agente ⌘J», chip «30 min», Switch encendido). La tinta llena se lee como primaria.

## 5. Espacio y grilla

- Unidad 4 px (escala Tailwind). Contenedor `Page`: `max-w-7xl`, márgenes `px-4` / `sm:px-5` / `md:px-10`,
  `pt-6` / `md:py-10`, `pb-28` para librar la barra inferior; cabecera `mb-6` / `md:mb-8`.
- Grillas de una columna con `minmax(0,1fr)` e hijos `min-width:0` (regla base): la página nunca scrollea de costado.
- Escritorio: sidebar fija (colapsable a riel, ⌘/Ctrl+B) + barra superior con buscador ⌘K, Avisos y Agente.
- Celular (< md): barra superior (marca, Buscar, Avisos, Menú) + cajón izquierdo + barra inferior de 5.
- [INCONSISTENTE] X6 · No hay token de ritmo entre secciones: Inicio separa ~48 px, Estrategia ~64 px con filete.

## 6. Forma, profundidad e iconos

- Radios: `--radius` 10; botones `rounded-lg`, Tabs `rounded-lg`/`md`, Badge `rounded-full`, KPI y Panel `rounded-lg`.
- Profundidad: **borde fino + `shadow-xs`**, uno solo. Tarjeta = `rounded + border + bg-card + shadow-xs`.
- Filetes arriba del bloque (`rule-section`), no cajas; `rule-major` 3 px índigo.
- [INCONSISTENTE] X7 · Radios mezclados: `Card` declara `rounded-xl` (16) pero una regla global lo fuerza a 12;
  la tarjeta de Inicio (guide-card, home-card) va con `rounded-2xl/3xl` (~20–24) y los KPI a 8. Tres radios de
  tarjeta en la misma pantalla.
- Iconos (NK-0168): lucide sólo vía `IconText`, 16 px en botones y 20 en nav, trazo 1,75, siempre con texto.
  Un icono por concepto (Trash2 borrar, Eraser descartar cambios, Ban descartar/descalificar, X cancelar/cerrar,
  Check hacer, Spline Theory U, Cable conectar). Única excepción: «›» del riel.
- [INCONSISTENTE] X8 · «+ Nuevo deal / cuenta / lead» usan un «+» de texto (7 casos), no `IconText` con `Plus`.

## 7. Componentes

| Componente                                                                                                    | Ruta                              | Cuándo sí                                                                                              | Cuándo no / variantes                                                                  |
| ------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Button                                                                                                        | `ui/button.tsx`                   | `default` índigo = la acción principal (una por vista) · `outline` = resto · `ghost` en filas · `link` | `destructive` sólo con confirmación. Alto 40/36 (md), `sm` 44/28, táctil ≥ 44 en móvil |
| Badge                                                                                                         | `ui/badge.tsx`                    | conteos, etiquetas                                                                                     | default índigo suave · secondary · destructive · outline                               |
| Card / Panel                                                                                                  | `ui/card.tsx`, `page.tsx` `Panel` | un bloque con título (`section-title`)                                                                 | nunca tarjeta dentro de tarjeta                                                        |
| Page                                                                                                          | `page.tsx`                        | toda pantalla: FlowStrip + eyebrow + `h1` + acciones a la derecha                                      |                                                                                        |
| Kpi                                                                                                           | `page.tsx`                        | la única tarjeta de cifra: `hero` (Inicio, Pipeline), `normal`, `compact` (Leads), `inline`            | `tone` alarm/signal sólo con significado                                               |
| HealthDot                                                                                                     | `page.tsx`                        | salud: punto + «Sano / Atención / En riesgo»                                                           | nunca color sin palabra                                                                |
| Empty                                                                                                         | `page.tsx`                        | vacío: con `title` + `action` = caja punteada; sólo texto = línea quieta                               |                                                                                        |
| ScreenState                                                                                                   | `page.tsx`                        | carga (Skeleton), error (`errorText` + Reintentar), sin permiso                                        | nunca contenido a medio cargar                                                         |
| Tabs                                                                                                          | `ui/tabs.tsx`                     | secciones de una pantalla; scrollea y difumina el borde con más pestañas                               |                                                                                        |
| FlowStrip                                                                                                     | `flow-strip.tsx`                  | «Leads → Cuentas → Pipeline → Métricas» + «Después: …»                                                 | sólo en esas cuatro                                                                    |
| SwipeDeck                                                                                                     | `swipe-deck.tsx`                  | mazos de decisión (Sugerencias, Inicio); decide tras la ventana de deshacer                            |                                                                                        |
| IconText                                                                                                      | `icon-text.tsx`                   | todo icono                                                                                             |                                                                                        |
| EntityCombobox                                                                                                | `entity-combobox.tsx`             | campo que nombra empresa, persona, partner o producto                                                  | nunca input libre                                                                      |
| askConfirm / askText                                                                                          | `confirm-dialog.tsx`              | confirmar o pedir una línea                                                                            | nunca `window.confirm/prompt`                                                          |
| SessionUnverified                                                                                             | `session-unverified.tsx`          | «No he podido comprobar tu sesión» + Reintentar                                                        |                                                                                        |
| CommandPalette                                                                                                | `command-palette.tsx`             | ⌘K: catálogo completo filtrado por rol                                                                 |                                                                                        |
| Brace / Lockup / Isotipo                                                                                      | `brand.tsx`                       | llave ≥ 32 px, lockup ≥ 140 px, isotipo < 32 px                                                        | no redibujar; «Nokko», nunca en mayúsculas                                             |
| Estados: foco `:focus-visible` índigo; deshabilitado `paper-sunk` + `ink-faint` sin sombra; carga = Skeleton; |
| error = `errorText()`. Presión: `active:scale-[0.98]`.                                                        |

- [INCONSISTENTE] X9 · Tres controles segmentados para lo mismo: Tabs (pista gris, píldora blanca: «Para mí /
  Equipo»), dos Button índigo/outline («Tablero / Listado») y píldoras tinta («15 min / 30 min / 1 h»).
- [INCONSISTENTE] X10 · Marca: la llave de `Brace`/`Lockup` es teal (`series-3`) aunque el comentario dice «rojo», y
  el `Isotipo` es índigo (`text-lime`). La marca tiene dos colores de llave y ninguno es el acento.

## 8. Patrones

`P1 · Titular-conclusión: el h1 de Inicio, Métricas, Pipeline, Leads, Cuentas y Sugerencias es una conclusión de
  `src/lib/headlines.ts` («8 sugerencias esperan tu decisión, 1 urgente»); el eyebrow es el nombre de la sección;
  sin dato, el fallback es el nombre, nunca un número inventado · AGENTS.md · todas las pantallas principales`
`P2 · Estado de bloque: ScreenState (skeleton → error con Reintentar → sin permiso) · SDD-20261106 U-1 · todo bloque con datos`
`P3 · Vacío: Empty con título + qué hacer + una primaria («Todavía no hay deals abiertos» + «Nuevo deal» / «Importar
  desde tu CRM») en la pantalla principal; línea quieta en bloques secundarios · page.tsx · todo vacío`
`P4 · Error: errorText() = qué pasó + qué hacer, en español; nunca error.message crudo · src/lib/errors.ts · toda la UI`
`P5 · Reversible antes que confirmar: deshacer con plazo («Puedes deshacerlo hasta el 11 dic, 17:34»; mazo con
  ventana de deshacer); askConfirm sólo para borrar · AGENTS.md · decisiones y cambios de estrategia`
`P6 · Icono = icono + texto (NK-0168) · icon-rule.test.ts · todo icono`
`P7 · Navegación: lista diaria (Inicio, Sugerencias, Cuentas, Leads, Pipeline, Métricas) + grupos plegables (Estrategia,
  Más); lo avanzado es preferencia local y ⌘K encuentra todo · src/lib/nav.ts · app shell`
`P8 · Móvil: barra inferior de 5 (Inicio, Sugerencias, Leads, Pipeline, Agente) + cajón; barras pegajosas sobre la
  barra inferior con safe-area; campos a 16 px; destinos táctiles ≥ 44 px · AGENTS.md + styles.css · < md`
`P9 · Sugerencias (mazo de decisión): lista a la izquierda (punto de urgencia + título + origen + «ahora») y detalle a la
  derecha con «Por qué ahora» y acciones con atajo visible (↵ hecha, H más tarde, E descartar) · /inbox`
`P10 · Estado = punto de color + palabra; rojo/ámbar/verde sólo significan estado · page.tsx HealthDot · listas y cuentas`
`P11 · Dinero en la moneda de la empresa (useCurrency), cifras tabulares; cambiar moneda reetiqueta, no convierte · AGENTS.md`
`P12 · Cabecera: como máximo 1 primaria (al final) + 1 outline; el resto en «Más acciones» (DropdownMenu outline) · Page · todas (D8, Marcelo 2026-12-10)`
`P13 · Origen visible de la IA: «Del agente» en lo que propuso el agente; «Nada sale sin tu permiso» · Inicio · todo lo del agente`
`P14 · Formulario sobre un registro: mergeServerEdits conserva lo no guardado; nombres de entidad con EntityCombobox · AGENTS.md`
`P15 · Recorrido guiado (coachmark): Popover anclado con flecha (máx. 320 px; a 375 px ancho 100 % − 32 px, nunca modal
  centrado), velo suave + aro de 2 px sobre la acción; título + 1-2 líneas; «X de Y» gris abajo a la izquierda;
  Siguiente única primaria (Terminar en el último), Atrás fantasma (no en el paso 1), Saltar en texto; «No mostrar
  más» discreto; clic afuera no cierra; aviso final como toast «Puedes volver a verlo desde tu menú» · Mobbin
  2026-12-11 (Deel, Ditto, Calendly, Superhuman, Binance iOS, Pinterest iOS) · specs/recorrido-guiado`
`P16 · Propuesta de cambio con antes y después: en el detalle de P9, dentro de «Por qué ahora» y en este orden, «Qué pasó»
  (≤3 viñetas + «Basado en N datos»; «Temprano» delante si N < 10) · «Antes | Propuesto» por campo, con etiqueta humana
  (`fieldLabel`; «No existe» si se crea, «Sin valor» si está vacío; ≤3 campos a la vista + «y N campos más») · «Si aceptas:
  …» en una línea (sin cifra inventada; si no viene, no se muestra). Origen «Del agente · por la revisión con IA» (P13).
  Aplicar ↵ única primaria · Más tarde H outline · Rechazar E ghost; al rechazar, chips opcionales «No aplica» · «No es
  prioridad» · «Dato equivocado» en el aviso (0 clics si se ignoran). Aplicado = un solo aviso P5 con fecha límite y «Ver
  en Estrategia». En el bloque de Estrategia, línea quieta `text-meta` «Cambiado el <fecha> por la revisión con IA · ver
  antes/después», que abre el mismo componente rotulado «Antes | Después», con quién, cuándo y Deshacer sólo dentro del
  plazo («Ya no se puede deshacer: edítalo en este bloque»). Sustituir (valor escrito por una persona) = +1 clic sin
  atajos: Sustituir primaria + Dejar el actual outline, que rechaza. Composición según la dirección que elija Marcelo en
  `docs/design/direcciones-bucle-visible.html` [PROVISORIO: recomendada A = cifras en `metric`, texto en `text-body`,
  filete `rule-major` índigo sólo sobre «Propuesto» y tinta 2 px sobre «Después»; antes/después desplegado en el bloque].
  Nunca: diff de texto crudo ni clave técnica, dos primarias, tarjeta dentro de tarjeta (X14), tachado en «Antes», modal
  «no se puede deshacer» · Mobbin 2026-12-11 (Evernote IA, Snowflake CoCo, Spellbook, Canva) · specs/bucle-visible`

- [INCONSISTENTE] X11 · P1 roto en el fallback: el eyebrow repite el título («Cuentas / Cuentas», «Pipeline /
  Pipeline», «Leads / Leads»; Inicio «Hola, Fede · GTM Owner / RevOps» sobre «Hola, Fede»), y con FlowStrip
  suman cuatro líneas de cabecera antes del contenido.
- [INCONSISTENTE] X12 · P3: Cuentas muestra la línea quieta como vacío principal; Pipeline no muestra vacío (cinco
  columnas en «0 €»); Inicio usa la caja punteada. Tres vacíos distintos en pantallas principales.
- [INCONSISTENTE] X13 · P12: Cuentas tiene 5 acciones de cabecera (Reparto, Buscar empresas por ICP, Completar
  cuentas, Importar CSV, Nueva cuenta) y Pipeline 4; en Inicio una tarjeta lleva dos primarias índigo
  («Empezar», «Completar con IA») en dos tamaños de botón distintos.
- [INCONSISTENTE] X14 · Tarjeta dentro de tarjeta: «Conversión de los leads» (Leads) mete seis KPI en un Panel.
- [INCONSISTENTE] X15 · Avisos dice «17» en escritorio y «9+» en celular para el mismo conteo.

## 9. Imagen y motion

- Imagen: el producto no usa imagen ni ilustración; la marca es la llave. Es una herramienta: se mantiene así
  (ver OPORTUNIDADES de la revisión si se quiere sumar en onboarding).
- Motion con significado: SwipeDeck (la carta que se va = decisión tomada, con deshacer), `active:scale` al
  presionar, transiciones de Radix (diálogo, sheet, acordeón). Sin motion decorativo.
- `prefers-reduced-motion`: lo respeta SwipeDeck (`useReducedMotion`) y no está auditado en el resto.

## 10. Voz en la interfaz

- Español neutro con «tú»; roles y siglas en inglés (AE, SDR, ICP, MQL, win rate, payback, forecast).
- Botón = verbo + objeto: «Marcar como hecha», «Importar desde tu CRM», «Reintentar», «Deshacer».
- Vacío = qué falta + qué hacer: «Crea tu primer deal o tráelo de tu CRM para ver aquí tu pipeline y lo que está
  en riesgo.» Error = qué pasó + qué hacer. Titular = conclusión, no nombre de pantalla.
- Sin dato se dice «sin dato»; nunca se estima una cifra.
- [INCONSISTENTE] X16 · Voces mezcladas en una misma tarjeta: «Completar con IA» (acción) junto a «Hazme las
  preguntas» (habla el usuario). «coste aprox.» y «gasta ia» (en minúscula) en Inicio: neutro es «costo» e «IA».
- [INCONSISTENTE] X17 · «Bandeja» en nav y barra inferior, «Sugerencias» como eyebrow de la misma pantalla y en
  AGENTS.md; además «bandeja» ya nombra la bandeja de respuestas de Gmail. Decidido (D4): se llama «Sugerencias».

## 11. Nunca

- Colores fuera de tokens (hoy: 3 hex, sólo en ThemeToggle y `__root`, justificados por el arranque de tema).
- Rojo, ámbar o verde para algo que no sea estado; color sin palabra.
- Más de una acción índigo por vista. Tarjeta dentro de tarjeta.
- Icono sin texto (salvo «›» del riel). Emojis en la UI.
- Un número inventado en un titular o en un KPI. `error.message` crudo.
- Que la página scrollee de costado en celular.

## 12. Registro de decisiones

- 2026-10-24 · «Ink + Lima»: papel cálido, tinta, Space Grotesk + DM Sans · primera identidad (Fede).
- 2026-11-26 · Ronda 1: el lima pasa a índigo; color sólo con significado; densidad tipo Attio · herramienta comercial.
- 2026-12-10 · Mandato «Nokko ya hizo la cuenta y te deja la decisión»; referentes Attio y The Economist; Linear
  fuera · Marcelo (D5).
- 2026-12-10 · `/inbox` se llama «Sugerencias» en nav, barra inferior y eyebrow; «bandeja» queda para Gmail · Marcelo (D4).
- 2026-10-31 · Kpi único con tamaños por pantalla · SDD ux-legibility-contrast.
- 2026-11-06 · ScreenState para carga, error y sin permiso · SDD ux-core-screens-pattern U-1.
- NK-0168 · Icono siempre con texto, un icono por concepto · legibilidad; test icon-rule.
- 2026-12-10 · DESIGN.md documenta lo existente como vara de la revisión visual; X1–X17 abiertos · Marcelo.
- 2026-12-11 · P15 se construye con el material de Popover + token `--scrim` (velo suave, tinta 32 % / negro 55 %) y aro `ring-2 ring-focus`; el aro viaja entre anclas · Varo, specs/recorrido-guiado.
- 2026-12-11 · P16 propuesta de cambio con antes y después; dirección A elegida por Marcelo (D16) · Varo, specs/bucle-visible.
- 2026-12-11 · [PROPUESTO] P17 Puesta en marcha de una conexión: la tarjeta muestra los pasos hasta el primer dato útil (filetes de P16: índigo 3 px el actual, tinta 2 px lo hecho) y después queda una línea quieta · P18 Escritura fuera de Nokko: se muestra lo que se escribe tal como queda, con destino, pie de origen y «Desde Nokko no se puede borrar»; una por vez, confirmada · Varo, specs/conector-hubspot; pasan a §8 si Marcelo elige la dirección A.
- 2026-12-11 · [PROPUESTO] UI más amigable: A = color de área `area-1…4` (nunca estado) en baldosas de icono, barra con títulos de sección, un radio por rol (tarjeta 12 · botón 10 · baldosa 8), mandato igual; B = cambio de mandato («te guía, un paso por vez»), radios 20/píldora, ilustración propia · Varo, specs/ui-amigable; se decide en `docs/design/direcciones-ui-amigable.html`.
