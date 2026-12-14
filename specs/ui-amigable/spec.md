# UI más amigable

Estado: **dirección elegida: B** (2026-12-13). Carril: GRANDE (rediseño transversal; cambia el mandato de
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

Pendiente: aprobación del plan técnico (Marcelo), escenarios, build.
