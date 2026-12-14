# UI más amigable — diseño (dirección B)

## Flujo y usabilidad

Maga · 2026-12-13 · Respeta D3 (gana lo amable), D4 (capas), D5 (SVG a mano). Sin cambios de rutas, permisos ni datos.
**Tarea.** Founder o leader B2B entre dos llamadas (también AE/SDR que entran 10+ veces al día): saber qué mover
hoy y llegar ahí. Termina cuando abrió la cosa correcta (sugerencia, deal, cuenta) o le preguntó a Nokko.

**1 · Barra lateral.** Arriba, «Pregúntale a Nokko ⌘J» (abre el mismo panel AGT-01; reemplaza el botón «Agente ⌘J»
de tinta llena de la cabecera, FL-24). Cuatro grupos, sin «Más» (cajón de sastre = Hick + Nielsen 2):
- **Tu día** (fijo): Inicio · Sugerencias · Aprobaciones — lo que espera tu decisión.
- **Vender** (fijo): Cuentas · Leads · Pipeline · Personas · Respuestas · Descubiertos.
- **Tu estrategia** (plegable, abierto por defecto): Estrategia GTM · Plays · Métricas · Productos · Conocimiento ·
  ABM y partners · Asesor GTM (`leadersOnly`) · Ciclo GTM, Debates, Theory U (`advancedOnly`).
- **Ajustes** (plegable, cerrado): Empresa · Equipo · Conexiones · Conectar asistentes · Memoria.
- `paletteOnly` siguen igual: Puesta en marcha (píldora de setup + tarjeta de Inicio + ⌘K) y Configuración (⌘K).
26 de 26 entradas mapeadas; sólo cambian `key`/`title` de grupo; `leadersOnly`/`advancedOnly` intactos (P7 se
reescribe con estos grupos). Móvil sin cambios (P8; M-007 sigue abierto).

**2 · Inicio «¿Qué movemos hoy?».** Saludo → pregunta (h1) → campo → hasta 4 tarjetas → «Mientras tanto».
- Escribir: el campo tiene foco al entrar (sólo escritorio); ↵ envía, ⇧↵ salto de línea; vacío = Enviar apagado.
  Al enviar se abre el panel del agente con la pregunta ya mandada (no hay chat nuevo ni cambio de ruta). Debajo,
  «Nada sale sin tu permiso» (P13). IA en pausa por tope: campo apagado + FL-84 (Owner) / FL-85 (resto); las
  tarjetas siguen andando porque no usan IA.
- Tarjeta = navegación directa con el ítem elegido (`/inbox?item=`, filtro en Pipeline o Cuentas), 1 verbo + 1 línea
  con dato real. Sólo aparece si su conteo es > 0, orden por urgencia, máx. 4, nunca un número inventado (P1, §10).
  - Owner / Sales Leader: Decide lo urgente · Rescata deals en riesgo · Completa N cuentas (lleva al filtro, no lanza
    el job de gasto) · Termina tu estrategia (si falta) o Aprobaciones pendientes.
  - AE: Tu próxima reunión o tarea · Tus deals sin actividad · Respuestas nuevas · Tus sugerencias.
  - SDR: Leads por calificar · Respuestas nuevas · Tareas de hoy · Tus sugerencias.
- «Mientras tanto»: la línea-conclusión de P1 (pasa del h1 a esta línea, sólo en Inicio) + lista Hoy (`data-tour=
  "home-today"` se conserva, P15). Desaparecen «Completar con IA» y «+ Nuevo deal» de arriba: una sola primaria (X13).
- Vacío (0 tarjetas): ilustración + «Estás al día. Pregúntale a Nokko qué preparar» (el campo es la acción, P3).
  Empresa nueva: la única tarjeta es «Empieza tu puesta en marcha» (reemplaza HOME-02).

**3 · Cuentas en tarjetas.** Cabecera P12: «Nueva cuenta» primaria + «Buscar empresas de tu ICP» outline; Reparto,
Completar cuentas e Importar CSV a «Más acciones» (cierra X13). Píldoras exclusivas: Todas · Mías · Necesitan
atención · Sin completar (con conteo). Orden: necesitan atención primero, después puntuación. Salud = punto + palabra (P10).
- **Elegida: vista Tabla opcional, recordada en el dispositivo** (preferencia local como «Modo avanzado», P7; sin
  migración). Un clic «Tabla» y queda así en cada visita. Selección y borrado en lote (FL-111) viven en Tabla.
  En < md siempre tarjetas. ⌘K sigue siendo el atajo universal.
- Descartada: atajos de teclado (J/K, /) como mitigación. No devuelven lo que el AE pierde (comparar columnas y
  operar en lote) y son invisibles hasta que alguien los enseña (Krug, Nielsen 6).

**4 · Puesta en marcha de a una pregunta.** Sólo el paso 1 «Lo básico» se parte; 2–7 conservan su contenido con el
marco nuevo (barra de 7 segmentos + «Lo básico · pregunta 2 de 3», ilustración de cabecera).
- P1 «¿Dónde estás hoy?» (madurez): tocar una opción avanza sola, sin Continuar.
- P2–P4 ¿Qué vendes? · ¿A quién? · ¿Cómo lo vendes?: un campo, «Con una frase basta», Continuar primaria, Atrás
  fantasma (no en P1). Las respuestas previas quedan como línea con ✓ + «Cambiar», que vuelve a esa pregunta.
- Con web o material: «Leer mi web» (tarjeta debajo) precarga las 3 y salta a una pantalla «¿Está bien así?» con las
  tres respuestas, «Sí, seguir» primaria y «Cambiar» por fila (el sistema resuelve, Nielsen 7). La rama «docs
  primero» queda en esa tarjeta como «Subir mis archivos» (FL-33).
- Guardar: se guarda al Continuar y al salir del campo (ya existe); línea fija «Se guarda solo. Puedes seguir
  después». «Seguir después» (texto) → Inicio, donde la tarjeta «Termina tu estrategia · te faltan N de 7» vuelve
  al paso guardado y a la primera pregunta sin responder (se deriva de `basics`, sin dato nuevo).
- Barra de pasos: segmentos alcanzables clicables con `canOpen`; F-007 (confirmar volver a fuentes) intacto.

**5 · Vacíos con ilustración** (P3 + §9 nueva). Una pieza por pantalla principal, nunca junto a datos:
Inicio sin tarjetas · Sugerencias al día · Cuentas · Leads · Pipeline (hoy sin vacío, X12) · cabecera de cada paso
de Puesta en marcha. Sin ilustración: vacío por filtro o búsqueda (línea quieta), bloques secundarios (P3), error
(P4), sin permiso (P2). Cierra X12: un solo vacío en las pantallas principales.

**Antes → después**
| Flujo | Pasos | Decisiones | Clics | Dudas |
| --- | --- | --- | --- | --- |
| F1 Ir a Personas/Respuestas/Aprobaciones | 2→1 | 2→1 | 2→1 | 1→0 |
| F2 Preguntarle a Nokko desde Inicio | 2→1 | 1→1 | 2→1 (↵) | 1→0 |
| F3 AE llega a una cuenta suya en riesgo (en «Mías») | 3→2 | 1→1 | 2→2 | 1→0 |
| F4 Puesta en marcha, paso 1 (sin web · web ya precargada) | 1→4 · 1→2 | 4→4 · 4→2 | 2→4 · 2→2 | 3→1 · 3→0 |
Total sin web: pasos 8→8 · decisiones 8→7 · clics 8→8 · dudas 6→1. F4 suma clics a cambio de carga: costo aceptado en D3.

**Problemas que cierra:** U1 «Más» con 11 entradas mezcla trabajo y ajustes (Hick, N2 · 2) · U2 el agente compite
con la primaria y no está donde nace la intención (Fitts, X5 · 2) · U3 Inicio con dos primarias y sin acción evidente
(Hick, X13 · 3) · U4 Cuentas sin «Mías» y con 5 acciones (N7, P12 · 2) · U5 paso 1 con 4 decisiones y guardado
silencioso (N1, revelación progresiva · 3) · U6 tres vacíos distintos (N4, X12 · 2).

**No cambiaría:** rutas, permisos y ⌘K (P7) · Sugerencias y sus atajos ↵ H E (P9, P16) · deshacer antes que
confirmar (P5) · los pasos 2–7 de la Puesta en marcha · la puesta para no leaders (ONB-09) · barra móvil (P8).
Fuera de alcance, sigue abierto: FL-89 (tarea sin destino en Hoy, FLX-13).

## Dirección visual por capa

Varo · Revisado: 2026-12-13 · Superficie: existente · Respeta: D3, D4, D5 y el flujo de arriba sin cambiar pasos.
Todo sale de `DESIGN.md` (B, 2026-12-13); acá sólo se dice qué cambia en cada capa y qué captura la cierra.
**Momento firma:** la pregunta «¿Qué movemos hoy?» en `display` 44/48 sobre el panel blanco, con las tarjetas
ilustradas debajo. Palancas de carácter: escala de firma 3,1×, superficie con decisión (panel sobre papel cálido),
imagen propia (§9) y voz de acompañante. Cada capa se mergea sola y con sus capturas a 375 y 1440 px.

**Capa 1 · Tokens** — `src/styles.css`, `ui/button.tsx`, `ui/card.tsx`, `ui/input.tsx`, `ui/textarea.tsx`,
`ui/badge.tsx`, `ui/toggle-group.tsx`, `ui/switch.tsx`, `page.tsx` (`Kpi`, `Panel`), `illustrations/` (nuevo).
- Valores claro y oscuro de `paper`, `paper-sunk`, `paper-edge`, `hairline(-firm)`, `area-1…4(-soft)`, `guide-soft`,
  `coral`, `--shadow-soft` (DESIGN §4 y §6); utilidades `display`, `lede`, `metric-s` (§3).
- Fuera: regla global `.rounded-lg.border.bg-card` (l. 441-443), utilidades «Edición» sin rol (X2), pesos SG 500/700.
- Button píldora con altos 44/40/36; Card y Kpi radio 20 + `shadow-soft`; campos radio 16; Switch encendido índigo.
- Las 6 piezas de ilustración (abajo) con prop `format`, aunque todavía no se usen.
- **Captura que la valida:** Inicio y Cuentas **actuales** (sin cambio de layout) a 375 y 1440, claro y oscuro:
  papel cálido, un solo radio por rol, ninguna tinta llena como primaria. Más una página de muestra de las 6 piezas
  en sus tres formatos, en claro y oscuro (sólo en el PR, no en el producto).

**Capa 2 · Barra** — `src/lib/nav.ts` (grupos e iconos), `src/routes/_authenticated/route.tsx` (shell y cabecera).
La barra se sigue armando en el shell propio: `ui/sidebar.tsx` de shadcn **no** se adopta (plan técnico de Sergio).
- P7 revisado: «Pregúntale a Nokko ⌘J» arriba; Tu día / Vender / Tu estrategia / Ajustes con círculo de área de
  28 px; ítem activo = píldora blanca + `shadow-soft` + 600 + círculo lleno. Barra sobre `paper`, sin borde.
- Área de trabajo en panel blanco radio 20 a 8 px del borde (md+). Sale «Agente ⌘J» de la cabecera (cierra X5).
- Tarjeta de Puesta en marcha al pie (sólo si falta): `guide-soft`, pieza 6 en formato barra, «Paso N de 7 · Seguir».
- **Captura:** 1440 con Inicio activo, barra abierta y en riel (tooltip visible); 1440 con «Tu estrategia» y
  «Ajustes» plegados; 375 con el cajón abierto (mismos grupos) y la barra inferior sin cambios.

**Iconos de la barra** (Varo · 2026-12-14 · lucide-react 0.575.0 instalado; los 27 nombres verificados en
`node_modules/lucide-react/dist/lucide-react.d.ts`). Reglas: un icono por destino, ninguno repetido; ninguno de
acción (`Trash2` `Eraser` `Ban` `X` `Check` `Plus` `Play` `Pause` `Clock` `Upload` `FileText` `ArrowRight`
`RotateCcw` `Menu` `Chevron*`). Se conservan los 9 actuales para que la barra inferior móvil (P8) no cambie.
El grupo no lleva icono propio (título `eyebrow`, P7): pone el **color** del círculo de 28 px de sus ítems.
| Grupo · círculo 28 px | Entrada → icono |
| --- | --- |
| (arriba) · `area-1` | Pregúntale a Nokko → `Sparkles` (= `AGENT_ICON`, igual que en la barra inferior) |
| Tu día · `area-1` | Inicio → `House` · Sugerencias → `Inbox` · Aprobaciones → `Stamp` |
| Vender · `area-2` | Cuentas → `Building2` · Leads → `UserPlus` · Pipeline → `SquareKanban` · Personas → `Contact` · Respuestas → `MessageSquareReply` · Descubiertos → `Radar` |
| Tu estrategia · `area-3` | Estrategia GTM → `Compass` · Plays → `ChessKnight` · Métricas → `ChartLine` · Productos → `Package` · Conocimiento → `BookOpen` · ABM y partners → `Handshake` · Asesor GTM → `Lightbulb` · Ciclo GTM → `IterationCw` · Debates → `MessagesSquare` · Theory U → `Spline` |
| Ajustes · `area-4` | Empresa → `BriefcaseBusiness` · Equipo → `Users` · Conexiones → `Blocks` · Conectar asistentes → `Cable` · Memoria → `Brain` |
| ⌘K y tarjeta del pie (`paletteOnly`) | Puesta en marcha → `Milestone` (en la tarjeta, sobre `guide-soft`) · Configuración → `Settings` |
- Por qué los nuevos: `Stamp` = aprobar sin confundirse con la acción «Aceptar» (`Check`); `ChessKnight` = jugada
  (`Play` ya es «activar»); `Building2` queda para las cuentas de otros y la propia empresa es `BriefcaseBusiness`;
  `Blocks` (integraciones) se separa de `Cable` (asistentes) por forma, no sólo por nombre; `Milestone` = paso del camino (pieza 6).
- Activo: círculo `area-N` lleno con icono blanco (P7). Riel: mismos círculos, tooltip con el nombre (P6 se cumple
  porque el texto existe en el tooltip y en `aria-label`). Trazo 1,75; tamaño según DESIGN §6 (ver OPORTUNIDAD).
- `NAV_ICONS` pasa de 8 a 26 rutas (24 de barra + 2 `paletteOnly`); el test «once per concept» de
  `src/lib/icon-rule.test.ts` ya exige unicidad y que ninguna ruta use un icono de acción reservado.

**Capa 3 · Inicio** — `src/routes/_authenticated/home.tsx`, `home/ask-nokko.tsx` (nuevo), `home/today-inbox.tsx`,
`home/queue-summary.tsx`; salen `home/guide-card.tsx` y `onboarding/home-card.tsx` de Inicio (pasan a ser tarjeta).
- Saludo `lede` · h1 `display` · AskNokko (radio 16, `shadow-soft`, Enviar primaria, «Nada sale sin tu permiso»).
- Tarjetas: radio 20, ilustración `banda` 88 px arriba sobre el `-soft` del grupo de destino, verbo en 600 + una
  línea `ink-mid`. 2 columnas desde md; **desde lg, tantas columnas como tarjetas (1–4)**; **con una sola, desde md
  horizontal a todo el ancho** con el cuadro 88×88 a la izquierda (D15 V4). Filete `border-hairline` bajo la banda
  y texto arriba (V1, V3). **En celular, lista vertical** (ilustración 88×88 a la izquierda, texto a la derecha)
  para que las 4 se vean sin carrusel.
- «Hoy» sin nada (ni filas ni decisiones, todo leído): una sola línea quieta `text-meta` «Nada espera tu decisión.
  Sin reuniones, tareas ni respuestas para hoy.» y sin chips 15/30/1 h (V5). La fila de la cola no repite la cifra
  (V10). IA en pausa: «Se reanuda el 1 de <mes>» sólo si el tope mensual existe (V8).
- «Mientras tanto» `head` + línea P1 en `lede` + «Hoy» en filas `paper-edge` radio 16 con círculo de área de 36 px.
- **Captura:** Owner con datos (4 tarjetas), AE (otras 4), empresa nueva (1 tarjeta), 0 tarjetas (vacío pieza 1),
  IA en pausa (campo apagado + FL-84); cada una a 375 y 1440.

**Capa 4 · Listas** — `accounts.index.tsx`; vacíos de `inbox.tsx`, `leads.index.tsx`, `deals.tsx`; `page.tsx`
(`Page`, `Empty`).
- Cabecera P12 + P1 revisado («Tus cuentas» + `lede`); píldoras de filtro con conteo; P19 Tarjetas | Tabla.
- Tarjeta de cuenta: avatar 40 px `area-2-soft`/`area-2` con iniciales, nombre 600 + dominio `text-meta`, salud en
  píldora `paper-edge` a la derecha, dos cifras `metric-s` (Pipeline, Puntuación), pie `text-meta` sobre filete.
- Empty P3 revisado en Cuentas, Leads, Pipeline y Sugerencias; línea quieta en vacío por filtro.
- **Captura:** Cuentas en Tarjetas a 1440 y 375; en Tabla a 1440, y otra vez Cuentas tras recargar (sigue en
  Tabla); «Mías» con 0 resultados (línea quieta); los 4 vacíos ilustrados a 375 y 1440.

**Capa 5 · Puesta en marcha** — `onboarding.tsx`, `onboarding/basics-step.tsx`, `onboarding/steps.tsx`,
`onboarding/question-step.tsx` y `answer-summary.tsx` (nuevos).
- P20 en el paso 1 (madurez + 3 preguntas + «¿Está bien así?»); pasos 2–7 con barra de 7 segmentos e ilustración
  de cabecera, contenido sin cambios. Tarjeta «Leer mi web» en `area-1-soft` radio 20 debajo de la pregunta.
- **Captura:** madurez (tarjetas de opción), pregunta 2 con la 1 respondida (línea ✓ + Cambiar), «¿Está bien así?»
  tras Leer mi web, paso 3 con el marco nuevo; todo a 375 y 1440, y una con «reducir movimiento» activado.

**Las 6 piezas SVG** (gramática en DESIGN §9; fondo = contenedor; blanco = `paper-raised`)
1. `dia` · Inicio sin tarjetas, tarjetas hacia Tu día · fondo `area-1-soft`. Semicírculo `area-1` apoyado en la
   base a la izquierda, círculo blanco grande detrás y arriba, la curva de la llave en `area-3` a la derecha
   (abierta hacia la izquierda, «te rodea»), punto coral arriba a la derecha. Idea: el día está contenido.
2. `al-dia` · Sugerencias vacía, tarjeta «Decide lo urgente» · `area-1-soft`. Dos cartas iguales en diagonal (D15
   V2): la de atrás `area-1`, arriba a la derecha; la de adelante blanca, apoyada en la base, con un círculo `area-1`;
   punto coral a la izquierda. Idea: el mazo está decidido.
3. `cuentas` · Cuentas vacía, tarjeta «Completa N cuentas» · `area-2-soft`. Tres rectángulos redondeados apoyados
   en la base, de alturas 40/54/30: blanco, `area-2`, `area-1`; punto coral arriba a la izquierda. Idea: empresas
   de distinto tamaño, una en foco.
4. `leads` · Leads vacía, tarjetas «Leads por calificar» y «Respuestas nuevas» · `area-2-soft`. Círculo blanco
   grande con círculo `area-2` centrado adentro, semicírculo `area-1` apoyado en la base a la derecha; punto coral
   arriba. Idea: a quién apuntar.
5. `pipeline` · Pipeline vacío, tarjeta «Rescata deals en riesgo» · `area-2-soft`. Tres círculos apoyados en la
   base que crecen de izquierda a derecha (r 14/22/30): blanco, blanco, `area-2`; la curva de la llave en `area-1`
   encima del último; sin coral (el avance ya es la idea). Idea: lo que avanza.
6. `guia` · cabecera de cada paso de Puesta en marcha, tarjeta «Termina tu estrategia», tarjeta de la barra ·
   `guide-soft`. Triángulo blanco apoyado en la base con círculo `area-3` en la cima, la curva de la llave en
   `area-1` a la derecha, punto coral a la izquierda. Idea: un camino con cima, paso por paso (IKEA).

**Estados**
| ID | Paso (Maga) | Estado | Qué ve el usuario | CA |
| --- | --- | --- | --- | --- |
| E1 | 1 | barra, ítem activo | píldora blanca + círculo lleno + 600 | pendiente |
| E2 | 2 | Inicio con datos | pregunta, campo, 1–4 tarjetas por rol, «Mientras tanto» | pendiente |
| E3 | 2 | Inicio 0 tarjetas | pieza 1 + «Estás al día. Pregúntale a Nokko qué preparar» | pendiente |
| E4 | 2 | empresa nueva | una tarjeta «Empieza tu puesta en marcha» (pieza 6) | pendiente |
| E5 | 2 | IA en pausa | campo apagado + FL-84/85; tarjetas activas | pendiente |
| E6 | 3 | Cuentas Tarjetas / Tabla | P19; Tabla recordada al volver | pendiente |
| E7 | 3, 5 | vacío principal / por filtro | pieza ilustrada / línea quieta | pendiente |
| E8 | 4 | pregunta con previas | P20: líneas ✓ + Cambiar, Continuar | pendiente |
| E9 | 4 | «¿Está bien así?» | tres filas + Cambiar, «Sí, seguir» | pendiente |
| E10 | todos | carga / error | Skeleton con radios de §6 / `errorText()` sin ilustración | pendiente |

**Accesibilidad de esta feature:** ítem activo con `aria-current` y no sólo fondo (círculo lleno, 4,6:1 o más);
píldoras de filtro y de vista como `radiogroup`; en P20 el foco va al `h1` de la pregunta nueva; ilustraciones
`aria-hidden`; el panel de trabajo no atrapa el foco; con «reducir movimiento», P20 cambia sin desplazamiento.
