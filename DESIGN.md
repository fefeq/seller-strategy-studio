# DESIGN.md — Nokko

Revisado: 2026-12-13 · Dueño: Varo · Cambios: los aprueba Marcelo.
Desde el 2026-12-13 este archivo describe el sistema **objetivo** de la dirección B «Nokko te acompaña» (D3 de
`specs/ui-amigable`), que se construye por capas (D4). Gana el código (`src/styles.css`, `src/components/ui/`,
`src/components/page.tsx`) para lo que ya existe; lo que B cambia lleva **[B·capa N]** hasta que esa capa se mergea.
`[INCONSISTENTE]` = lo que el código o las capturas contradicen, con ID (X1…) para que la revisión lo mida.

## 1. Mandato (Marcelo, 2026-12-13, D3; reemplaza el del 2026-12-10)

- **Para quién y cuándo:** un founder o responsable comercial B2B que **no es experto en GTM**, entre dos llamadas;
  también el AE o SDR que entra diez veces al día. El primero manda: el segundo tiene la vista Tabla (P19).
- **Qué tiene que sentir:** que **le pregunta a Nokko y Nokko lo guía, un paso por vez**: siempre sabe qué hacer
  después, sin jerga y sin cargar datos. Nada sale sin su permiso (P13).
- **Contra qué está:** contra el software comercial que intimida: el formulario largo, la jerga, la tabla vacía para
  cargar y la pantalla con diez botones iguales. Que nunca parezca un CRM de planilla ni un panel de administración.
- **Desempate:** ante cada duda gana lo más amable para un no experto, aunque cueste densidad (D3).

## 2. Referentes (verificados el 2026-12-13)

- **Instrucciones de armado de IKEA** (fuera del software; https://www.ikea.com/us/en/customer-service/knowledge/
  articles/f050cged-d77f-477b-8d60-ge5d56b88d2e.html: «visuals … to better illustrate how to assemble»). Tomamos:
  un paso por pantalla, el dibujo antes que el texto y formas que se entienden sin idioma (P20, §9).
- **Mercury** (https://mercury.com): ilustraciones abstractas de formas geométricas suaves, una idea por pieza
  (círculos que se juntan = vista unificada). Tomamos: la abstracción. Nuestras piezas son formas, nunca objetos.
- **El patrón de Clay que trajo Fede** (https://www.clay.com, «What do you want to build?» + sugerencias debajo).
  Tomamos sólo el mecanismo: la pregunta en el centro de Inicio con tarjetas debajo. No tomamos su ilustración
  (figurativa, de juguete): la nuestra sale de la llave de Nokko.
- Salen de referente: Attio (la densidad ya no manda; queda en la vista Tabla) y The Economist (sobrevive en P1
  como origen de la línea-conclusión). Linear sigue fuera (2026-12-10).

## 3. Tipografía

| Rol                       | Familia                 | Uso                                       | Utilidad                                                   |
| ------------------------- | ----------------------- | ----------------------------------------- | ---------------------------------------------------------- |
| Pregunta de firma         | Space Grotesk 600       | `h1` de Inicio y de cada pregunta de P20  | `display` 32/38 → **44/48** desde md, −0,025em [B·capa 1]  |
| Título de página y cifras | Space Grotesk 600       | `h1` del resto y números                  | `page-title` 24/30 → 28/34, `metric` 28/34, `metric-s` 20/26 [B·capa 1] |
| Línea-conclusión, saludo  | DM Sans 400             | P1 debajo del `h1`, «Hola, Laura»         | `lede` 16/24 `ink-mid` [B·capa 1]                          |
| Todo lo demás             | DM Sans 400 / 500 / 600 | cuerpo, rótulos, `h2`/`h3`                | `text-body` 14/20, `section-title` 14/20 600, `head` 18/24 |
| Rótulo / dato secundario  | DM Sans 500 / 400       | título de grupo de la barra, fechas       | `eyebrow` 12/16 `ink-faint` · `text-meta` 12/16            |

- Escala de firma 44/14 = 3,1× (antes 2×): la pregunta domina Inicio y la Puesta en marcha. `display` sólo ahí.
- Cifras siempre tabulares (`tabular-nums`); nunca monoespaciada. Texto largo: `measure-body` (64ch).
- `lede` reemplaza a `lede-xl/l/m`, `figure`, `figure-s`, `smallcaps`, `kicker`, `note` y `evidence`, que se borran.
- [INCONSISTENTE] X1 · 27 `h2` en 22 archivos usan `font-display` o `text-2xl+`: compiten con el `h1`. `h2` = `head`.
- [INCONSISTENTE] X2 · Se cargan 6 pesos; el sistema usa 4 (SG 600 + DM 400/500/600). Fuera SG 500 y 700.
- [INCONSISTENTE] X3 · 12 tamaños sueltos `text-[Npx]` en 8 archivos.

## 4. Color

**Marca:** índigo `#3b45d6` / `#8e97ff` (oscuro) = la acción · tinta `#14161a` · papel cálido `#faf8f4` · coral
`#d9895f` = la chispa de la ilustración, nunca texto. Proporción: papel 60 / panel blanco y tinta 30 / índigo 10;
los pasteles son fondo de ilustración e icono, no cuentan como acento.

| Token (claro · oscuro)                                    | Significa                        | Cuándo                                                        |
| --------------------------------------------------------- | -------------------------------- | ------------------------------------------------------------- |
| `paper` `#faf8f4` · `#101216` [B·1]                       | fondo cálido                     | detrás de la barra y del panel de trabajo                     |
| `paper-raised` `#ffffff` · `#171a20`                      | panel y tarjeta                  | área de trabajo (md+), tarjetas, popovers, campos             |
| `paper-sunk` `#f1eee8` · `#0b0c0f` [B·1]                  | hundido                          | pista de barra de progreso, chips, `area-4-soft`              |
| `paper-edge` `#f5f3ee` · `#1d2027` [B·1]                  | fila suave                       | ítems de «Hoy», cabecera de Tabla, píldora de salud           |
| `hairline` `#e7e3db` · `#272b33` / `hairline-firm` `#d3cec3` · `#3b404b` [B·1] | filete / borde de campo | borde de tarjeta y de campo                         |
| `ink` · `ink-mid` · `ink-faint` (sin cambio)              | texto                            | `ink-faint` sólo `eyebrow` y `text-meta`                      |
| `accent-brand` · `-soft` · `accent-text` (sin cambio)     | la acción                        | primaria, enlace, filtro activo, foco, barra de progreso      |
| `area-1` `#3b45d6`·`#8e97ff` / `-soft` `#eceaff`·`#1f2449` | **Tu día** y el agente          | círculo de icono, fondo de ilustración, avatar                |
| `area-2` `#0e7490`·`#22d3ee` / `-soft` `#e2f0f7`·`#0e2a33` | **Vender**                      | ídem (Cuentas, Leads, Pipeline, Personas, Respuestas…)        |
| `area-3` `#8a3a8f`·`#e3a6e6` / `-soft` `#f3e6f3`·`#36203a` | **Tu estrategia**               | ídem                                                          |
| `area-4` `#475569`·`#a3b1c6` / `-soft` = `paper-sunk`·`paper-edge` | **Ajustes**             | ídem; los ajustes no se ilustran                              |
| `guide-soft` `#fbe9dc` · `#2a221d` [D19]                  | la guía                          | fondo de ilustración de Puesta en marcha y su tarjeta         |
| `coral` `#d9895f` (ambos) [B·1]                           | chispa                           | **una** forma chica por ilustración; nada más                 |
| `state-ok/watch/alarm`, `paper-alarm`, `series-*`, `focus` (sin cambio) | estado, gráfico, foco | como antes (P10)                                    |

**Barra de pasos en oscuro:** el segmento pendiente de P20 es `hairline-firm`, no `paper-sunk` (que se pierde sobre
el papel oscuro) [B·capa 5, V3].

**Contraste AA verificado** (fórmula WCAG, 2026-12-13; claro · oscuro):
- `ink-faint` 5,13 papel · 5,45 blanco · 4,70 `paper-sunk` · 4,61/4,68/4,52/4,61 sobre `area-1/2/3-soft` y
  `guide-soft`; oscuro 4,71/4,74/4,65/4,93. `ink-mid` ≥ 6,7 en todos. `ink` ≥ 12,9. `guide-soft` oscuro (D19 de specs/ui-amigable:
  mismo matiz, menos saturado, sin marrón turbio): `ink-faint` 4,93 · `ink-mid` 7,16 · `ink` 13,68.
- Índigo: 6,58 sobre papel, 5,87 sobre `-soft`, blanco sobre índigo 6,98; oscuro 7,16 y 5,70.
- `area-N` sobre su `-soft`: 5,91 · 4,60 · 5,65 · 6,54 (claro); 5,70 · 8,31 · 7,63 · 7,50 (oscuro). Icono blanco
  sobre `area-2` lleno 5,36 (ítem activo de la barra).
- Estado sobre papel: ok 5,09 · watch 5,87 · alarm 5,44; alarm sobre `paper-alarm` 5,05; ok sobre `paper-edge` 4,87.
- **Coral 2,57 sobre papel: no pasa ni para gráfico con significado.** Por eso es decorativo y sin significado.
- `area-*` nunca es estado: ninguno es rojo, ámbar ni verde, y siempre va con el nombre al lado (P6, P10).
- Tema oscuro: mismos tokens con los valores de la derecha; ver DECISIONES del 2026-12-13 en §12.
- [INCONSISTENTE] X4 · Alias `lime`, `blue`, `red`, `signal` = índigo (171 usos en 77 archivos). «red» engaña.
- [INCONSISTENTE] X5 · Tinta llena como segunda primaria («Agente ⌘J», chip «30 min», Switch) → lo cierra B: el
  agente pasa a la barra (hecho en capa 2), el Switch encendido es índigo (capa 1) y el chip «30 min» activo es
  píldora `accent-brand-soft` + borde índigo (capa 3).

## 5. Espacio y grilla

- Unidad 4 px. Ritmo entre secciones: **48 px desde md, 32 px en celular** (cierra X6) [B·1].
- Escritorio (md+): barra de 256 px sobre `paper`, **sin borde**; el área de trabajo es un panel `paper-raised`
  radio 20 con `shadow-soft`, a 8 px del borde de la ventana. Adentro: `px-10 pt-8 pb-16` [B·capa 2].
- **Desvanecido de scroll:** toda lista que scrollea dentro de un contenedor fijo lleva un desvanecido de 24 px hacia
  `paper` (máscara) en el borde inferior, sólo mientras hay contenido abajo (barra, riel y cajón; D12 · V2) [B·capa 2].
- Anchos de lectura: Inicio 900 px (`pt-14`), pregunta de P20 640 px, listas `max-w-7xl`.
- Celular (< md): sin panel (el papel es el fondo); barra superior, cajón y barra inferior de 5 como hoy (P8).
- Grillas `minmax(0,1fr)` con hijos `min-width:0`: la página nunca scrollea de costado.
- [INCONSISTENTE] X6 · Inicio separa ~48 px, Estrategia ~64 px con filete → se unifica con el ritmo de arriba.

## 6. Forma, profundidad e iconos

- **Tres radios, uno por rol** [B·1]: **20** (`rounded-2xl`) tarjeta, panel, diálogo, popover, contenedor de
  ilustración · **16** (`rounded-xl`) campo, textarea, menú desplegable, ítem de «Hoy» · **píldora**
  (`rounded-full`) botón, ítem de la barra, filtro, chip, Badge, barra de progreso. Única excepción: casilla y `kbd` 4.
- **Profundidad: una sola receta, la sombra suave de dos capas** [B·1]:
  `--shadow-soft: 0 1px 2px rgb(20 22 26 / .05), 0 8px 24px rgb(20 22 26 / .06)` (oscuro: `0 1px 2px rgb(0 0 0 / .5),
  0 8px 24px rgb(0 0 0 / .4)`). Tarjeta = `rounded-2xl border border-hairline bg-card shadow-soft`, siempre las
  cuatro juntas. El borde se queda porque en oscuro la sombra no se ve. Sin `shadow-xs` ni `shadow-md` sueltas.
- Lo que se levanta es lo que se toca: tarjeta, campo, ítem activo de la barra y panel. Ítems de «Hoy» y filas de
  Tabla no llevan sombra (`paper-edge` plano).
- Desaparece la regla global `.rounded-lg.border.bg-card { radius-lg }` de `styles.css` (origen de X7).
- [INCONSISTENTE] X7 · Tres radios de tarjeta en una pantalla (12 forzado, 20–24 en Inicio, 8 en KPI) → lo cierra B.
- Iconos (NK-0168): lucide vía `IconText`, trazo 1,75, 16 en botones, 20 en nav, siempre con texto. En la barra y
  en «Hoy» el icono va dentro de un **círculo de área** (28 px barra, 36 px «Hoy»; `area-N-soft` + icono `area-N`).
  **Dentro del círculo de 28 el icono es de 16; dentro del de 36, de 20** (`IconText circle="sm" | "lg"`,
  `ICON_CIRCLE`; test `icon-rule`) [B·capa 2, D11]. Un icono por destino, ninguno de acción (tabla en
  `specs/ui-amigable/diseno.md`, «Iconos de la barra»).
- [INCONSISTENTE] X8 · «+ Nuevo …» con «+» de texto en 7 casos, no `IconText` con `Plus`.

## 7. Componentes

| Componente | Ruta | Cuándo sí | Cuándo no / variantes |
| --- | --- | --- | --- |
| Button | `ui/button.tsx` | píldora [B·1]; `default` índigo = la acción principal (una por vista) · `outline` blanco con `shadow-soft` · `ghost` · `link` | `destructive` sólo con confirmación. Alto 44 en celular, 40 desde md, `sm` 36 |
| Badge | `ui/badge.tsx` | conteos, etiquetas | default índigo suave · secondary · destructive · outline |
| Card / Panel | `ui/card.tsx`, `page.tsx` `Panel` | receta de §6; padding 20 | nunca tarjeta dentro de tarjeta |
| Page | `page.tsx` | `h1` + `lede` (P1) + acciones a la derecha (P12); eyebrow sólo si no repite el `h1` | |
| Alert | `ui/alert.tsx` | aviso dentro de la pantalla (pausa, cupo, tarea larga): radio 16, `paper-edge`, punto + palabra de estado (P10) + qué hacer [B·capa 2] | nunca para errores de bloque (eso es ScreenState) |
| Kpi | `page.tsx` | cifra: `hero`, `normal`, `compact`, `inline`; radio 20 [B·1] | `tone` alarm/signal sólo con significado |
| HealthDot | `page.tsx` | punto + «Sano / Atención / En riesgo»; en tarjeta, dentro de píldora `paper-edge` | nunca color sin palabra |
| Empty | `page.tsx` | vacío principal: ilustración (§9) + título + qué hacer + una primaria [B·capa 4] | línea quieta en secundarios y por filtro |
| ScreenState | `page.tsx` | carga (Skeleton con los radios de §6), error, sin permiso | sin ilustración |
| Tabs | `ui/tabs.tsx` | secciones de una pantalla | nunca para filtrar ni para cambiar vista (X9) |
| Píldoras de filtro / vista | `ui/toggle-group.tsx` | filtro exclusivo con conteo y Tarjetas/Tabla (P19); activo = `accent-brand-soft` + borde índigo [B·capa 4] | |
| Illustration | `illustrations/` (nuevo) [B·1] | las 6 piezas de §9, con `format` | nunca junto a datos |
| AskNokko | `home/ask-nokko.tsx` (nuevo) [B·capa 3] | campo de Inicio: radio 16, `shadow-soft`, Enviar primaria | sólo en Inicio |
| QuestionStep / AnswerSummary | `onboarding/` (nuevos) [B·capa 5] | P20 | |
| FlowStrip, SwipeDeck, IconText, EntityCombobox, askConfirm/askText, SessionUnverified, CommandPalette | como hoy | | |
| Brace / Lockup / Isotipo | `brand.tsx` | llave ≥ 32 px, lockup ≥ 140 px, isotipo < 32 px | no redibujar; «Nokko», nunca en mayúsculas; el riel usa la llave (`Brace`, sin placa) |

Estados: foco `:focus-visible` índigo 2 px + 2 px; deshabilitado `paper-sunk` + `ink-faint` sin sombra (sobre `paper-edge`, como en el aviso P22, el deshabilitado en
oscuro lleva además borde `hairline-firm`; en oscuro
`paper-edge` + `ink-faint`, 5,15:1; `paper-sunk` en oscuro es más hundido que la página y el botón desaparecía,
D15 V9 de specs/ui-amigable); carga =
Skeleton; error = `errorText()`. Presión: `active:scale-[0.98]`.
- X9 · cerrado (D19): quedan dos controles, Tabs (secciones) y píldoras (filtro y vista); «Para mí | Equipo» de
  Sugerencias son píldoras con `aria-pressed`.
- X10 · cerrado (D19): la llave del lockup y el `Isotipo` usan el mismo índigo (`accent-brand`). El riel dibuja la
  llave sin placa, como el lockup de la barra (decisión de Marcelo, 2026-12-14); la placa queda para icono de app.

## 8. Patrones

`P1 · Titular-conclusión [revisado B]: la conclusión de `src/lib/headlines.ts` va en `lede` justo debajo del h1; el h1
  nombra el lugar en lenguaje llano («Tus cuentas», «Tu pipeline»). En Inicio el h1 es la pregunta «¿Qué movemos hoy?»
  y la conclusión abre «Mientras tanto». Sin dato no hay `lede`; nunca un número inventado. Sin eyebrow que repita el
  h1 (cierra X11) · The Economist + D3 · todas las pantallas principales`
`P2 · Estado de bloque: ScreenState (skeleton → error con Reintentar → sin permiso) · SDD-20261106 U-1 · todo bloque con datos`
`P3 · Vacío [revisado B]: en las 6 pantallas de §9, Empty = ilustración (formato vacío) + título `head` («Estás al
  día») + una línea de qué hacer + una primaria (o el campo de Nokko en Inicio); en bloques secundarios, por filtro
  o por búsqueda, línea quieta `text-meta` sin ilustración. Nunca vacío en error ni sin permiso · Maga 2026-12-13 ·
  cierra X12`
`P4 · Error: errorText() = qué pasó + qué hacer, en español; nunca error.message crudo · src/lib/errors.ts · toda la UI`
`P5 · Reversible antes que confirmar: deshacer con plazo; askConfirm sólo para borrar · AGENTS.md · decisiones`
`P6 · Icono = icono + texto (NK-0168) · icon-rule.test.ts · todo icono`
`P7 · Navegación [B, construido en capa 2]: barra de 256 px sobre `paper`, sin borde (`components/shell/sidebar.tsx`;
  `ui/sidebar.tsx` no se usa). Arriba «Pregúntale a Nokko ⌘J» (píldora blanca con `shadow-soft`, círculo `area-1`;
  abre el panel del agente y lleva `data-tour="agent"`); la cabecera ya no tiene «Agente ⌘J». Cuatro grupos con
  título `eyebrow` 600, cada uno pone el color del círculo de sus ítems: **Tu día** (fijo, `area-1`: Inicio ·
  Sugerencias · Aprobaciones) · **Vender** (fijo, `area-2`: Cuentas · Leads · Pipeline · Personas · Respuestas ·
  Descubiertos) · **Tu estrategia** (plegable, abierto, `area-3`: Estrategia GTM · Plays · Métricas · Productos ·
  Conocimiento · ABM y partners · Asesor GTM `leadersOnly` · Ciclo GTM, Debates, Theory U `advancedOnly`) ·
  **Ajustes** (plegable, cerrado, `area-4`: Empresa · Equipo · Conexiones · Conectar asistentes · Memoria); sin «Más».
  El clic manda: un grupo se pliega aunque estés en una de sus pantallas (y `aria-expanded` lo dice); al llegar a una
  pantalla de un grupo plegado se abre; lo plegado se recuerda en `nokko-nav-groups-v2`. Un solo eje de contenido a
  20 px (selector de empresa, título de grupo y círculo). Selector de empresa = píldora de 40 px sin relleno, nombre
  600 + `ChevronsUpDown` 16 a la derecha, sin rol (el rol vive en el menú del pie); la empresa actual con `Check`.
  Ítem = píldora de 40 px (44 en celular) con círculo de área de 28 e icono de 16; activo = píldora blanca +
  `border-hairline` (se ve también en oscuro) + `shadow-soft` + 600 + círculo lleno (`area-N` con icono
  `ink-reverse`) + `aria-current="page"`, nunca sólo el fondo. Conteo de Sugerencias: Badge índigo suave, DM Sans 500
  tabular, tope «99+». Riel (⌘B) = los mismos círculos con tooltip y nombre accesible, **todos los ítems visibles
  aunque su grupo esté plegado** (el riel no tiene títulos que desplegar); su conteo es una píldora índigo llena arriba
  a la derecha del círculo con aro de 2 px `paper`. El área que scrollea lleva el desvanecido de §5. Al pie, mientras falte, la tarjeta de Puesta en
  marcha (`guide-soft`, pieza 6 en banda de 64 px, `Milestone` en `ink`, «Te faltan N pasos» · «Paso N de 7 ·
  Seguir» → `/onboarding`, D8), con la misma condición que la tarjeta de Inicio (`showRoadmapCard`; nunca «Paso 7 de
  7»), que se desplaza con la lista. Mientras carga, esqueleto con la geometría real (filas de 40 + 2 px); si falla, «No pudimos cargar el menú.» + Reintentar (P2). Cajón móvil con los
  mismos grupos; barra inferior sin cambios (P8). Puesta en marcha y Configuración sólo en ⌘K (`paletteOnly`) ·
  Maga 2026-12-13 + Varo 2026-12-14 · src/lib/nav.ts`
`P8 · Móvil: barra inferior de 5 + cajón; barras pegajosas con safe-area; campos a 16 px; táctil ≥ 44 px · < md`
`P9 · Sugerencias [revisado B]: lista a la izquierda y detalle en panel radio 20 a la derecha; el ítem elegido es
  píldora blanca con `shadow-soft` (como P7); punto de urgencia + título + origen + «ahora»; «Por qué ahora» en
  `paper-edge` radio 16; atajos visibles ↵ H E intactos. Sin ilustración salvo el vacío «al día» · /inbox`
`P10 · Estado = punto de color + palabra; rojo/ámbar/verde sólo estado; color de área nunca estado · HealthDot`
`P11 · Dinero en la moneda de la empresa (useCurrency), cifras tabulares; cambiar moneda reetiqueta, no convierte`
`P12 · Cabecera [revisado B]: como máximo 1 primaria píldora (al final) + 1 outline; el resto en «Más acciones»
  (ghost píldora, DropdownMenu radio 16). El agente sale de la cabecera (vive en la barra, P7). < md: una primaria +
  «Más acciones» en un renglón (primaria a la izquierda, el menú a la derecha); la outline entra al menú · D8 + Maga
  2026-12-13 + D17 2026-12-14`
`P13 · Origen visible de la IA: «Del agente»; «Nada sale sin tu permiso» debajo del campo de Nokko · todo lo del agente`
`P14 · Formulario sobre un registro: mergeServerEdits conserva lo no guardado; nombres con EntityCombobox · AGENTS.md`
`P15 · Recorrido guiado (coachmark): Popover anclado con flecha (máx. 320 px; a 375 px ancho 100 % − 32 px), velo
  `--scrim` + aro 2 px; título + 1-2 líneas; «X de Y»; Siguiente única primaria, Atrás fantasma, Saltar en texto;
  clic afuera no cierra; cierre con toast «Puedes volver a verlo desde tu menú» · Mobbin 2026-12-11 · specs/recorrido-guiado`
`P16 · Propuesta de cambio con antes y después (sin cambios; ver specs/bucle-visible): «Qué pasó» ≤3 viñetas + «Basado
  en N datos» · «Antes | Propuesto» por campo con `fieldLabel` · «Si aceptas: …» · Aplicar ↵ primaria · Más tarde H ·
  Rechazar E con chips opcionales; aplicado = aviso P5 y línea quieta en Estrategia con Deshacer dentro del plazo.
  Nunca diff crudo, dos primarias ni tarjeta dentro de tarjeta · Mobbin 2026-12-11 · dirección A (D16)`
`P19 · Tarjetas o Tabla, recordado: control de dos píldoras «Tarjetas | Tabla» a la derecha de los filtros
  (radiogroup); por defecto Tarjetas; la elección se guarda en el dispositivo por pantalla (`nokko-view-<pantalla>`,
  como Modo avanzado) y vuelve igual en cada visita; filtros y orden se conservan al cambiar. En < md siempre
  tarjetas y el control no aparece. Selección y acciones en lote sólo en Tabla. Tabla = filas de 52 px en un panel
  radio 20, cabecera `paper-edge`. Tarjetas: grilla 3 / 2 / 1 (≥1280 / md / celular) · Maga 2026-12-13 (D3) · Cuentas`
`P20 · De a una pregunta: barra de N segmentos píldora de 6 px (índigo hecho y actual, `paper-sunk` el resto;
  `hairline-firm` en oscuro) +
  «Lo básico · pregunta 2 de 3» `text-meta`; ilustración de cabecera (§9); la pregunta en `display`; `lede` «Con una
  frase basta»; un campo radio 16. Opción cerrada = tarjetas radio 20 que avanzan solas tras un ✓ de 150 ms. Lo ya
  respondido queda debajo como línea ✓ + respuesta + «Cambiar» (vuelve a esa pregunta). Continuar primaria a la
  derecha, Atrás ghost a la izquierda (no en la primera); «Se guarda solo. Puedes seguir después» fija + «Seguir
  después» en texto. **Resumen «¿Está bien así?»**: una pantalla con todas las respuestas en filas (rótulo
  `section-title` + respuesta `text-body` + «Cambiar» por fila), «Sí, seguir» única primaria; nunca edición en el
  resumen. **Las formas alternativas viven al pie, nunca arriba de la pregunta** («Prefiero otra forma» junto a
  «Seguir después»); de la barra a la línea meta, 12 px [B·capa 5, V1] · IKEA + Maga 2026-12-13 · Puesta en marcha
  paso 1; todo cuestionario de ≤ 5 preguntas para no expertos`

`P21 · Tarea larga: lo que tarda más que un clic y no se puede dejar a medias (importar un CSV, leer fuentes) muestra
  barra `ui/progress` + «X de N» en `text-meta`, y mientras corre un aviso fijo «No cierres esta pestaña» con
  `beforeunload` activo. Si se corta o falla, dice cuánto entró y qué hacer («Entraron X de N. Vuelve a subir el mismo
  archivo: no duplica»); nunca un error crudo ni un cero que no es (P4). Los límites se dicen antes de empezar
  («Sin tope de filas; se envía en tandas de 200») · F-016 (#250), D9 · Leads → Entrada y toda tarea larga`
`P22 · Cupo y pausa: cuando un tope (diario, de gasto o de envío) pausa algo, se avisa donde la persona lo va a ver
  (aviso o línea en la pantalla de la conexión, no sólo en una lista lejana), con el uso de hoy («120 de 200 hoy»),
  cuándo se reanuda y quién puede cambiar el tope (sólo el Owner, por rol). Estado = punto + palabra («En pausa» en
  `state-watch`, P10); lo que no usa el cupo sigue andando (como las tarjetas de Inicio con la IA en pausa). Sin dato, «sin dato»;
  nunca una cifra estimada. **Excepción explícita:** los topes de gasto se muestran siempre en EUR
  (`org_budgets.monthly_limit`), nunca se convierten a la moneda de la empresa (P11 no aplica) · F-021 (abierto), D9 ·
  Conexiones de entrada, topes de IA`
`P23 · Decisión en grupo por señal [PROPUESTO, lo aprueba Marcelo]: el grupo lo arma la señal (el `detector`), no la
  selección libre. Vive dentro del detalle, debajo de los botones de la decisión individual, separado por filete
  `hairline` y sin fondo: «Esta señal se repite en N sugerencias» con N en `metric-s` tabular (cifra real, nunca
  estimada) · «Ver cuáles» (casillas todas marcadas, se desmarca; hoja inferior en < md) · «Aprobar las N» outline y
  «Descartar las N» ghost, `sm`, sin atajo de teclado; la primaria índigo sigue siendo la individual. Lo excluido se
  dice siempre en `text-meta` («K quedan fuera: …»). Un solo aviso P5 para el grupo, Z lo deshace entero; resultado
  parcial en aviso neutro «M de N» y lo que falló vuelve a la lista (P4). Nunca seis avisos ni confirmación previa ·
  Maga + Varo 2026-12-14 · specs/sugerencias-contexto (CA3) · Sugerencias (P9)`
`P24 · Marcar resultado [PROPUESTO, lo aprueba Marcelo]: radiogroup de píldoras (`OutcomeChips`, 44 px; `sm` 36 sólo
  en tabla md+); encendido = `accent-brand-soft` + borde índigo + `Check` (como filtro activo), nunca tinta llena ni
  color de estado; 1 clic guarda + toast P5 «Guardado: X · Deshacer»; quien marcó antes va en `text-meta` antes de
  tocar; sin permiso, texto quieto (nunca chips apagados) · Varo 2026-12-14 · specs/sugerencia-resultado`

- [INCONSISTENTE] X11 · El eyebrow repite el título («Cuentas / Cuentas») → lo cierra P1 revisado [B·capa 4].
- [INCONSISTENTE] X12 · Tres vacíos distintos en pantallas principales → lo cierra P3 revisado [B·capa 4].
- [INCONSISTENTE] X13 · Cuentas con 5 acciones de cabecera, Inicio con dos primarias → lo cierran P12 e Inicio [B·3-4].
- [INCONSISTENTE] X14 · Tarjeta dentro de tarjeta: «Conversión de los leads» mete seis KPI en un Panel.
- [INCONSISTENTE] X15 · Avisos dice «17» en escritorio y «9+» en celular para el mismo conteo.

## 9. Ilustración y motion

**Presupuesto:** 6 piezas SVG hechas a mano (D5, sin Nano Banana), en `src/components/illustrations/`, versionadas.
La lista y la forma de cada una están en `specs/ui-amigable/diseno.md`. Una pieza nueva pasa por esta gramática y
la aprueba Marcelo.

**Gramática de las formas** (cómo se construye una pieza):
- **Vocabulario cerrado:** círculo · rectángulo redondeado (rx = un tercio del lado menor) · semicírculo apoyado en
  la base · triángulo apoyado en la base · la **curva de la llave** (el `path` del `Isotipo` de `brand.tsx`, único
  trazo permitido, `stroke-width` = 1/16 de su alto, puntas redondas). Nada más.
- **Composición:** 3 o 4 formas + como máximo 1 forma `coral` chica (≤ 12 % del alto). Una forma blanca grande
  hace de base; el color fuerte va en la forma más chica que la blanca. Al menos una forma apoyada en el borde
  inferior (tiene suelo). Sin superposición de más de dos formas.
- **Paleta:** fondo = el contenedor (`area-N-soft` del destino o `guide-soft`), nunca dentro del SVG. Rellenos
  sólo con `var(--illustration-base)` (blanco en claro, `hairline-firm` en oscuro, D10), `var(--area-1|2|3)`, `var(--coral)`: **sin hex**, así el tema oscuro funciona
  solo. Sin degradés, sombras, opacidades, texto, números ni letras.
- **Nunca:** personas, manos, caras, objetos reconocibles (lupa, cohete, gráfico de barras, sobre), marcas o dibujos
  ajenos, ni el estilo figurativo de Clay. Una idea por pieza, dicha con formas.
- **Formatos** (un componente, prop `format`): `vacio` 240×160 (contenedor radio 20, centrado sobre el texto) ·
  `banda` 640×120 con lo esencial dentro del tercio central (x 220–420), que se recorta con `xMidYMid slice` a
  tarjeta de Inicio 88 px de alto, cabecera de P20 120 px (96 en celular) y tarjeta de la barra 64 px.
  `cuadro` 88×88 (D10): la tarjeta de Inicio en celular, pieza a la izquierda del texto [B·1].
- **Tarjetas de Inicio (D15 V1, V4):** la `banda` cierra con filete `border-b border-hairline` desde md. Desde lg,
  tantas columnas como tarjetas (1–4); con una sola tarjeta, desde md va horizontal a todo el ancho con el `cuadro`
  88×88 a la izquierda (sin banda). El texto arranca arriba (`md:justify-start`).
- **`al-dia` (D15 V2):** dos cartas iguales en diagonal; la de atrás `area-1`, la de adelante base blanca apoyada en
  el suelo con un círculo `area-1`; coral igual. (Tres blancas se leían como un bloque gris en oscuro.)
- **Dónde sí:** tarjetas de Inicio, cabecera de cada paso de la Puesta en marcha, tarjeta de Puesta en marcha de la
  barra y los vacíos principales de P3. **Dónde no:** junto a datos, tablas, listas con ítems, error, sin permiso,
  vacío por filtro, diálogos, toasts, correos, barra inferior.
- **Accesibilidad:** `aria-hidden="true"` y `focusable="false"`; el significado lo dice el texto de al lado.

**Motion** (150–250 ms, con `prefers-reduced-motion` → sin desplazamiento, sólo cambio instantáneo):
- P20: la pregunta siguiente entra desde la derecha 200 ms; Atrás, desde la izquierda. La opción elegida muestra ✓
  150 ms antes de avanzar.
- SwipeDeck como hoy; `active:scale` al presionar; transiciones de Radix. Las ilustraciones no se animan.

## 10. Voz en la interfaz

- Español neutro con «tú»; roles y siglas en inglés (AE, SDR, ICP, MQL, win rate, forecast).
- Nokko habla en primera persona del plural cuando acompaña («¿Qué movemos hoy?») y el botón es verbo + objeto
  («Nueva cuenta», «Sí, seguir», «Leer mi web»). Títulos de lugar en llano: «Tu día», «Vender», «Tus cuentas».
- Vacío = qué pasa + qué hacer: «Estás al día. Pregúntale a Nokko qué preparar». Error = qué pasó + qué hacer.
- Sin dato se dice «sin dato»; nunca se estima una cifra.
- [INCONSISTENTE] X16 · «Completar con IA» junto a «Hazme las preguntas»; «coste aprox.», «gasta ia». Neutro: «costo», «IA».
- [INCONSISTENTE] X17 · «Bandeja» vs «Sugerencias» → decidido (D4 del 2026-12-10): «Sugerencias».

## 11. Nunca

- Colores fuera de tokens (hoy: 3 hex, sólo en ThemeToggle y `__root`); hex dentro de una ilustración.
- Rojo, ámbar o verde para algo que no sea estado; color de área o coral como estado; color sin palabra.
- Coral en texto, icono, borde o chip. Pastel como fondo de un bloque con datos.
- Más de una acción índigo por vista. Tarjeta dentro de tarjeta. Un radio o una sombra fuera de §6.
- Ilustración junto a datos o fuera de la gramática de §9. Icono sin texto. Emojis en la UI.
- Un número inventado en un titular o en un KPI. `error.message` crudo.
- Que la página scrollee de costado en celular, o que una tarjeta de Inicio quede escondida en un carrusel.

## 12. Registro de decisiones

- 2026-10-24 · «Ink + Lima»: papel cálido, tinta, Space Grotesk + DM Sans · primera identidad (Fede).
- 2026-11-26 · Ronda 1: el lima pasa a índigo; color sólo con significado; densidad tipo Attio · herramienta comercial.
- 2026-12-10 · Mandato «Nokko ya hizo la cuenta y te deja la decisión»; referentes Attio y The Economist; Linear
  fuera · Marcelo (D5). **Reemplazado el 2026-12-13.**
- 2026-12-10 · `/inbox` se llama «Sugerencias» en nav, barra inferior y eyebrow; «bandeja» queda para Gmail · Marcelo (D4).
- 2026-10-31 · Kpi único con tamaños por pantalla · SDD ux-legibility-contrast.
- 2026-11-06 · ScreenState para carga, error y sin permiso · SDD ux-core-screens-pattern U-1.
- NK-0168 · Icono siempre con texto, un icono por concepto · legibilidad; test icon-rule.
- 2026-12-10 · DESIGN.md documenta lo existente como vara de la revisión visual; X1–X17 abiertos · Marcelo.
- 2026-12-11 · P15 con material de Popover + `--scrim` y aro `ring-2 ring-focus` · Varo, specs/recorrido-guiado.
- 2026-12-11 · P16 propuesta de cambio con antes y después; dirección A (D16) · Varo, specs/bucle-visible.
- 2026-12-11 · [PROPUESTO] P17 Puesta en marcha de una conexión · P18 Escritura fuera de Nokko · Varo,
  specs/conector-hubspot; pasan a §8 si Marcelo elige la dirección A de esa spec.
- **2026-12-13 · Dirección B «Nokko te acompaña»** · Marcelo (D3 de specs/ui-amigable): mandato nuevo (§1, contra el
  software comercial que intimida; desempate = lo más amable); referentes IKEA, Mercury y el patrón de Clay (§2);
  `display` 44/48 y `lede` (§3); papel cálido, `area-1…4` por grupo de la barra, `guide-soft` y `coral` decorativo,
  contraste verificado en claro y oscuro (§4); radios 20 / 16 / píldora y `shadow-soft` como única profundidad
  (§6); gramática de ilustración SVG a mano (§9, D5). Revisados P1, P3, P7, P9, P12; nuevos P19 y P20. Se construye
  por capas (D4); cierra X5, X6, X7, X9, X11, X12 y X13 al mergear cada capa.
- 2026-12-13 · El color de área es del **grupo** de la barra (no de cada pantalla ni rotativo): el mismo tono marca
  el mismo lugar en la barra, en las tarjetas de Inicio, en «Hoy» y en los avatares · Varo, por P10 y §2.
- 2026-12-13 · El tema oscuro se mantiene con los valores de §4 [PROVISORIO hasta que Marcelo confirme] · Varo.
- 2026-12-14 · Capa 2 (barra): P7 reescrito con los grupos construidos; §6 suma la regla icono 16 en círculo 28 / 20 en
  círculo 36 (D11); nuevos P21 «Tarea larga» y P22 «Cupo y pausa» (D9, desde F-016 y F-021) · specs/ui-amigable.
- 2026-12-14 · Retoques D19 de specs/ui-amigable: `guide-soft` oscuro `#2a221d`; marca en un solo índigo (X10);
  píldoras en Sugerencias (X9); en < md la tira «Leads → Cuentas → Pipeline → Métricas» va debajo del contenido.
- 2026-12-14 · Capa 3, arreglos (D15 de specs/ui-amigable, Varo): columnas de las tarjetas de Inicio = número de
  tarjetas desde lg, una sola horizontal desde md; filete bajo la banda; `al-dia` de dos cartas (atrás `area-1`);
  deshabilitado en oscuro `paper-edge` + `ink-faint` (§7); «Nada sale sin tu permiso» sin punto de estado; la cifra
  de decisiones se dice una vez (tarjeta y línea-conclusión, no en la fila de «Hoy»).
- 2026-12-14 · [PROPUESTO] P23 «Decisión en grupo por señal»; la Señal de una sugerencia es texto (etiqueta 600 + dato),
  nunca Badge ni color; «Decididas» reusa la geometría del libro en sólo lectura · Varo, specs/sugerencias-contexto.
- 2026-12-14 · [PROPUESTO] P24 «Marcar resultado»; en Métricas, «Sin respuesta» va en `series-5` (ausencia, no alarma) ·
  Varo, specs/sugerencia-resultado.
- 2026-12-14 · Aviso P22: `paper-edge` + `border-hairline`, sin sombra, `role="status"`; si trae acción, es la única
  índigo de la vista y la de la cabecera baja a `outline`; el estado de una fila nunca lleva barra de uso · Varo,
  specs/avisos-cupo.
- 2026-12-14 · Aviso P22: un botón deshabilitado sobre `paper-edge` lleva en oscuro `border-hairline-firm` (§7); el
  campo del límite llega cargado con el mínimo y la primaria viva · Varo, specs/avisos-cupo (D8).
