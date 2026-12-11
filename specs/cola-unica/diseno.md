# Diseño — cola única («Sugerencias»)

Spec: `specs/cola-unica/spec.md` · Plan: `plan-tecnico.md` · ADR-002. Las secciones visuales las escribe Varo.

## Flujo y usabilidad

**Tarea.** Quién: founder o responsable comercial entre dos llamadas, muchas veces en el celular con una mano.
Qué quiere: «decidir lo que Nokko ya me preparó y sacármelo de encima». Terminó: ve «Estás al día» (o la cola le
dice qué fuente no pudo leer). Escenario contado: un líder con 1 sugerencia, 1 acción de asistente (`mcp`),
1 aprobación y 1 piloto con 2 pasos que gastan.

FLUJO ACTUAL: P1 Inicio: «Ahora» decide la mejor sugerencia (1) · P2 toca la fila «Piloto automático» de «Hoy» → `/inbox`, donde no está (1) · P3 `/inbox`: confirma la acción del asistente en el bloque de arriba (1) · P4 Más → Aprobaciones → Aplicar (3) · P5 abre el Agente → «Mis pendientes» → confirma paso 1 y paso 2 (3) · pasos 5 · decisiones 5 · clics 9 · dudas 5 (callejón del piloto; «gasta ia · sin dato»; ¿me queda algo?; en escritorio ¿se hizo?; tres nombres del piloto)

PROBLEMAS:
- U1 · P2 · la fila del piloto lleva a una pantalla donde el ítem no está · Nielsen 4 coincidencia y 3 control (callejón) · 4
- U2 · P1–P5 · decidir vive en 5 lugares y nada dice «terminaste» · Nielsen 1 visibilidad del estado + 6 reconocer antes que recordar · 3
- U3 · `/inbox` 375 px · la carta de atrás tapa los botones (P-003) · Fitts, zona del pulgar · 4
- U4 · `/inbox` 1440 px · decidir no tiene deshacer (P-007) · deshacer le gana a confirmar (P5) · 3
- U5 · `/inbox` · `StrategyChanges` (aplicar/rechazar cambios de estrategia) decide arriba de la lista y no está en el inventario de la spec · consistencia, choca con D1 y CA4 · 3
- U6 · Inicio «Ahora» · `SuggestionDeck` decide la mejor sugerencia (`guide-card.tsx:113`): segundo lugar de decisión · choca con D9 y CA4 · 3
- U7 · P5 · un ítem por paso, «Piloto automático · …» con «gasta ia», tres nombres (P-005, P-029) · Nielsen 4 consistencia · 2
- U8 · pregunta con «Marcar como hecha» como principal (P-004) · el botón dice lo que hace (§10) · 2
- U9 · gesto ↑ «más tarde» no existe para acciones ni aprobaciones (sus decisores sólo dicen sí o no) · prevención de errores · 2

FLUJO PROPUESTO: P1 Inicio «Hoy»: «4 esperan tu decisión» + la más urgente + «Ver todas» (1) · P2 `/inbox`: sugerencia ↵ (1), asistente ↵ (1), aprobación ↵ (1), piloto «Confirmar 2 pasos» (1) → «Estás al día» · pasos 2 · decisiones 4 · clics 5 · dudas 1 (¿ya se ejecutó lo de hace 3 s? → la cuenta regresiva del aviso lo responde)

**Inicio (375 y 1440).** «Hoy» abre con una línea-resumen sin botones: número de la cola + la más urgente (origen en
palabras + título) + «Ver todas» → `/inbox`. Tocar la más urgente abre `/inbox` con ese ítem seleccionado. Debajo
siguen reuniones, tareas y respuestas, fuera del número (CA12). El titular de Inicio nombra la cola (P1, cierra P-001).
«Ahora» pierde el caso «sugerencia» (U6; ver DECISIONES_PM 3).

**`/inbox` 1440 (P9).** Titular-conclusión «4 esperan tu decisión, 1 urgente» (P1); cabecera con a lo sumo
«Informe de la semana ahora» en outline (P12). Lista única a la izquierda: urgencia con punto + palabra (P10),
título, origen en palabras («Piloto automático», «Agente», «Asistente de IA», «Aprobación», sugerencia sin rótulo
extra) y antigüedad. Detalle a la derecha con «Por qué ahora» y, si gasta, el costo («sin dato» si falta; D3).
Botones por tipo, la principal siempre con ↵:
- sugerencia: como hoy (↵ · H más tarde · E descartar); si es pregunta, la principal es «Responder con el agente» (U8, CA9).
- acción (`agente`, `mcp`): «Confirmar» ↵ · «Cancelar» E. Sin «Más tarde» (U9).
- aprobación: «Aplicar» ↵ · «Rechazar» E. Sin «Más tarde».
- piloto (un ítem por cuenta, D13): lista de pasos con su costo y «Quitar» en cada uno; total abajo; principal
  «Confirmar N pasos» (N se actualiza); «Cancelar todo» E. Sin pasos, la principal se apaga y dice «Quita menos pasos o cancela».

**`/inbox` 375 (P8).** `SwipeDeck` de a una carta; botones de palabra fijos sobre la barra inferior, nunca tapados
(CA8); leyenda arriba del mazo que cambia por carta: «→ sí · ← no · ↑ más tarde» sólo en sugerencias, «→ sí · ← no»
en el resto. La carta del piloto no se desliza (sus «Quitar» viven en la carta: un gesto sobre la lista decidiría sin querer); decide con botones.

**Estados.**
- Cargando: esqueleto de lista (P2); titular sin número, «Sugerencias» (P1). En Inicio, la línea-resumen en esqueleto.
- Error parcial: franja arriba de la lista «No pude leer las aprobaciones. Lo demás está abajo.» + «Reintentar» (P4);
  titular e Inicio dicen «Al menos 3 esperan tu decisión». Todas fallidas: `ScreenState` con error. Nunca «Estás al día» (S10).
- Vacío con todas leídas: «Estás al día» (P3) + qué va a aparecer + «Buscar sugerencias ahora» y «Ir al pipeline».
  En 375 reemplaza a «Todo decidido» (un solo nombre para el mismo estado).
- Decidiendo / deshacer: el ítem sale al instante y la selección pasa al siguiente; aviso «Confirmado · Deshacer» con
  cuenta de 5 s y Z, igual en 375 y 1440 (CA7, P5). Lo que gasta no se ejecuta antes. Si falla, el ítem vuelve a su
  lugar con `errorText()`. Una lectura que gasta deja su resultado completo en un bloque «Resultado» arriba de la
  lista hasta que se cierra (S11), no en un aviso que se va.
- Refresco (foco, 30 s): lo nuevo entra al final, nada se reordena bajo el cursor; si el ítem abierto se decidió en
  Telegram o el chat, sale con «Ya se decidió en otro lugar» (CA6, CA13).

**Qué sale de otros lugares.** `AssistantActions` deja de existir en `/inbox` (sus ítems van a la lista). «Mis
pendientes y umbral del piloto» del Agente queda «Umbral del piloto» + «N pendientes en Sugerencias →», sin botones.
El chat conserva su «Confirmar» (D12) y muestra «Decidido en Sugerencias» si se decidió en la cola. `/approvals` queda
en «Más» para historial y alta manual; sus pendientes se ven sin botones con «Se deciden en Sugerencias →». Avisos
sin botones (CA14). La sugerencia `account_researched` no suma ítem (CA1).

POR QUÉ ES MEJOR: un lugar y un número (Nielsen 6, reconocer antes que recordar) · «Estás al día» como cierre (Nielsen 1) ·
deshacer en los dos anchos (P5) · botones que dicen lo que hacen y sólo los que existen (Krug, §10) · el piloto
en un ítem con pasos que se quitan (Hick: 1 decisión en lugar de N) · botones fijos en la zona del pulgar (Fitts, P8).

LO QUE NO CAMBIARÍA: el master-detail con atajos ↵ H E (P9), la pestaña «Equipo», la ventana de 5 s del `SwipeDeck`,
«Buscar sugerencias ahora» en el vacío y la confirmación dentro del chat (D12).

**Choques con la spec.** (1) `StrategyChanges` decide en `/inbox` y no figura en §3 ni en D1: CA4 no se cumple si queda
como está (U5). (2) Precondición: «Revisión de Sergio» dice NO LISTA; S1–S5 parecen resueltos en §6, §7 y D9–D14, pero
no hay veredicto nuevo.

## Dirección visual

Revisado: 2026-12-11 · Superficie: existente (rediseño) · Respeta: D1–D4, D9, D13, D14, D16–D19, P1–P12 de `DESIGN.md`
Dirección elegida: **A · Libro** (recomendada por Varo y elegida por Claude según D15; Marcelo la revisa mirando
`docs/design/direcciones-cola-unica.html`). Alternativa descartada: B · Cifra al frente.

**Momento firma:** la lista como libro de decisiones. Cada fila es una decisión completa en cinco columnas fijas
(Urgencia · Qué espera tu decisión · De dónde · Gasta · Hace), sin rejilla, con filetes `hairline`. El mandato «Nokko ya
hizo la cuenta» se ve sin abrir nada: el tipo, el origen y el costo están en la fila (Attio, tablero Solari). Segundo
momento: el pie del piloto como *ticket*, con filete de tinta arriba y abajo, pasos numerados y total tabular.
Palancas (dentro de DESIGN.md): 1 (Space Grotesk sólo en titular, total y número de Inicio), 3 (urgencia con
`state-*` + palabra), 7 (la fila que sale = decisión, con deshacer) y 8 (voz: «Al menos», «sin dato», «Confirmar 2 pasos»).

## Jerarquía y layout

- **Domina** el titular-conclusión (P1, `page-title`). Después la fila seleccionada (fondo `paper-sunk` + barra
  `rule-major` de 3 px índigo a la izquierda) y, en el detalle, el botón principal. Índigo: sólo la principal y la selección.
- **1440 (md+):** `Page` → Tabs «Para mí / Equipo» → master-detail en una sola tarjeta (`rounded-lg border bg-card
  shadow-xs`). Las columnas pasan de 20/24rem + 1fr a **1,55fr / 1fr**: la lista manda. Fila de 52 px, una línea. Columnas
  118 px · 1fr (trunca) · 150 · 124 (derecha, tabular) · 52 (derecha). Encabezado de columnas en `eyebrow`. Pie de lista
  en `text-meta`: «↑↓ para moverte · ↵ la principal · E no». Detalle: `eyebrow` (urgencia · origen · cuenta), título
  `head` en DM Sans 600 (nunca `font-display`: cierra X1 aquí), «Por qué ahora» en caja `paper-sunk`, botones abajo.
- **768–1023 (md–lg):** se ocultan las columnas «Hace» y «De dónde». El origen pasa a `text-meta` debajo del título; la
  fila queda de dos líneas.
- **375 (< md):** `SwipeDeck` de a una carta. Arriba: titular a 24/30, leyenda en `text-meta` («1 de 5» a la
  izquierda y los gestos a la derecha). Carta: urgencia, título `head` y una ficha `dl` con filetes (De dónde · Gasta ·
  Hace) en lugar de columnas, más «Por qué ahora» recortado a 3 líneas. Barra de acción pegajosa sobre la barra inferior
  (P8), botones de 44 px: la principal a la derecha y más ancha (1,6×), en la zona del pulgar. Nada la tapa (CA8).
- **Inicio «Hoy» (los dos anchos):** primera fila de la sección con filete de tinta arriba: número de la cola en
  `metric` · «esperan tu decisión» + la más urgente (urgencia en palabra + título) · «Ver todas →» en `accent-text`.
  Es un enlace entero, sin botones (CA12, CA17). Abajo siguen reuniones, tareas y respuestas como hoy.

## Componentes

Existen: `Page`, `ScreenState`, `Empty` (`src/components/page.tsx`); `Button`, `Tabs`, `Skeleton`, `Alert`
(`src/components/ui/`); `SwipeDeck` (`swipe-deck.tsx`, ventana de 5 s y «Deshacer»); `SuggestionDeck`
(`suggestion-deck.tsx`); `MasterDetail` y `SuggestionDetail` (internos de `suggestions.tsx:435,515`); `PRIORITY_DOT` +
`PRIO` (`suggestions.tsx:42,324`); `TodayInbox` (`home/today-inbox.tsx`); toasts de `ui/sonner.tsx`.
Salen: `AssistantActions` y `StrategyChanges` de `/inbox` (sus ítems van a la lista).
Nuevos, de la feature (no van a DESIGN.md hasta que se repitan):
- **`QueueRow`**: la fila de cinco columnas. Reemplaza el botón-fila de `MasterDetail`. Es `role="option"` y lleva el
  nombre accesible completo (urgencia, título, origen, gasto).
- **`QueueDetail`**: un detalle por tipo (sugerencia, acción, aprobación, cambio de estrategia, piloto). Comparten la
  cabecera y la caja «Por qué ahora»; cambian los botones (tabla de Maga).
- **Patrón «ítem compuesto con pasos que se pueden quitar» (`PilotSteps`).** Lista con un filete `ink` de 1 px
  arriba y abajo (no tarjeta: nunca tarjeta dentro de tarjeta). Cada paso: número · qué + proveedor (`text-meta`) · costo
  tabular a la derecha («sin dato» en `ink-mid`, peso 400) · `Button ghost sm` «Quitar». Un paso quitado se tacha en
  `ink-faint`, la fuente dice «quitado, se cancela al confirmar» y el botón pasa a «Devolver» (no se ejecuta nada hasta
  confirmar; D17 se cumple al vencer la ventana, S19). Total: «Al menos» + suma de los costos conocidos en Space Grotesk
  20 + «N pasos sin dato» si hay. Si todos traen costo, «Total». Principal «Confirmar N pasos», con N vivo.
- **`PartialErrorStrip`**: `Alert` con fondo `paper-alarm`, lo que no se leyó en `state-alarm` 600 y «Reintentar»
  `outline sm`. Va entre la cabecera y las Tabs.

## Estados

| ID | Paso (Maga) | Estado | Qué ve el usuario | CA |
|---|---|---|---|---|
| E1 | P1 | Inicio cargando | Fila-resumen en `Skeleton` del mismo alto; nada se mueve al cargar | CA12 |
| E2 | P1 | Inicio con cola | «5 esperan tu decisión» + la más urgente + «Ver todas →»; sin botones | CA12, CA17 |
| E3 | P1 | Inicio, error parcial | «Al menos 4 esperan tu decisión» y la misma fila | CA5 |
| E4 | P1 | Inicio, cola vacía | «Nada espera tu decisión» en línea quieta (P3, bloque secundario) | CA12 |
| E5 | P2 | Cargando | Titular «Sugerencias»; 5 filas en esqueleto; detalle en esqueleto (P2) | CA4 |
| E6 | P2 | Lista con ítems | Libro + detalle del primero; en 375, carta 1 de N | CA2, CA3, CA15 |
| E7 | P2 | Error parcial | Franja «No pude leer las aprobaciones. Lo demás está abajo.» + «Reintentar»; titular «Al menos N» | S10 |
| E8 | P2 | Todas las fuentes fallaron | `ScreenState` error con `errorText()` + «Reintentar» | S10 |
| E9 | P2 | Al día | `Empty` caja punteada: «Estás al día» + qué va a aparecer + «Buscar sugerencias ahora» / «Ir al pipeline» | CA4 |
| E10 | P2 | Decidido, ventana abierta | La fila sale; la selección baja a la siguiente; aviso con cuenta de 5 s, barra índigo y «Deshacer» (Z) | CA7 |
| E11 | P2 | Decisión fallida | La fila vuelve a su lugar seleccionada; aviso de error con `errorText()` | CA7 |
| E12 | P2 | Piloto, pasos quitados | Paso tachado + «Devolver»; total y «Confirmar N pasos» recuentan | CA1, CA16 |
| E13 | P2 | Piloto sin pasos | Principal deshabilitada con el texto «Quita menos pasos o cancela» | CA16 |
| E14 | P2 | Resultado de una lectura que gasta | Bloque «Resultado» arriba de la lista, `Panel` con «Cerrar»; fuera del número | S11 |
| E15 | P2 | Decidido en otro lugar | El detalle abierto muestra «Ya se decidió en otro lugar» y sale al refrescar | CA6, CA13 |
| E16 | P2 | Cambio de estrategia, sustituir | Detalle con «¿Sustituir un valor escrito por una persona?» y «Sustituir» / «Dejar el mío» | S17 |
| E17 | P2 | Sugerencia-pregunta | La principal es «Responder con el agente»; sin «Marcar como hecha» | CA9 |

## Textos clave

- Titular: «5 esperan tu decisión, 1 urgente» · «Al menos 4 esperan tu decisión» · «Estás al día». Inicio: «5 decisiones
  te esperan y 2 reuniones hoy».
- Columnas: «Urgencia · Qué espera tu decisión · De dónde · Gasta · Hace». Origen: «Sugerencia», «Piloto automático»,
  «Agente», «Asistente de IA», «Aprobación · {nombre}», «Cambio de estrategia». Gasta: «No gasta», «0,12 USD», «0,12 USD +»
  (hay pasos sin dato), «sin dato». Nunca «gasta ia» ni «coste aprox.».
- Leyenda 375: «→ sí · ← no · ↑ más tarde» (sugerencias) · «→ sí · ← no» · «Esta carta se decide con botones» (piloto).
- Botones: «Aprobar y hacer» / «Más tarde» / «Descartar» · «Confirmar» / «Cancelar» · «Aplicar» / «Rechazar» / «Lo hice a
  mano» · «Confirmar 2 pasos» / «Cancelar todo» · «Quitar» / «Devolver».
- Aviso: «Aprobado · tarea para Tandem Salud · Se aplica en 4 s · Deshacer». Pie del piloto: «Lo que gasta empieza
  cuando vencen los 5 s para deshacer.»
- Vacío: «Estás al día» + «Te aviso aquí cuando detecte un riesgo, un paso del piloto o algo para aprobar.»

## Imagen

No lleva (DESIGN.md §9: el producto es una herramienta y no usa imagen).

## Accesibilidad

- La urgencia siempre es punto + palabra; la columna «Gasta» nunca es sólo color. `state-watch` sobre blanco da 6,2:1 y
  `state-alarm` sobre `paper-alarm`, 5,0:1.
- Lista: `role="listbox"` con `aria-activedescendant`. Cada `QueueRow` anuncia «Urgente, Sugerencia, Tandem Salud…,
  no gasta, hace 3 h».
- `PilotSteps`: «Quitar» con `aria-label="Quitar paso: Buscar 4 contactos (0,12 USD)"`. Un `aria-live="polite"` anuncia
  «2 de 3 pasos, al menos 0,12 USD». Lo tachado se dice también en texto («quitado»), no sólo con la línea.
- El aviso de deshacer es `role="status"` y no roba el foco; Z funciona mientras está visible. Al salir una fila, el foco
  va a la siguiente, no al `body`.
- La carta del piloto no tiene gestos de deslizar: el `SwipeDeck` la marca como no deslizable y la leyenda lo dice.
- Con `prefers-reduced-motion`, la fila sale sin desplazamiento (corte de opacidad de 150 ms).
