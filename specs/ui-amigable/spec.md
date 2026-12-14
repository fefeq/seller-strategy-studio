# UI más amigable

Estado: **B completa y publicada** (capas 1–5: #252–#257, 2026-12-14). Dirección elegida: B (2026-12-13). Carril: GRANDE (rediseño transversal; cambia el mandato de
`DESIGN.md` §1). Origen: pedido de Fede en la UAT, «necesitamos que la UI se vea más user friendly», con dos capturas
de referencia (no se guardan en el repo: traen datos de su cuenta).

## Referencias (descritas, no se copian marcas)

- **Clay (home):** saludo y una pregunta central con un campo grande («¿Qué construimos?»); fila de 4 tarjetas de
  sugerencia con icono de color, título y una línea; barra lateral clara agrupada por secciones con títulos chicos;
  ilustraciones suaves de formas en color; mucho aire; botón de acción azul arriba a la derecha.
- **Vercel (panel):** tarjeta de uso con barra de progreso y montos; tarjetas de proyecto en grilla con icono, nombre,
  estado y último cambio; lista de recientes; barra lateral densa con iconos de línea.

## Decisiones

- **D1 — Primero la dirección** (Marcelo, 2026-12-11): Varo arma 2 direcciones en
  `docs/design/direcciones-ui-amigable.html` para que Marcelo y Fede elijan mirándolas. Nada de código hasta elegir.
- **D2 — Después de los bugs de la UAT** (`specs/uat-fede-1/`), para no pisar la Puesta en marcha.
- **D3 — Dirección B, «Nokko te acompaña»** (Marcelo, 2026-12-13: «camino visual B, y que sea lo más user friendly
  posible»). Se elige B sobre la recomendación de Varo (A). Ante cada duda de diseño gana la opción más amable para
  alguien que no es experto, aunque cueste densidad. Riesgo aceptado: más lento para AE y SDR de uso intensivo
  (mitigación a definir por Maga: atajos o vista tabla opcional, no por defecto).
- **D4 — Por capas, con capturas en cada una:** tokens → barra → Inicio → listas → Puesta en marcha. Antes del plan
  técnico, Maga rehace el flujo (cambia la navegación).
- **D5 — Ilustraciones en SVG hechas a mano** (Marcelo, 2026-12-13): sin Nano Banana ni gasto de créditos. Formas
  simples con los tokens de color, versionadas en el repo.
- **D6 — Decisiones de flujo** (Marcelo, 2026-12-13, recomendadas por Maga): AE y SDR abren Cuentas en «Mías»;
  las tarjetas de Inicio llevan a la pantalla de la acción sin usar IA; Métricas va en «Tu estrategia».
- **D7 — Sin cambios de datos, rutas, permisos ni auth.** La vista Tarjetas/Tabla se recuerda en el dispositivo
  (preferencia local), sin migración. Ningún archivo protegido del CLAUDE.md se toca.

- **D8 — Plan técnico aprobado** (Marcelo, 2026-12-14: «a, a, aprobado»). En celular, Cuentas siempre en tarjetas y
  la selección en lote queda sólo en Tabla (escritorio). «Te faltan N» cuenta los 7 pasos de la Puesta en marcha.
  Se aceptan las recomendadas de Varo: color de tarjeta según grupo de destino, lista vertical en celular, tema oscuro
  provisorio. Empieza después de `specs/tanda-feedback-fede/`.
- **D9 — Suma del feedback de Fede (2026-12-14, Varo/Maga):** capa 1 agrega estado «lento» en `ScreenState` (a los
  8 s: «Está tardando más de lo normal» + Reintentar; Productos pasa a `ScreenState`), `native-select.tsx` (radio 16)
  y `ui/progress.tsx` con tokens B; capa 2, barra con esqueleto mientras carga y error con Reintentar. Patrones nuevos
  a escribir en §8: «Tarea larga» y «Cupo y pausa». Cierra F-020.
- **D10 — Arreglos de capa 1 tras la revisión visual de Varo y la independiente** (orquestador, 2026-12-14): V7 en
  oscuro la forma base de las ilustraciones usa `--illustration-base` = `hairline-firm` (en claro sigue el blanco);
  V9 se suma el formato `cuadro` 88×88 a las piezas (DESIGN §9 y piezas-muestra). También: escala de radios
  remapeada en `styles.css` (sm 4, md y lg 16, 3xl 20), superficies flotantes 20/16 con `shadow-soft` como única
  sombra, Kpi `inline`/`compact` en `metric-s`, Checkbox marcado índigo, Label sin mayúsculas, «al-dia» con tres
  cartas iguales en diagonal y el aviso «lento» con `aria-live` fuera de la región `aria-busy`.
- **D11 — Capa 2: iconos y merge** (orquestador, 2026-12-14): iconos de la barra según la tabla de Varo en
  `diseno.md` («Iconos de la barra»); dentro del círculo de 28 px el icono va de 16 px (y 20 dentro del de 36 de
  «Hoy»), regla que se suma a DESIGN §6. Capa 1 mergeada (#252) con el sí de Marcelo; la capa 2 arranca
  acompañada (merge y publicación con su sí, CA6).

- **D12 — Arreglos de capa 2 tras la revisión independiente y la de Varo** (orquestador, 2026-12-14; Marcelo:
  «arreglá todo junto»). R1 el riel muestra todos los ítems visibles aunque el grupo esté plegado (no tiene títulos
  que desplegar). R2 el clic manda: un grupo se pliega aunque la ruta activa esté adentro y `aria-expanded` refleja el
  estado real; al llegar a una pantalla de un grupo plegado, se abre (`openOnArrival`). R3 «Paso N de 7 · Seguir» va a
  `/onboarding`, que vuelve al paso guardado (diseno.md §4, `openStep`). R4 la tarjeta de la barra usa la condición de
  la de Inicio (`showRoadmapCard`: sin sesión, ocultada o al 100 % no se muestra) y nunca dice «Paso 7 de 7»: el
  último paso cuenta como 6 de 7 con 2 por hacer hasta llegar al 100 %. V1 ítem activo con `border-hairline`. V2
  desvanecido de 24 px en el borde inferior del área que scrollea (regla general en DESIGN §5). V3 selector de empresa
  en píldora sin relleno con `ChevronsUpDown`, sin rol, `Check` en la actual. V4 conteo en Badge (barra) y píldora
  índigo llena con aro `paper` (riel), tope 99+. V5–V6 DESIGN (Alert en §7, P21/P22, X5 → capa 3). V7 un eje de
  contenido a 20 px. V8 esqueleto con filas de 40 + 2; en error «Pregúntale a Nokko» **no** se queda, porque el
  agente lee la empresa actual de `useMe` y sin esa lectura no puede abrir una conversación. V9 banda de 64 px y
  `Milestone` en tinta. Fuera: V10 isotipo del riel (X10 sigue abierto).
- **D13 — Respuestas a Elisa** (orquestador, 2026-12-14): (1) «te faltan N de 7» cuenta sólo pasos cerrados (una
  pregunta a medias no cierra el paso); (2) AE/SDR abren Cuentas en «Mías» sólo si tienen ≥ 1 cuenta propia; si no,
  en «Todas» (un AE nuevo nunca arranca en una lista vacía por filtro); (3) acciones en lote: mismos permisos que hoy
  (D7), sólo cambia dónde viven (Tabla).
- **D14 — Seguir con el resto** (Marcelo, 2026-12-14: «seguí con B … después seguí implementando el resto, tenés mi
  ok»). El merge y la publicación de cada capa siguen con su sí (CA6); migraciones y gasto de API, PREGUNTÁ PRIMERO.

- **D15 — Arreglos de capa 3 tras la revisión independiente y la de Varo** (orquestador, 2026-12-14). R1 «Retoma tus
  deals» = `staleDeals()` con todos los deals de la empresa (como Pipeline) y después los propios: el mismo número que
  Pipeline. R2 deals de Inicio con el tope de lectura como cuentas: cortado = sin tarjeta, nunca un número cortado. R3
  la próxima reunión se lee ya filtrada (creada por mí o en un deal mío), no de las 6 de la empresa. R4 SDR: sólo un
  conteo (`head`) de sus leads sin calificar, sin `leadsQuery`. R5 «Califica tus leads» cuenta sólo `owner_id` = yo
  (los sin dueño no son «tuyos»). R6 Inicio espera todas las fuentes antes de mostrar tarjetas; sin segmentos, «Retoma
  tus deals» queda sin dato. R7 «Hoy» y «vence hoy» con la fecha local. V1 filete bajo la banda; V2 pieza `al-dia` de
  dos cartas en diagonal (atrás `area-1`, adelante base con círculo `area-1`, coral igual); V3 texto arriba; V4 desde
  lg tantas columnas como tarjetas (1–4) y con 1 tarjeta en md+ horizontal a todo el ancho con el cuadro a la
  izquierda; V5 «Mientras tanto» sin ítems = una línea quieta sin chips; V6 la línea de estrategia deshabilitada no
  queda en esqueleto; V7 sin punto en «Nada sale sin tu permiso»; V8 IA en pausa dice «se reanuda el 1 de <mes>» sólo
  si el tope es mensual y hay dato; V9 Button deshabilitado en oscuro `paper-edge` + `ink-faint`; V10 el conteo de
  decisiones aparece una vez como cifra.

- **D17 — Arreglos de capa 4 (revisión independiente y Varo)** (Marcelo, 2026-12-14). Sin borrado en lote nuevo en
  Cuentas (FL-111 no existe hoy; si se quiere, es una feature aparte y sólo del Owner). En celular «Buscar empresas de tu
  ICP» va dentro de «Más acciones» (en md+ sigue visible).
- **D18 — Vuelve el campo de web en «Lo básico»** (Marcelo, 2026-12-14). Sin web de empresa cargada, la tarjeta de
  lectura pide «Web de tu empresa (opcional)» y «Leer mi web» la lee. La web escrita ahí se guarda como web de la
  empresa con el mismo guardado que la pantalla Empresa (`organizations.website`); como la RLS «orgs update» sólo deja
  escribir al Owner, para un Sales Leader se usa sólo para esa lectura (no se guarda en la empresa).
- **D16 — Confirmación de decisiones del orquestador** (Marcelo, 2026-12-14): confirma MCP 30/h y 200/día por
  usuario; AE/SDR en «Mías» sólo con cuentas propias; «te faltan N» por pasos cerrados; «Califica tus leads» sólo
  asignados; conteo de decisiones una sola vez en Inicio; topes de gasto siempre en EUR; rol sólo al pie de la barra.
  Desde acá: plan y brief con OK antes de cada worker, y decisiones de producto o gasto al PM.
- **D19 — Pendientes después de B** (orquestador, 2026-12-14): P12 en cabeceras de Pipeline y Leads; pestañas
  «Para mí | Equipo» de Sugerencias como píldoras (X9); tira de flujo en celular; límite 300 de «Completar cuentas»
  frente al conteo «Sin completar»; campo de archivos nativo, aside y h1 de los pasos 2–7 de Puesta en marcha (V8–V10);
  isotipo del riel (X10); Button deshabilitado en oscuro revisado; `guide-soft` oscuro más neutro.

## Criterios de aceptación

Detalle de cada estado en `specs/ui-amigable/diseno.md` (E1–E10) y `DESIGN.md` (B, 2026-12-13).

- **CA1 · Tokens (capa 1).** Los tokens de DESIGN §4 y §6 existen en claro y oscuro; botones en píldora, tarjetas
  radio 20, campos radio 16; sale la regla global `.rounded-lg.border.bg-card`. Todo texto llega a AA (test o
  cálculo en el PR). Las 6 piezas SVG existen con prop `format`, sin hex adentro (test que lo impide).
- **CA2 · Barra (capa 2).** Grupos Tu día / Vender / Tu estrategia / Ajustes con las 26 entradas de `nav.ts`
  (test: ninguna se pierde, `leadersOnly`/`advancedOnly` intactos); «Pregúntale a Nokko ⌘J» arriba abre el mismo
  panel; sale «Agente ⌘J» de la cabecera; ítem activo con `aria-current` (E1). Barra móvil sin cambios.
- **CA3 · Inicio (capa 3).** «¿Qué movemos hoy?»: ↵ abre el panel del agente con la pregunta enviada; hasta 4
  tarjetas por rol (D6), sólo con conteo > 0, sin IA y sin número inventado (E2); vacío ilustrado (E3); empresa
  nueva con una sola tarjeta (E4); con IA en pausa el campo se apaga y las tarjetas siguen (E5); `data-tour=
  "home-today"` se conserva.
- **CA4 · Listas (capa 4).** Cuentas en tarjetas con píldoras Todas · Mías · Necesitan atención · Sin completar;
  AE y SDR abren en «Mías» (D6); vista Tabla recordada al recargar (E6); lote sólo en Tabla; vacíos ilustrados en
  Cuentas, Leads, Pipeline y Sugerencias y línea quieta en vacío por filtro (E7).
- **CA5 · Puesta en marcha (capa 5).** Paso 1 de a una pregunta (madurez avanza sola; Atrás; ✓ + Cambiar) (E8);
  «Leer mi web» lleva a «¿Está bien así?» (E9); «Seguir después» vuelve a Inicio y se retoma en la primera pregunta
  sin responder; pasos 2–7 sin cambio de contenido; F-007 intacto; con «reducir movimiento» no hay desplazamiento.
- **CA6 · Cada capa.** Lint, tsc, test y build en verde; capturas a 375 y 1440 px de lo que lista el brief, en claro
  y oscuro donde aplique; revisión visual (Varo/Maga) antes del merge; merge y publicación con el sí de Marcelo.

## Fuera de alcance

Rutas, permisos, datos, auth y el control de sesión de `route.tsx` (l. 62-80); barra inferior móvil (M-007 sigue
abierto); contenido de los pasos 2–7 de la Puesta en marcha; puesta para no leaders (ONB-09); FL-89 (FLX-13); P-052;
unificar los topes EUR y US$; ilustraciones generadas por IA (D5).

## Riesgos y vuelta atrás

- Cada capa es un PR propio: si una capa rompe algo en producción, se revierte ese merge (`git revert -m 1`) y se
  vuelve a publicar; las capas anteriores quedan.
- Sacar la regla global de tarjetas toca 129 usos en 74 archivos: la capa 1 suma capturas de Pipeline, Estrategia y
  Métricas además de Inicio y Cuentas.
- El recorrido guiado: `data-tour="agent"` pasa a «Pregúntale a Nokko» en la capa 2 (si no, el paso se saltea).
- Tema oscuro provisorio: si un valor no llega a AA en captura, se corrige en la capa que lo muestra.

## Dirección visual (Varo)

Revisado: 2026-12-11 · Página: `docs/design/direcciones-ui-amigable.html` · Respeta: D1, D2 · Recomendada: **A**.
De Clay y Vercel se toma el mecanismo (pregunta al agente en Inicio, tarjetas de siguiente paso con icono de color,
barra por secciones, tarjetas de estado con barra de uso), no marcas, ilustraciones, colores ni composición.

- **A · La misma herramienta, con la mano tendida (evolución).** §1 de DESIGN.md no cambia. Barra con títulos
  («Hoy», «Estrategia», «Más») e icono en cada entrada, mismos grupos que `nav.ts`; Inicio suma «Pregúntale a Nokko»
  y 4 tarjetas «Tu siguiente paso»; las cifras van en 4 tarjetas de estado (una con barra de uso de IA); Cuentas
  con 1 primaria + «Más acciones» y pestañas de filtro; Puesta en marcha con los pasos en columna. Referentes: Attio,
  The Economist y la señalética de Schiphol (Mijksenaar). Cierra X5, X7, X9 y X13. Se pierde: Inicio ~200 px más alto.
- **B · Nokko te acompaña (cambio de mandato).** §1 pasa a «le preguntas y te guía, un paso por vez», contra «el
  software comercial que intimida». Inicio abre con «¿Qué movemos hoy?» a 44 px y tarjetas ilustradas; la barra se
  reagrupa (Tu día, Vender, Tu estrategia, Ajustes); Cuentas en tarjetas; Puesta en marcha de a una pregunta.
  Referentes: instrucciones de IKEA, Mercury y el patrón de Clay. Se pierde: densidad tipo Attio, P1 como h1 y
  «borde fino + shadow-xs».

| Eje          | A                                                                 | B                                                                   |
| ------------ | ----------------------------------------------------------------- | ------------------------------------------------------------------- |
| Color        | +`area-1…4` (índigo, teal, ciruela, pizarra) y su `-soft`, sólo detrás de iconos; nunca estado | papel cálido `#faf8f4`, 4 pasteles de ilustración + `coral`; `area-*` en la barra |
| Radios       | uno por rol: tarjeta 12, botón y campo 10, baldosa 8 (cierra X7)  | tarjeta 20, campo 16, botones y nav en píldora                      |
| Profundidad  | igual: borde fino + `shadow-xs`                                   | sombra suave de dos capas; área de trabajo = panel blanco sobre papel |
| Ilustración  | ninguna: baldosa de icono de 32 px                                | formas suaves hechas con la llave, en sugerencias, Puesta y vacíos (§9 nueva) |
| Densidad     | Cuentas igual (filas de 52 px); Inicio +1 bloque                  | Cuentas 9 tarjetas por pantalla, tabla opcional; display 44/48 nuevo |
| Tipografía   | mismas familias; `h2` vuelve a DM Sans (X1)                       | mismas familias; escala display más alta                            |

**Riesgos**

- A: el color de área puede leerse como estado → tonos fuera de rojo/ámbar/verde y siempre con texto (P6, P10).
- A: «Pregúntale a Nokko» repite «Agente ⌘J» → los dos abren el mismo panel; el de arriba queda con borde (X5).
- B: más lento para AE y SDR que entran muchas veces al día; reescribe §1, §2, §6 y §9 y revisa P1, P3, P9 y P12.
- B: cambia la navegación → Maga rehace el flujo antes del plan técnico; la ilustración necesita piezas propias
  (SVG o Nano Banana) y mantenimiento, y es lo que más se acerca a Clay.
- Las dos: tocan el shell y las pantallas principales a la vez; conviene construir por capas (tokens → barra →
  Inicio → listas → Puesta en marcha), con capturas en cada una.

## Validación

- Varo: direcciones-ui-amigable.html · 2 direcciones (A recomendada) · 2026-12-11

- Marcelo: elige B (D3) · 2026-12-13

- Maga: flujo propuesto · 8 pasos (antes 8) en 4 flujos, dudas 6→1 · 2026-12-13

- Varo: diseno.md · 10 estados · 2026-12-13 (DESIGN.md reescrito para B)

- Sergio: LISTA CON CONDICIONES · 2026-12-13 · plan: `specs/ui-amigable/plan-tecnico.md`
  - S1 · `src/routes/_authenticated/route.tsx` es zona de auth: el diff no toca `beforeLoad`, `errorComponent`,
    `pendingComponent` ni `ssr` (l. 62-80); la barra se extrae a `src/components/shell/`.
  - S2 · `data-tour="agent"` pasa a «Pregúntale a Nokko» en la barra y en el riel; `tour.ts` actualiza su lugar y
    `tour.test.ts` lo cubre. `data-tour="home-today"` sigue en `today-inbox.tsx`.
  - S3 · Los conteos de Inicio salen de una función pura `src/lib/home-cards.ts` (testeada) con las fuentes del plan;
    los de la cola son sub-conteos de `useDecisionQueue` (ADR-002) y con una fuente fallida no hay tarjeta que diga cero.
    Sin server function, migración ni `fetchAll` nuevos en Inicio; «sin actividad» usa `staleDeals()`.
  - S4 · Los tests de fuente que cambian (`nav`, `color-palette` CA-1, `-route-header`, `icon-rule`, `tour`) se
    reescriben al contrato nuevo con al menos las mismas aserciones; ninguno se borra, saltea ni afloja.
  - S5 · Sin dependencias nuevas; no se adopta `ui/sidebar.tsx`; ningún archivo de NUNCA aparece en los diffs.
  - S6 · `Empty` recibe la ilustración en la capa 1; Varo define el icono de cada entrada de la barra antes de la capa 2.
  - S7 · La capa 1 suma capturas de Pipeline, Estrategia y Métricas (la regla global que sale afecta 74 archivos).
  - S8 · La capa 5 no agrega llamadas de IA: la precarga sigue siendo una sola al entrar con web, más la del clic;
    `goTo`, `backToSourcesNeedsConfirm` y `openStep` (F-007) no cambian y sus tests siguen verdes sin tocarlos.
  - S9 · Antes de las tareas, la spec suma «Fuera de alcance» (FL-89, filtro en Pipeline, barra móvil) y «Riesgos y
    vuelta atrás» (revertir el PR de la capa; sin datos que deshacer).
- Elisa: `escenarios.md` · 25 escenarios (ALTA 18) · 2026-12-14
- Varo: revisión capa 1 · 10 hallazgos (aprobada con arreglos, D10) · 2026-12-14
- Varo: revisión capa 2 · 10 hallazgos (aprobada con arreglos, D12) · 2026-12-14
- Varo: revisión capa 5 · 10 hallazgos (aprobada con arreglos) · 2026-12-14

## Build capa 1 (2026-12-14, `feat/ui-b-capa1`)

Cumple CA1 y D9 (capa 1); CA6 queda pendiente de la revisión visual y del sí de Marcelo. Sin migración, sin
dependencias nuevas, sin rutas nuevas, y sin tocar archivos NUNCA (`__root.tsx`, `route.tsx`, autogenerados, `vite.config.ts`).

- **Tokens (DESIGN §4, §6):** `paper` `#faf8f4`, `paper-sunk`, `paper-edge`, `hairline(-firm)`, `area-1…4(-soft)`,
  `guide-soft`, `coral` y `--shadow-soft` en claro y oscuro, expuestos a Tailwind (`bg-area-2-soft`, `shadow-soft`…).
  Utilidades nuevas `display`, `lede`, `metric-s`. Salen la regla global `.rounded-lg.border.bg-card`, las utilidades
  sin rol (`lede-xl/l/m`, `figure`, `figure-s`, `smallcaps`, `kicker`, `note`, `evidence`, `measure-note`) y Space
  Grotesk 500/700. Los usos de esas utilidades pasan a `eyebrow`, `text-xs font-medium`, `text-xs text-ink-mid`,
  `display` (sólo landing y lede de /auth) o `page-title`.
- **Regla global de tarjetas:** 135 cadenas de clase en 78 archivos (el plan contaba 129/74 con `rounded-lg`; se suman
  las `rounded-xl … bg-card`) pasan a `rounded-2xl border bg-card shadow-soft` sin cambiar el layout.
- **Componentes:** Button píldora con altos 44/40 (`sm` 36 desde md), primaria índigo y `secondary` suave (nunca tinta
  llena); Card y Kpi/Panel radio 20 + `shadow-soft`; Input, Textarea, Select y NativeSelect radio 16; Badge índigo
  suave; ToggleGroup en píldoras (activa = índigo suave + borde índigo); Switch encendido índigo; Progress con pista
  `paper-sunk` y relleno índigo; Skeleton con los radios de §6.
- **ScreenState lento (D9, F-020):** a los 8 s de carga suma «Está tardando más de lo normal» + «Reintentar» outline
  sin sacar el esqueleto; el reloj se reinicia en cada carga y el error gana. Productos pasa a `ScreenState` (carga,
  error con Reintentar, lento).
- **Ilustraciones (D5, §9):** `src/components/illustrations/` con las 6 piezas (`dia`, `al-dia`, `cuentas`, `leads`,
  `pipeline`, `guia`), un componente `Illustration` con `format: "vacio" | "banda"` (la banda pone la composición en
  x 230–410 y recorta con `xMidYMid slice`), `IllustrationBox` con el pastel del destino, y `Empty` con prop opcional
  `illustration` (todavía sin usos: llegan en las capas 3 y 4). La curva de la llave sale de `ISOTIPO_CURVE` de
  `brand.tsx`. Ninguna pieza tiene hex, texto, degradé ni opacidad.
- **Tests (primero en rojo, 71 fallos en 7 archivos):** `illustrations.test.tsx` (sin hex, `aria-hidden`,
  `focusable`, vocabulario y una sola chispa coral), `screen-state.test.tsx` (lento con fake timers), `-products-edit`
  (carga y error), `color-palette.test.ts` reescrito (CA-1 con los valores B, CA-2 sobre los 9 fondos, CA-8 colores de
  área y coral, CA-9 hoja de estilos B), `ui-b-tokens.test.tsx`, `touch-targets` (altos nuevos) y `ui-pieces`
  (Kpi/Panel/Empty). Suite: 578 archivos, 8234 tests en verde; lint sin errores; tsc y build en verde.
- **Contraste AA** (fórmula WCAG, calculado del `styles.css` y cubierto por `color-palette.test.ts`): `ink-faint` peor
  caso 4,52 (claro, `area-3-soft`) y 4,65 (oscuro, `area-3-soft`); `ink-mid` ≥ 6,73; `ink` ≥ 12,91; área sobre su
  pastel ≥ 4,60; estados sobre `paper-edge` ≥ 4,87; coral 2,57 → sólo decorativo (test que impide `text/border/bg-coral`).
- **Capturas** (datos inventados, Supabase falso en localhost, todo pedido externo bloqueado; nada de producción ni
  login real): `docs/design/capturas/ui-b-capa1/` — Inicio, Cuentas, Pipeline, Estrategia y Métricas a 375 y 1440, claro
  y oscuro (20) + `piezas-muestra.png` y `.html` (las 6 piezas en vacío y en banda a 88/120/64 px, claro y oscuro).
- **Queda abierto:** el color de la barra del navegador (`theme-color`) sigue en `#f6f6f4` en `__root.tsx`, el
  manifiesto y `theme-toggle.tsx` porque `__root.tsx` es NUNCA; cambiarlo a `#faf8f4` pide autorización. El 404 de
  `__root.tsx` usa `font-bold` (SG 700 ya no se carga: se ve con el 600). Chips y barras de progreso hechos a mano con
  `bg-primary`/`bg-ink` en pantallas (≈ 15) siguen en tinta: son de las capas 2 y 4 (X5).

**Arreglos tras la revisión (D10, 2026-12-14, mismo PR #252):**
- V2 escala de radios remapeada en `styles.css` (sm 4, md y lg 16, xl 16, 2xl y 3xl 20): las clases viejas caen en
  un radio del sistema sin editar archivo por archivo. Tabs en píldora (lista y pestaña, activa blanca con
  `shadow-soft`). Pipeline: columna radio 20 y tarjeta de deal con la receta completa; la tarjeta de segmento de
  Métricas queda en 16 por el remapeo (sus tests la buscan por `.rounded-md`).
- V3 superficies flotantes: popover, hover-card, dialog y alert-dialog radio 20 (también en celular); dropdown,
  select, menubar y context-menu radio 16; skeleton 16; en `ui/` la única sombra es `shadow-soft` (la de arrastre de
  Pipeline también).
- V4 Kpi `compact` e `inline` en `metric-s`. V5 Checkbox marcado índigo. V6 Label en DM Sans 500 `ink-mid`, sin
  mayúsculas ni tracking.
- V7 `--illustration-base` (blanco en claro, `hairline-firm` en oscuro) como forma base; V8 «al-dia» con tres cartas
  iguales corridas 12 px a la derecha y 14 px arriba; V9 formato `cuadro` 88×88 (DESIGN §9 y piezas-muestra).
- ScreenState: el aviso «Está tardando…» va en una región `aria-live="polite"` fuera de la región `aria-busy`.
- Tests (primero en rojo, 33 fallos): `ui-b-tokens` suma la guarda de `ui/` (sin `rounded-md/lg` con borde, sin
  `shadow`, `-sm/-md/-lg/-xl`), la escala de radios, Checkbox, Label y Tabs; `illustrations` suma `cuadro`, la base y
  la geometría de «al-dia»; `screen-state` el `aria-live`; `ui-pieces` Kpi en `metric-s`. Suite: 578 archivos, 8278
  tests en verde; lint 0 errores; tsc y build verdes.
- V1 capturas rehechas con el recorrido descartado y del alto de la ventana (no página entera), mismas rutas en
  `docs/design/capturas/ui-b-capa1/`; `piezas-muestra` suma el `cuadro`. La barra superior corrida y la inferior
  flotando a 375 eran defecto de la captura de página entera: medido en el navegador, la barra superior queda en 0,0
  (375×57) y la inferior en 752–812 del viewport de 812. Densidad a 375: ninguna de las 10 pantallas scrollea de
  costado; Button `sm` sigue en 44 px en celular.

Pendiente: revisión visual (Varo/Maga) de la capa 1, revisión independiente, merge y publicación con el sí de Marcelo;
escenarios y capas 2–5.

## Build capa 2 (2026-12-14, `feat/ui-b-capa2`)

Cumple CA2 y D9 (capa 2) y D11; CA6 queda pendiente de la revisión visual (Varo/Maga), la independiente y el sí de
Marcelo. Sin migración, sin dependencias nuevas, sin rutas nuevas y sin tocar archivos NUNCA. En `route.tsx` el diff
empieza en la l. 83: `beforeLoad`, `errorComponent`, `pendingComponent` y `ssr` (l. 62-80) quedan idénticos y un test
(`-route-shell.test.ts`) los compara byte a byte.

- **`src/lib/nav.ts`:** grupos `day` / `sell` / `strategy` / `settings` (Tu día, Vender fijos; Tu estrategia plegable
  abierto; Ajustes plegable cerrado) con `defaultOpen` y `area` (1–4); las 26 entradas de §1 con `leadersOnly`,
  `advancedOnly` y `paletteOnly` intactos; `NAV_ICONS` con los 26 destinos de la tabla de Varo; plegado en
  `nokko-nav-groups-v2` vía `safe-storage` (`readOpenGroups`/`saveOpenGroups`; lo guardado en la clave vieja no
  pliega los grupos nuevos). ⌘K usa los mismos cuatro títulos.
- **`src/components/shell/sidebar.tsx` (nuevo, presentacional):** modos `full`, `rail` y `drawer`. «Pregúntale a
  Nokko ⌘J» arriba (abre el mismo panel que ⌘J, `data-tour="agent"` en barra y riel); círculo de área 28 con icono 16;
  activo = píldora blanca + `shadow-soft` + 600 + círculo lleno (`ink-reverse`) + `aria-current="page"`; barra de
  256 px sobre `paper` sin borde; riel de 64 px con tooltip (Radix ya instalado) y nombre accesible; tarjeta de
  Puesta en marcha al pie (`guide-soft`, pieza 6 en banda, «Te faltan N pasos» · «Paso N de 7 · Seguir» → `/onboarding`)
  que se desplaza junto con los grupos para no tapar la lista; D9: esqueleto mientras carga y «No pudimos cargar el
  menú.» + Reintentar (refetch de `useMe`). `ui/sidebar.tsx` no se adopta.
- **`route.tsx` (sólo Shell/TopBar/SetupPill):** sale «Agente ⌘J» de la cabecera (queda búsqueda y avisos); área de
  trabajo = panel `paper-raised` radio 20 con `shadow-soft` a 8 px del borde desde md (medido: x 256, y 8, borde
  derecho en 1432 de 1440); cajón móvil con los mismos grupos sobre `paper`; barra inferior sin cambios (P8).
  `SetupPill` pasa a `useSetupProgress` → `onboardingProgress()` en `src/lib/onboarding.ts` (D8: cuenta los 7 pasos
  de `STEP_IDS`; oculta con estrategia al 100 %, con la tarjeta ocultada o mientras no se sabe).
- **`IconText`** suma `circle="sm" | "lg"` (`ICON_CIRCLE`: 28/16 y 36/20, D11). **`tour.ts`:** el paso `agent`
  se titula «¿Dudas? Pregúntale a Nokko» y en escritorio se abre debajo, alineado al inicio (la barra está a la
  izquierda); en celular sigue sobre la barra inferior.
- **DESIGN.md:** P7 reescrito con los grupos construidos, §6 con la regla del icono en el círculo (D11), P21 «Tarea
  larga» y P22 «Cupo y pausa» nuevos en §8 (D9, desde F-016 y F-021), registro en §12.
- **Tests (primero en rojo: 27 fallos en 7 archivos + 2 archivos que no cargaban, `tour` y `sidebar`):**
  `nav.test.ts` reescrito (4 grupos, 26 entradas, etiquetas, flags, abierto/cerrado, clave v2, icono de la tabla por
  destino sin repetir, iconos de la barra inferior), `nav-wave-one` al contrato nuevo, `icon-rule` (27 iconos únicos,
  ninguno de acción, regla del círculo), `tour.test.ts` (ancla en barra y riel, fuera de la cabecera),
  `sidebar.test.tsx` (22: grupos, plegado, flags, `aria-current`, círculo, Pregúntale a Nokko, riel con tooltip,
  esqueleto, error, tarjeta, cajón), `onboarding-progress.test.ts`, `-route-shell.test.ts`, `touch-targets` y
  `flujos-menores-links` apuntan a `sidebar.tsx`. Suite: 581 archivos, 8322 tests en verde; lint 0 errores; tsc y
  build verdes.
- **Capturas** (`docs/design/capturas/ui-b-capa2/`, 14; modo demo local con datos inventados, todo pedido fuera de
  localhost bloqueado, recorrido descartado, alto de la ventana; el banner «Modo demo local» se oculta con CSS en la
  captura porque no es parte del producto): `inicio-barra-1440`, `inicio-riel-1440` (tooltip «Leads»),
  `plegados-1440`, `cajon-375`, `inferior-375`, en claro y oscuro; `barra-cargando-1440` y `barra-error-1440` en
  claro y oscuro con un arnés temporal (no commiteado) que monta la barra real en ese estado junto al `ScreenState`.
- **Quedaba abierto (para Varo), resuelto en D12:** scroll sin pista (V2), conteo del riel sin píldora (V4), activo
  poco visible en oscuro (V1). Sigue abierto: `theme-color` en `__root.tsx` (NUNCA) y el isotipo del riel (X10).

**Arreglos tras la revisión (D12, 2026-12-14, mismo PR #253):**
- `nav.ts`: `groupOpen` (lo guardado manda; sin nada guardado se abre en sus pantallas o toma su valor por defecto) y
  `openOnArrival` (el shell lo aplica al cambiar de ruta y sólo guarda si cambió). `onboardingProgress` pasa por
  `showRoadmapCard` y limita el paso a 6 de 7.
- `sidebar.tsx`: el riel lista todo; píldora con borde (transparente en reposo, `hairline` activa); `pl-[7px]` + borde
  de 1 px dejan el círculo en x 20, igual que el título de grupo y el selector (medido en el navegador); desvanecido por
  máscara con `data-scroll-fade` (ResizeObserver + scroll) en barra, riel y cajón; conteo en Badge y en píldora
  `bg-accent-brand` (el índigo del botón principal) con `ring-2 ring-paper`, tope 99+; esqueleto con la geometría real; tarjeta con banda `h-16` y
  `Milestone` en `text-ink`. `org-switcher.tsx` según V3 (en el cajón, `pt-2`).
- Tests primero (16 en rojo): `sidebar.test.tsx` (riel con grupos plegados, plegar con la ruta adentro, borde activo,
  conteo 99+ en barra y riel, eje de 20 px, desvanecido, esqueleto 40 + 2, tarjeta), `nav.test.ts` (`groupOpen`,
  `openOnArrival`), `onboarding-progress.test.ts` (sin sesión, nunca 7 de 7) y `org-switcher.test.tsx` (nuevo).
  Suite: 582 archivos, 8337 tests en verde; lint 0 errores; tsc y build verdes. `route.tsx` l. 62-80 sigue idéntico.
  El rol de cada empresa sigue en la lista del selector; la actual lleva `Check` índigo con «Actual» para lectores.
- Capturas rehechas (mismas 14) + `inicio-barra-1024-claro.png` (a 1024 la barra sigue completa: 256 px + panel de
  760, sin scroll lateral). En el modo demo no hay sesión de puesta en marcha, así que la tarjeta del pie no aparece
  (R4); queda cubierta por los tests.

## Build capa 3 (2026-12-14, `feat/ui-b-capa3`)

Cumple CA3 (E2–E5) y D13; CA6 queda pendiente de la revisión visual (Varo/Maga), la independiente y el sí de Marcelo.
Sin migración, sin dependencias nuevas, sin rutas ni server functions nuevas y sin tocar archivos NUNCA ni `route.tsx`.

- **`home.tsx`:** saludo `lede` → h1 `display` «¿Qué movemos hoy?» → AskNokko → hasta 4 tarjetas → «Mientras tanto»
  (`head` + línea-conclusión de `homeHeadline` en `lede`, sólo con dato, P1 + lista «Hoy» con `data-tour="home-today"`).
  Salen `NowCard`, `RoadmapCard` («Completar con IA», «Hazme las preguntas», «Ocultar»), la franja de tres cifras y
  «+ Nuevo deal»: una sola acción principal, el campo (X13). Ancho 900 px y `pt-14` desde md (DESIGN §5).
- **`src/lib/home-cards.ts` (puro):** `homeRole` (Owner/Sales Leader = líder; SDR; el resto como AE), `homeCards` y
  `homeUpToDate`, con las fuentes de la tabla del plan: cola (`queueCount` sobre sub-listas: prioridad 1, `approval`,
  el resto), `homeScope` (riesgo), `staleDeals()` con `useStaleSettings` (nunca 14 fijo), `incompleteAccount` de
  `src/lib/account-filters.ts` (nuevo; `parallel.tsx` usa la misma regla), `onboardingProgress` («te faltan N de 7»,
  pasos cerrados, el mismo número que la barra, D13), `leadsQuery` (sólo SDR: abierto, propio o sin dueño y sin
  `readQualification`), respuestas (null = sin buzón = sin tarjeta) y tareas. Órdenes: líder urgente · riesgo ·
  cuentas · estrategia · aprobaciones; AE próxima reunión o tarea · sin actividad · respuestas · sugerencias; SDR
  leads · respuestas · tareas de hoy · sugerencias. Fuente desconocida o con error = sin tarjeta; con `queue.failed`
  no hay ninguna tarjeta de la cola; cuentas en el tope de 1 000 filas = sin tarjeta (no se cuenta una lista cortada).
  Empresa nueva (líder sin sesión de puesta en marcha, sin cuentas ni deals) = sólo «Empieza tu puesta en marcha»; sin
  empresa = sólo «Crea tu empresa» (abre `OrgCreateForm`). «Estás al día» sólo con todas las fuentes del rol leídas.
- **Tarjeta (`home/home-cards.tsx`):** sólo navega (`/inbox?item=`, `/deals?deal=`, `/accounts?filtro=sin-completar`,
  `/accounts/$id`, `/onboarding`, `/replies`, `/leads`, `#hoy`); radio 20 + `shadow-soft`; banda de 88 px sobre el
  pastel del destino desde md; en celular lista vertical con el `cuadro` 88×88 a la izquierda. **Desvío:** 2 columnas
  en md y 4 desde lg (a 768 con la barra de 256 cada tarjeta quedaba en ~95 px); a 1440 son 4 (medido: 193 px cada una).
- **AskNokko (`home/ask-nokko.tsx`):** ↵ → `useAgent().open({ prompt, fresh: true })` y el campo se vacía (E-3.9);
  ⇧↵ salto; IME no envía; vacío = Enviar apagado; foco al entrar sólo desde 768 px; «Nada sale sin tu permiso» debajo
  (P13, con los dominios excluidos sólo en demo). IA en pausa (`orchestratorStatus().ai.paused`) = campo apagado +
  «Ver el tope» → `/integrations#tope-ia` (Owner, FL-84) o «Pídele al Owner que lo revise.» (FL-85, ahora en
  `budget-copy.ts`); las tarjetas siguen.
- **«Hoy»:** filas `paper-edge` radio 16 con círculo de área de 36 px (`CalendarDays` reunión `area-2`, `ListTodo`
  tarea `area-1`, el icono de Respuestas `area-2`); `QueueSummary`, `StrategyWeekLine` y `BudgetPauseLine` en la misma
  fila suave (sin filete de tinta). Chip «30 min» activo en píldora índigo suave (X5). `useTodayTasks`/`useHomeReplies`
  pasan a `src/hooks/use-home-today.ts` y los comparten la lista y las tarjetas (una consulta).
- **`homeQuery`:** sólo columnas nuevas (deals `segment_id,closed_at,created_at,updated_at`; meetings
  `created_by,deal_id`; accounts `industry,size,country,owner_id`), sin `fetchAll`; un error de lectura ahora es error
  de la consulta (antes daba una lista vacía, que habría dicho «al día» o «empresa nueva» sin datos).
- **`/accounts`:** `validateSearch` acepta `?filtro=mias|atencion|sin-completar` (opcional, desconocido = nada). **El
  filtrado lo aplica la capa 4** (píldoras): hasta entonces la tarjeta «Completa N cuentas» abre Cuentas sin filtrar.
- **Borrados:** `home/guide-card.tsx` y `onboarding/home-card.tsx` (nadie más los usaba) con `home-card.test.tsx`; el
  test de `guide.test.ts` que leía el código de `guide-card.tsx` se va con él (`searchedFromJobs` sigue cubierto).
  El texto de la guía demo ya no nombra la tarjeta «Ahora».
- **Tests (primero en rojo: 3 archivos que no cargaban + 11 fallos):** `home-cards.test.ts` (31: por rol Owner, Sales
  Leader, AE, SDR; empresa nueva; sin empresa; 0 tarjetas; cola fallida; nunca 0; tope de filas; destinos y piezas),
  `ask-nokko.test.tsx` (8: ↵, ⇧↵, IME, vacío, foco escritorio/celular, pausa FL-84/FL-85), `-home.test.tsx` (13:
  composición, X13, AE, al día, cola fallida, empresa nueva, sin empresa, pausa Owner/AE, guardas de fuente),
  `today-inbox.test.tsx` (ancla `home-today` y filas B, chip X5), y reescritos al contrato nuevo
  `metrics-no-storage` (Inicio con el storage roto), `decision-queue-guards` y `flujos-menores-links` (apuntan a
  `home-cards`). Suite: 584 archivos, 8393 tests en verde; lint 0 errores; tsc y build verdes.
- **Capturas** (`docs/design/capturas/ui-b-capa3/`, 20; modo demo local con datos inventados, arnés temporal no
  commiteado para rol, escenario e IA en pausa; recorrido demo descartado, banner demo oculto, alto de ventana):
  `owner`, `ae`, `nueva`, `cero` y `pausa` a 375 y 1440, en `light` y `dark`. Verificado por DOM: Owner 4 (2 urgentes ·
  1 en riesgo · 5 cuentas · te faltan 3 de 7), AE 4 (próxima reunión · 2 sin actividad · 3 respuestas · 5
  sugerencias), empresa nueva 1, cero = «Estás al día», pausa = campo apagado + «Ver el tope» con las 4 tarjetas; sin
  scroll lateral a 375.
- **Queda abierto:** el filtro de Cuentas (capa 4); E-3.9 (F5/atrás sin reenviar) y E-3.10 (que no cobra) se prueban a
  mano en la preview.

### Arreglos de capa 3 (D15, 2026-12-14, mismo PR #255)

- **R1** `stale()` corre `staleDeals()` sobre todos los deals de la empresa y después se queda con `owner_id` = yo: el
  umbral sale del ciclo real de la empresa, como en Pipeline. **R2** `homeQuery` lee deals y cuentas con
  `.limit(READ_CAP)`; con deals en el tope no hay tarjeta de riesgo, sin actividad ni «al día» del AE. **R3**
  `useNextMeeting` (en `use-home-today.ts`) hace dos lecturas ya filtradas (`created_by` = yo · `deals!inner` con
  `deals.owner_id` = yo, desde ahora, `limit(1)`) y se queda con la más cercana; `homeQuery` ya no alimenta la
  tarjeta. **R4/R5** `useLeadsToQualify`: `count` con `head` de `leads` propios, abiertos y `qualification is null`; sale
  `leadsQuery` de Inicio. **R6** las tarjetas esperan cada fuente del rol (`isLoading`; una lectura apagada no deja el
  esqueleto); `useStaleSettings` devuelve `segmentsFailed` y entonces no hay número de «Retoma tus deals». **R7**
  `localDay()` en `today-inbox.ts`: «Hoy», «vence hoy» y las reuniones de hoy usan el día local.
- **V1–V4** banda con filete desde md, `al-dia` de dos cartas, texto arriba, columnas desde lg = número de tarjetas y
  una sola tarjeta horizontal con el cuadro (medido en DOM: Owner/AE `lg:grid-cols-4`, empresa nueva `md:grid-cols-1`
  + `md:flex-row`). `piezas-muestra.html/png` de capa 1 actualizado. **V5** «Hoy» sin filas y con la cola leída y vacía
  = una línea `text-meta` sin chips (empresa nueva). **V6** `StrategyWeekLine` con `isLoading` y `retry: false`: en las
  capturas de líder quedaba el esqueleto mientras reintentaba (3 reintentos ≈ 7 s); ahora una lectura fallida lo oculta
  enseguida. **V7** sin punto. **V8** `aiResumeLine()` (mes UTC siguiente, como `ai-budget.ts`) sólo con pausa por tope
  existente; además «IA en pausa» en Inicio ahora exige `paused && !readFailed`: un gasto que no se pudo leer no dice
  «se alcanzó el tope» (el servidor sigue frenando la IA automática por su cuenta). **V9** `dark:disabled:bg-paper-edge`
  en default, destructive y outline (`ink-faint` sobre `paper-edge` oscuro 5,15:1). **V10** la fila de la cola dice
  «Espera tu decisión» + lo más urgente, sin cifra ni «Al menos».
- **Tests (primero en rojo, commit 04887edc):** 34 fallos nuevos en `home-cards`, `today-inbox`, `use-home-today`
  (nuevo, Supabase falso que aplica los filtros), `queue-summary`, `ask-nokko`, `today-inbox.test.tsx`, `budget-copy`,
  `ui-b-tokens`, `-home` (R6, V1, V3, V4, V8) más `illustrations` (V2) y `strategy-week-line` (V6). `metrics-no-storage`
  suma una decisión en espera para seguir viendo los chips (V5). Suite: 585 archivos, 8416 tests en verde.
- **Capturas** recapturadas las 20 (`docs/design/capturas/ui-b-capa3/`, mismo arnés temporal no commiteado). En las de
  pausa no aparece «Se reanuda…» porque en modo demo no hay dato del tope (correcto según V8).

## Build capa 4 (2026-12-14, `feat/ui-b-capa4`)

Cumple CA4 (E6, E7) y D13; CA6 queda pendiente de la revisión visual (Varo/Maga), la independiente y el sí de Marcelo.
Sin migración, sin dependencias, rutas ni server functions nuevas y sin tocar archivos NUNCA, `route.tsx` ni onboarding.

- **Cuentas (`accounts.index.tsx`):** h1 «Tus cuentas» + la conclusión en `lede` (`Page` suma la prop `lede`), sin eyebrow.
  Cabecera P12: «Más acciones» (ghost: Reparto para leaders, Completar cuentas, Importar CSV) · «Buscar empresas de tu
  ICP» (outline) · «Nueva cuenta» (primaria, sin «+»). `EnrichTableButton` acepta `open`/`onOpenChange`.
- **Píldoras** Todas · Mías · Necesitan atención · Sin completar con conteo sobre todas las cuentas (`radiogroup`), en
  `?filtro=`; reglas puras en `src/lib/account-filters.ts`. Sin `?filtro=`, AE y SDR con ≥ 1 cuenta propia abren en
  «Mías» y el resto en «Todas»; por eso la URL admite además `todas` (elegirla por encima del rol). Valor desconocido =
  Todas. Orden: salud roja primero y después puntuación (el interruptor «Por puntuación» sigue: apagado, por nombre).
- **Tarjetas | Tabla (P19):** `src/hooks/use-screen-view.ts`, clave `nokko-view:accounts:<userId>` vía `safe-storage`,
  leída en un efecto; desconocido = tarjetas. En < md siempre tarjetas, sin control de vista ni selección. La selección
  (y su barra con Exportar CSV) vive sólo en Tabla y se limpia al salir.
- **Lote y permisos (D13):** hoy no existe borrado en lote en Cuentas (la barra sólo exporta CSV), aunque FL-111 y E-4.5
  lo nombran. No se agregó ninguno: cambiaría permisos y borraría datos (D7).
- **Vacíos:** pieza `cuentas`, `leads`, `pipeline` y `al-dia`, con `data-illustration` en `IllustrationBox`. Cuentas,
  Leads y Pipeline vacíos muestran sólo el vacío (sin cifras en cero) y la única primaria está en él; en Leads «+ Nuevo
  lead» de la cabecera pasa a outline. Filtro o búsqueda sin resultados = línea quieta. Pipeline no dice «no hay deals»
  con la lectura pendiente o fallida.
- **Copy:** «ACCIONES» y «MOVER A…» → «Más acciones» (`quick-actions.tsx`, `move-menu.tsx`, que también usan Leads y
  Personas); el menú de Pipeline sigue titulado «Mover a…».
- **Métricas:** la cifra «comprometido vs real» va en `metric-s` y sólo puede cortar entre los dos importes.
- **Tests (primero en rojo: 37 fallos en 7 archivos):** `account-filters.test.ts`, `-accounts-cards.test.tsx`,
  `-list-empties.test.tsx`, `list-copy.test.ts`, `metrics/forecast-figure.test.tsx`; sumas en `queue-view.test.tsx` y
  `board-move.test.tsx`. `-accounts-states.test.tsx` cambia dos cosas sin aflojar: el nombre del botón (sin «+») y un
  stub de `useSearch`. Suite: 595 archivos, 8525 tests en verde; lint 0 errores; tsc y build verdes.
- **Capturas** (`docs/design/capturas/ui-b-capa4/`, 26, claro y oscuro; modo demo local con datos inventados y arnés
  temporal no commiteado; pedidos fuera de localhost bloqueados, banner demo oculto, alto de ventana): Cuentas en
  Tarjetas a 1440 y 375, Tabla a 1440 y tras recargar, «Mías» con 0, y los 4 vacíos a 375 y 1440.
- **Queda a mano:** E-4.5 como AE en la preview; la cifra de Métricas con importes reales; el diálogo «Completar
  cuentas» abierto desde «Más acciones» (no se ejecutó: gasta crédito).

### Arreglos de capa 4 (D17, 2026-12-14; revisión independiente + Varo)

- **R1:** `accountsQuery` devuelve `{ rows, truncated }`; con la lista cortada en `FETCH_ALL_MAX` (20.000) la conclusión
  dice «Mostramos las primeras 20.000 cuentas: los totales y los filtros solo cuentan esas.»
- **R2:** esqueleto hasta tener cuentas y `me` (sin saltar de «Todas» a «Mías»).
- **R3:** búsqueda sin resultados con píldora ≠ Todas: avisa que el filtro puede estar ocultándola y ofrece «Buscar en
  Todas».
- **R4:** `useMobileState()` (boolean o sin resolver): la tabla y el control de vista sólo se pintan con «no es celular»
  resuelto.
- **R7:** «Más acciones» de cada fila lleva `aria-label` con el nombre (cuenta, lead o persona).
- **V1:** en < md, «Nueva cuenta» a la izquierda y «Más acciones» a la derecha en un renglón, con «Buscar empresas de tu
  ICP» dentro del menú (`IcpCompaniesButton` acepta `open`/`onOpenChange`/`hideTrigger`). Regla en DESIGN P12.
- **V2, V4:** «Tus sugerencias», «Tus leads» y «Tu pipeline» sin rótulo encima; «Estás al día» sólo en el vacío.
- **V3:** la puntuación en Tabla es cifra tabular sin etiqueta (`ScoreBadge` sigue en el resto de la app).
- **V5–V7:** «Nuevo deal»/«Nuevo lead» con icono `Plus` en lugar del «+» de texto, texto nuevo del vacío de Leads,
  botones del vacío de Sugerencias en tamaño por defecto y «Elige «Todas»» sin filete.
- **Tests (primero en rojo: 25 fallos):** se suma `quick-actions.test.tsx`; los que nombraban «+ Nuevo deal/lead» sólo
  cambian el nombre del botón. Suite: 596 archivos, 8542 tests en verde; lint 0 errores; tsc y build verdes.
- **Capturas:** 28 (se agrega «Mías» con 0 a 375), mismas condiciones; ninguna con scroll lateral.
- **Fuera (después de B):** P12 en Pipeline/Leads, pestañas de Sugerencias, tira de flujo en celular y R5 (límite de 300
  en «Completar cuentas»).

## Build capa 5 (2026-12-14, `feat/ui-b-capa5`)

Cumple CA5 (E8, E9) con S8; CA6 queda pendiente de la revisión visual (Varo/Maga), la independiente y el sí de
Marcelo. Sin migración, sin dependencias nuevas, sin rutas ni server functions nuevas, sin tocar archivos NUNCA,
`route.tsx` ni `page.tsx` (la capa 4 corre en paralelo). `goTo`, `backToSourcesNeedsConfirm`, `openStep` y
`stepReachable` quedan idénticos; los tests de F-007 de `-onboarding.test.tsx` siguen verdes sin editarlos.

- **`src/lib/onboarding-basics.ts` (puro):** `firstUnanswered(basics)` → `maturity` sin madurez, después la primera
  respuesta con menos de 3 letras (la regla de `basicsComplete`), y `summary` con las tres; `previousView` (Atrás;
  la madurez no tiene) y `basicsMeta` («Lo básico · para empezar», «pregunta N de 3», «tus respuestas»: sólo cuentan
  las tres preguntas). Retomar no pide dato nuevo: se deriva de `basics` (E-5.5).
- **`onboarding/basics-step.tsx` (reescrito, P20):** P1 «¿Dónde estás hoy?» en tarjetas radio 20 que guardan y avanzan
  solas tras el ✓ de 150 ms (al instante con «reducir movimiento»); P2–P4 con un campo radio 16, «Con una frase
  basta.», Continuar primaria y Atrás fantasma (no en P1); lo respondido queda como línea ✓ + respuesta + «Cambiar»;
  «¿Está bien así?» con las tres respuestas en filas y «Sí, seguir» única primaria (cierra el paso: `step: depth`).
  Se guarda al Continuar, al salir del campo y al elegir madurez; el paso sólo cambia con «Sí, seguir», así «te
  faltan N de 7» sigue contando pasos cerrados, igual que Inicio y la barra (D13). Línea fija «Se guarda solo. Puedes
  seguir después.».
- **Tarjeta de lectura** (`area-1-soft`, radio 20, debajo de P2–P4): con web, «Leer mi web» (dominio sin `https://`)
  precarga y salta a «¿Está bien así?» o a lo que no pudo responder; un fallo dice `errorText()` en `role="alert"`, el
  botón pasa a «Reintentar» y lo escrito queda. Con «Documentado», su material («Leer mi material») y «Subir mis
  archivos» (FL-33, el `onDocsFirst` de siempre). **S8:** la precarga sigue siendo una sola al entrar con web y sin
  respuestas, más una por clic; el resumen y los pasos 2–7 no leen nada.
- **Nuevos:** `question-step.tsx` (h1 `display` con `tabIndex=-1`, foco al h1 al llegar desde otra pregunta y nunca al
  entrar; entrada desde la derecha o la izquierda en 200 ms, todo bajo `motion-safe:`), `answer-summary.tsx`
  (`AnswerLines` ✓ y `AnswerSummary`, nunca edición en el resumen), `frame.tsx` (`StepBar` de 7 segmentos píldora de
  6 px, índigo hecho y actual, `paper-sunk` el resto, `aria-current="step"`, alto táctil 44 px en celular; `StepPiece`
  = `guia` en banda 96/120 px sobre `guide-soft`; `OnboardingFrame` con «Seguir después» → `/home`), `step-labels.ts` y
  `src/lib/reduced-motion.ts`. Pasos 2–7: mismo contenido, con «Paso N de 7 · Nombre», la pieza y su título.
  `OnboardingViews` en píldoras (activa índigo suave + borde índigo).
- **Tests (primero en rojo, commit 5608276a: 31 fallos en 4 archivos):** `onboarding-basics.test.ts` (+5:
  `firstUnanswered`, Atrás, meta, pureza), `basics-step.test.tsx` reescrito al contrato P20 conservando CA1–CA4 de
  onboarding-v3 (madurez que avanza, ✓ 150 ms, foco al h1, sin robar foco al entrar, clases sólo `motion-safe:`,
  reducir movimiento sin temporizador, Cambiar, guardado, retomar, E-5.3 con conteo de llamadas de IA = 2, E-5.4
  fallo/reintento y sin web, resumen sin campos) y `-onboarding-frame.test.tsx` (nuevo: barra de 7 con `canOpen`,
  marco de pasos 2–7, h1 único en P20, «te faltan» coherente con Inicio, E-5.7 recarga sin volver al resumen ni leer
  la web, una sola llamada al entrar). En `-onboarding.test.tsx` cambia **una** aserción que no es de F-007 (CA1 de
  onboarding-v3: buscaba el rótulo «1. ¿Qué vendes?», que ya no existe porque P20 abre en la madurez; ahora exige el h1
  «¿Dónde estás hoy?» y sigue exigiendo «3. Tus fuentes» deshabilitado). `icon-rule`: el ✓ va con `IconText`. Suite:
  591 archivos, 8530 tests en verde (un timeout de `server-title-log-scan` bajo carga, verde al correrlo solo); lint
  0 errores; tsc y build verdes.
- **Capturas** (`docs/design/capturas/ui-b-capa5/`, 18; modo demo local con datos inventados, todo pedido fuera de
  localhost bloqueado, recorrido descartado, banner demo oculto, alto de la ventana; arnés temporal no commiteado con
  sesión en memoria y precarga falsa, sin IA): `madurez`, `pregunta2` (P2 con la 1 respondida, ✓ + Cambiar),
  `esta-bien` (tras «Leer mi web») y `paso3` (Tus fuentes con el marco) a 375 y 1440 en `light` y `dark`, más
  `pregunta2-reducir-movimiento-375-light/dark`. Verificado por DOM: 7 segmentos, un solo h1 (32 px en celular, 44 en
  escritorio), columna de 640 px desde md, Continuar y Atrás de 44 px en celular, sin scroll lateral a 375.
- **Queda abierto (producto):** ~~sale el campo «Web de tu empresa (opcional)»~~ → resuelto en D18 (vuelve, ver
  arreglos). «Subir mis archivos» sólo para «Documentado» porque `stepReachable` (sin cambios) no abre «Tus fuentes»
  sin las tres respuestas para el resto.

### Arreglos de capa 5 (D18 + revisión independiente + Varo, 2026-12-14, mismo PR #257)

Commits nuevos sobre `feat/ui-b-capa5`, tests primero (commit c3207420: 23 fallos en 3 archivos). S8 sigue: una
precarga al entrar con web + una por clic. `goTo`, `backToSourcesNeedsConfirm` y `openStep` (F-007) sin tocar, y sus
tests sin editar.

- **R1** lo escrito se guarda solo 800 ms después de la última tecla (`SAVE_MS`), además de al salir del campo y al
  Continuar; salir de la página con una tecla pendiente la guarda al momento. F5 o cerrar la pestaña pierden ≤ 800 ms.
- **R2** la precarga al entrar con web corre una vez por empresa: se marca `basics.autoRead = true` (dentro del jsonb
  `basics`, sin migración) antes de pedirla, así remontar «Lo básico» (otro paso y vuelta, recarga) no vuelve a leer.
  Un fallo al entrar ya no es silencioso: la tarjeta dice por qué y ofrece «Reintentar».
- **R3** `pickMaturity` limpia el temporizador anterior y decide el destino al dispararse (si la lectura llega en esos
  150 ms, va a «¿Está bien así?»).
- **R4** guardados en fila: uno a la vez; mientras uno está afuera sólo espera el más nuevo y los viejos se descartan
  (gana el último).
- **R5 + V4** la tarjeta de lectura va debajo de Continuar/Atrás y antes de las líneas ✓, y sólo mientras falte alguna
  respuesta (en «Cambiar» con las tres completas no aparece).
- **R6** la pregunta actual va en la URL (`/onboarding?q=buyer`, `validateSearch` en la ruta, hook
  `use-basics-view.ts`): atrás/adelante del navegador mueven entre preguntas. Una `q` sólo vale si no salta más allá
  de la primera sin responder; si no, recarga en `firstUnanswered`. «Sí, seguir» borra la `q` (replace).
- **R7** renombrado el test CA1 de `-onboarding.test.tsx` («…opens «Lo básico» on its first question, the maturity»);
  el h1 del marco de los pasos 2–7 recibe el foco al cambiar de paso (nunca al entrar en la página).
- **D18** sin web de empresa, la tarjeta «¿Prefieres que Nokko lo lea?» trae el campo «Web de tu empresa (opcional)»
  (radio 16) y «Leer mi web» outline en la misma fila desde md, apilados en celular. Owner: se guarda en la empresa
  (`use-company-website.ts`, mismo update que Empresa, invalida `me` y `org-settings`) y se lee; otro rol: sólo se lee.
- **V1** el selector de vistas sale de arriba: al pie, «Prefiero otra forma» (→ `/onboarding/completar`) junto a
  «Seguir después» (→ Inicio), en todos los anchos; de la barra a la línea meta 12 px. Regla en DESIGN P20.
- **V2** pasos 2–7 en el mismo eje que el paso 1: eyebrow, barra, meta, pieza, h1 y lede en la columna centrada de
  640 px; el contenido centrado debajo (hasta `max-w-5xl`). En «Tus fuentes», desde xl el formulario va en la columna
  y el aside arranca a la altura de la pieza (`SourcesStep` recibe `layout`; por defecto, la grilla de siempre).
- **V3** barra en oscuro: segmento pendiente `hairline-firm` (DESIGN §4 y P20).
- **V5** el resumen nombra la fuente real: «Las leímos de <dominio>. Cambia lo que no esté bien.» o «…de tu
  material.» (`basics.prefilledFrom`, `summaryLede`).
- **V6** Continuar y «Sí, seguir» sin icono; Atrás conserva la flecha a la izquierda.
- **V7** pasos 2–7: h1 + `lede` con el mismo espacio que el paso 1 (Profundidad: «Elige cuánto lee Nokko antes de
  proponerte tu estrategia.»; Tus fuentes: la pista de la madurez, que deja de ir dentro del formulario).
- **Chequeos:** suite completa 591 archivos, 8558 tests en verde; lint 0 errores; tsc y build verdes.
- **Capturas** (rehechas, `docs/design/capturas/ui-b-capa5/`, 22 = las 18 + `tarjeta-web` a 375 y 1440 en claro y
  oscuro; mismo modo demo con arnés temporal no commiteado, sin IA ni pedidos fuera de localhost). Verificado por DOM:
  sin selector de vistas arriba, «Prefiero otra forma» + «Seguir después» al pie, barra→meta 12 px, columna de 640 px
  centrada (x = 524 a 1440) igual en el paso 1 y el 3, aside de «Tus fuentes» a la altura de la pieza a 1440 (209 px
  ambos), segmento pendiente en oscuro `#3b404b` (`hairline-firm`), `?q=summary` tras «Leer mi web», sin scroll
  lateral a 375.
- **Fuera (después de B):** V8 campo de archivos nativo, V9 aside del paso 3 («Coste»→«Costo», alineación), V10 h1 de
  pasos 2–7.

## Build retoques (2026-12-14, `feat/ui-b-retoques`)

Cumple D19 salvo lo que queda abajo. Sin migración, dependencias, rutas ni server functions nuevas, sin tocar archivos
NUNCA, `route.tsx`, sesión ni lo que toca avisos-cupo (Leads, `alert.tsx`, `home-cards.ts`, `components/home/`). F-007
y sus tests sin cambios.

- **Pipeline (P12):** «Más acciones» (fantasma) + «Nuevo deal». «Umbral de enfriado», «Etapas» y «Conectar leads
  reales» viven en el menú; en < md un renglón (primaria a la izquierda). `StaleSettings` y `StageSettings` aceptan
  `open`/`onOpenChange`.
- **Sugerencias (X9):** «Para mí | Equipo» son píldoras con `aria-pressed` (`ToggleGroup type="multiple"` con un solo
  valor, `role="group"`), no pestañas.
- **Celular:** la tira «Leads → Cuentas → Pipeline → Métricas» y su línea van debajo del contenido en < md (en `Page`;
  vale también para Leads y Métricas).
- **Completar cuentas:** lee todas las cuentas con `fetchAll` (antes las 300 más nuevas), primero las incompletas; si la
  lectura se corta en 20.000 lo dice; mientras carga o si falla no muestra «0 sin completar». El tope de 25 y la
  confirmación de gasto no cambian.
- **Puesta en marcha:** control de archivos propio («Elegir archivos» + nombres), «Costo», en cada fila del aside el
  nombre ocupa todo el ancho y debajo van el estado y «Quitar» (el aside mide 188 px a 1440). El h1 nombra el paso («¿Cuánto
  quieres que lea Nokko?», «Dale tus fuentes a Nokko», «Tus líneas de negocio», «Revisa tu propuesta», «El pipeline que
  necesitas») y la conclusión de la revisión y del pipeline pasa al `lede` (P1). La Lectura ya se nombraba sola.
- **Marca (X10):** la llave del lockup y del isotipo en el mismo índigo (`accent-brand`).
- **`guide-soft` oscuro:** `#301f14` → `#2a221d`; AA: `ink-faint` 4,93 · `ink-mid` 7,16 · `ink` 13,68.
- **Tests (rojo primero):** `-deals-header`, `-inbox-pills`, `page-flow`, `parallel-enrich`, `sources-control`, `brand`.
  Al contrato nuevo, sin aflojar: h1 en `-onboarding-frame` y `pipeline.test`, color en `color-palette`, y los nombres
  de archivo de `sources*.test` se buscan dentro de la lista. Suite: 603 archivos, 8632 tests; lint 0 errores; tsc y
  build verdes.
- **Capturas** (`docs/design/capturas/ui-b-retoques/`, 40; modo demo local, datos inventados, pedidos fuera de
  localhost bloqueados, arnés temporal no commiteado).
- **Revisión independiente (2026-12-14):** «Completar cuentas» dibuja sólo las incompletas, hasta 200 + «y N más» (el
  conteo sigue siendo el total); la selección se olvida al cerrar; `lede` del paso de profundidad en una frase; el marco
  real en `-onboarding-frame` cubre diagnosis, blocks y roadmap. Los hallazgos 5 y 6 eran preferencias y no se hacen.
- **Revisión de Varo (V1–V10, 2026-12-14):** la Lectura usa la columna de 640 px, barra índigo sobre pista y punto +
  palabra por fuente (V1, V2); en «Tus fuentes» la web se ve como dominio con globo, nombres en un renglón con `title`,
  costo en un tamaño y «pendiente»/«lista» con punto de color (V3, V4); «Elegir archivos» y Drive iguales, en un renglón
  desde md (V5); el titular de Pipeline dice «ninguno vencido ni enfriado», porque las tarjetas pueden mostrar Atención
  (V6); el diálogo de Completar abre en la primera casilla, deja aire a la X, corta dominios y desvanece la lista
  (`hooks/use-list-fade`, compartido con la barra) (V7); «Más acciones» de Pipeline y Cuentas con `ChevronDown` (V9);
  «2 meses» no se parte (V10). Capturas rehechas (40), con la píldora «Sin completar» y los estados de carga (V8). Sin
  hacer: logo del riel (decide Marcelo). Suite: 604 archivos, 8654 tests; lint 0 errores; tsc y build verdes.
- **Re-revisión de Varo (N1–N7, 2026-12-14):** la barra de la Lectura dice «Parte 2 de 3» y «Paso» queda sólo para los
  pasos de la puesta en marcha (cambia el texto de D4/CA5 de `specs/onboarding-v3`) (N1); la web se ve igual en la
  Lectura y en el paso 3 (N2); «Completar cuentas» carga con la forma del renglón de elegidas y de las filas (N3);
  «Nuevo deal» va sin icono, como «Nueva cuenta» (reemplaza el `Plus` de V5–V7 para ese botón; «Nuevo lead» no se tocó)
  (N4); mientras Cuentas carga se ven las píldoras sin conteo y deshabilitadas (N5); «Quitar» llega al borde del aside
  (N6); el diálogo sólo le saca el foco a la X cuando llega la lista (N7). Capturas rehechas (40). Suite: 604 archivos,
  8659 tests; lint 0 errores; tsc y build verdes.
- **Logo del riel (Marcelo, 2026-12-14):** sin placa: la llave (`Brace`) en tinta con la curva índigo, como el lockup
  de la barra. Ya no queda pendiente.
- **Pendiente (N8):** `useGrouping` en `useCurrency` (helper compartido: va aparte).
- **Queda:** la cabecera de Leads (P12) y los h2 de Entrada de leads, en otra pasada (avisos-cupo); el Button
  deshabilitado en oscuro que D19 pedía revisar (no estaba en este brief); prueba a mano en la preview y publicar
  (Marcelo autorizó el merge de #261 el 2026-12-14).

## Build cabecera de Leads (2026-12-14, `feat/leads-header-p12`)

Cierra lo que quedaba de D19 en Leads (P12). Sin migración, dependencias ni rutas nuevas; sin tocar avisos de cupo,
la lógica de calificar ni archivos NUNCA.

- **Cabecera:** «Más acciones» (fantasma) + un outline + «Nuevo lead». El outline es «Calificar con IA» mientras hay
  leads sin calificar (o la corrida está en marcha) y «Subir CSV» cuando no (decisión del orquestador, 2026-12-14:
  respeta `specs/avisos-cupo` y acota P-016). El otro va al menú. «Ajustes de leads» desaparece: «Entrada de leads»,
  «Pesos de la calificación», «Plazos por etapa» y «Completar solo» viven en el menú.
- **< md:** un renglón, «Nuevo lead» a la izquierda y «Más acciones» a la derecha; el outline entra al menú. La línea
  de los 25 sigue debajo de las acciones.
- **Retoques de la revisión (2026-12-14):** en < md «Calificar con IA» es el primer ítem del menú mientras haya leads
  sin calificar; los botones de la cabecera van sin icono («Nuevo lead» sin `Plus`, reemplaza V5–V7; «Subir CSV» lo
  conserva sólo en el vacío); «Completar solo» deshabilitado escribe quién puede cambiarlo.
- **Sin leads:** el menú no ofrece subir ni calificar; la primaria sigue en el vacío.
- **Entrada de leads:** los tres `h2` usan `head` (DESIGN X1).
- **Sugerencias, Equipo:** «1 hecha», «1 resuelta sola», «1 descartada».
- **Capturas** (`docs/design/capturas/leads-header/`, 10, a 375 y 1440; datos inventados, arnés temporal no commiteado;
  anteriores a los retoques).
- **Queda:** los `h2` del cuerpo de Leads («Pipeline de leads», «Conversión de los leads») siguen en `text-2xl`
  (fuera de este pedido).
