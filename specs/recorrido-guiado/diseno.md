# Diseño — recorrido-guiado

Spec: `specs/recorrido-guiado/spec.md` (D1–D8) · Plan: `plan-tecnico.md` · Varo escribe las secciones visuales debajo.

## Flujo y usabilidad

Maga · 2026-12-11 · aplica P5, P6, P7, P8, P9, P13 de DESIGN.md §8. **Falta en §8:** patrón «Recorrido guiado / coachmark».

**Tarea.** Quién: founder o equipo de 2 a 5 sin formación comercial, recién salido de la Puesta en marcha (o invitado
en su primera entrada, D8), en escritorio o celular. Qué quiere: «saber qué hago acá y dónde decido». Terminó: cerró el
último cartel parado frente a sus decisiones (Sugerencias) y sabe dónde volver a verlo.

**Flujo actual (sin recorrido, descubre solo).** Inicio → buscar Sugerencias → abrir el grupo plegable Estrategia (P7;
en celular: Menú › Estrategia › Estrategia GTM) → encontrar «Revisión con IA» en la 9.ª pestaña → encontrar el agente.
Pasos 4 · decisiones 4 (dónde busco cada cosa) · clics 7 (escritorio; 9 en celular) · dudas 5 («¿qué es Hoy?», «¿dónde
decido?», «¿de dónde salen las sugerencias?», «¿se aplica solo?», «¿a quién pregunto?»).

**Problemas**
- U1 · Retomar · si tras «Saltar» vuelve a abrirse solo en cada sesión, castiga al que dijo «ahora no»; si nunca se
  ofrece, nadie lo retoma · Nielsen 3 (control y libertad) · 3.
- U2 · Clic fuera · el Popover de Radix se cierra con un clic fuera: un toque accidental = «Saltar» sin querer ·
  Nielsen 5 (prevención de errores) · 3.
- U3 · Cierre · «Ver recorrido» vive en el menú de cuenta, que a 375 px está dentro del cajón cerrado: un paso anclado
  ahí se salta siempre (CA2) y el usuario no aprende dónde volver · Nielsen 6 (reconocer antes que recordar) · 2.
- U4 · Estrategia en grupo plegable · anclar al enlace de la barra lateral falla si el grupo está cerrado y en celular
  (P7, P8): hay que navegar a `/strategy` y anclar adentro · Nielsen 1 · 2.
- U5 · Contador · si un ancla falta, «Paso X de Y» cambia de Y a mitad: «¿me perdí algo?» · Nielsen 1 · 1.
- U6 · «Revisión con IA» en la 9.ª pestaña (M12 de 06-ux) · el cartel la señala pero no la arregla · Krug · 2 (fuera
  de alcance; queda dicho).

**Flujo propuesto — techo: 5 pasos** (cada paso nuevo reemplaza a uno, no se suma; Hick, revelación progresiva).
Orden narrativo: tu día → la base → dónde decides → a quién preguntas. Termina en Sugerencias, donde se actúa.

| # | id | Pantalla | Ancla real (`data-tour`) | Título · cuerpo | Roles |
|---|----|----------|--------------------------|-----------------|-------|
| 1 | `home-today` | `/home` | fila del `h2#today-title` + selector de tiempo (`components/home/today-inbox.tsx:83`) | **Tu día, en una lista** · Aquí ves lo que espera tu decisión, tus reuniones y tus tareas de hoy. Elige cuánto tiempo tienes y te muestro sólo lo que cabe. | todos |
| 2 | `strategy-tabs` | `/strategy` | `TabsList` (`routes/_authenticated/strategy.tsx:82`) | **Tu estrategia, siempre a mano** · Tu ICP, tus segmentos y tus mensajes viven aquí. Todo lo que Nokko te sugiere sale de esta estrategia. | todos |
| 3 | `strategy-review` | `/strategy` | `TabsTrigger value="review"` (`strategy.tsx:91`) | **Mejora tu estrategia con datos** · Pide una revisión con IA. Los cambios que proponga llegan a Sugerencias y sólo se aplican si los aceptas. | `canUseAdvisor` (Owner, Sales Leader; D5) |
| 4a | `inbox-decide` | `/inbox` | fila de acciones del `Detail` (`components/queue/queue-book.tsx:139`) y grupo «Decidir» (`queue-deck.tsx:113`, < md) | **Aquí decides** · Nokko te trae riesgos y próximos pasos con el porqué. Hazlos, déjalos para más tarde o descártalos: nada sale sin tu permiso. | todos, si hay ítems |
| 4b | `inbox-empty` | `/inbox` | botón «Buscar sugerencias ahora» del vacío (`components/queue/queue-view.tsx:173`) | **Aquí decides** · Cuando Nokko detecte un riesgo o un próximo paso, te lo trae aquí con el porqué. Hoy estás al día. | todos, si no hay ítems |
| 5 | `agent` | se queda en `/inbox` | «Agente ⌘J» de `TopBar` (`routes/_authenticated/route.tsx:352`) y pestaña «Agente» de `BottomBar` (`route.tsx:467`) | **¿Dudas? Pregúntale al agente** · Te ayuda a priorizar, preparar una llamada o escribir a una cuenta. Ábrelo cuando quieras con ⌘J. (< md: sin «con ⌘J») | todos |

- 4a y 4b son excluyentes y cuentan como **un** paso. Con dos `data-tour` iguales (5, 4a) gana el visible
  (`getClientRects`, plan). Owner y Sales Leader ven 5; AE, SDR y Deal Desk, 4.
- **Contador (U5):** Y = pasos tras el filtro de rol; si un ancla no aparece, Y baja y `aria-live` dice el nuevo «X de Y».
- **Botones:** paso 1 sin «Atrás»; el último dice «Terminar» en vez de «Siguiente». Esc = Saltar. **Clic fuera no
  cierra** (U2): sólo Saltar, No mostrar más, Esc o Terminar.

**Al cambiar de pantalla (1→2 y 3→4).** «Siguiente» navega a la ruta del paso (entrada nueva en el historial) y el
cartel reaparece cuando el ancla está visible; mientras, la señal de carga es el skeleton de la pantalla (P2). Antes
de abrir, la ancla se desplaza a la vista (también la pestaña 9 dentro del `TabsList` que scrollea de costado, U6).
«Atrás» navega a la ruta del paso anterior (no `history.back`). Si el usuario navega **por su cuenta** (menú, ⌘K,
botón atrás del navegador), el recorrido se pausa: guarda `last_step` y no lo persigue a la pantalla nueva.

**Retomar (U1) — recomendado, camino B.** Nunca se reabre solo después de «Saltar» o de una pausa. El ítem del menú de
cuenta cambia de nombre: «Seguir recorrido · 3 de 5» si hay `last_step`, «Ver recorrido» si no. Al saltar, un aviso
enseña dónde está: «Lo retomas cuando quieras desde tu cuenta › Seguir recorrido.» Costo: CA4 pasa a «reabre donde
quedó si quedó a medias; si no, desde el principio» (DECISIONES_PM 1). **Camino A:** se reabre solo una vez en la sesión
siguiente, en el paso guardado. Costo: una marca más en `user_tour_state` (cambia D7) o un cartel en cada sesión hasta
«No mostrar más».

**Cierre.** «Terminar» cierra, limpia `last_step` y deja al usuario en Sugerencias, frente a su primera decisión.
Aviso (U3): «Listo. Vuelve a verlo cuando quieras desde tu cuenta › Ver recorrido.» «No mostrar más» cierra sin
confirmar (P5: se revierte desde el menú) con aviso: «No volverá a aparecer solo. Lo tienes en tu cuenta › Ver recorrido.»

**Flujo propuesto contado (Owner).** Pasos 5 · decisiones 1 (sigo o no) · clics 5 (4 Siguiente + Terminar; 0 clics de
navegación propios) · dudas 2 («¿esto gasta IA?» en el paso 3, se responde en la pestaña; «¿se cerró?» durante la
carga entre pantallas, ≤ 2 s). AE/SDR: 4 · 1 · 4 · 1.

**Por qué es mejor.** Clics 7→5 y 0 búsquedas (Krug). Decisiones 4→1 (Hick). Dudas 5→2: cada cartel responde una.
Clic fuera inerte y pausa al navegar (Nielsen 3 y 5). Cierre como aviso, no paso, para que también llegue a 375 px (P8).

**Lo que no cambiaría.** D4–D8 como están; «Saltar» ≠ «No mostrar más» (D6); filtro con las funciones de rol que ya
existen (D5); saltar el paso sin ancla (CA2); nunca sobre `/onboarding*` (S5).

**Convención (Mobbin, lo consulta el orquestador).** Me aparto en dos puntos: sin reapertura automática tras saltar
(motivo: el usuario dijo «ahora no» y tiene el menú) y cierre como aviso en vez de paso final (motivo: el ancla no existe
en celular). Si los referentes muestran overlay con clic fuera inerte, confirma U2.

## Visual (Varo)

Revisado: 2026-12-11 · Superficie: existente (componente nuevo) · Respeta: D3, D9, D10, D11, P15 · Aplica P1, P6, P8, P13.

### Dirección visual
El cartel es una herramienta, no un anuncio: usa el material de los popovers que ya existen y no trae color propio.
**Momento firma: el aro que viaja.** La página queda a la vista bajo un velo suave y un aro índigo rodea la acción real;
al pasar de paso dentro de la misma pantalla, el aro se desliza a la acción siguiente (200 ms) antes de que aparezca el
cartel. El ojo sigue al aro, no a la ventana: enseña *dónde* está cada cosa, que es todo el trabajo (Krug, Maga).
Palancas: movimiento con significado (§9) + voz en la interfaz (§10). Nada más: sin ilustración, sin emoji, sin gradiente.

### Anatomía del cartel (de arriba abajo)
| Zona | Qué | Tokens / componente |
|---|---|---|
| Caja | `PopoverContent` tal cual (`rounded-md border bg-popover shadow-md`), `p-4`; ancho `w-[calc(100vw-2rem)] md:w-80` | `popover`, `hairline`; oscuro: borde `hairline-firm` para separar del velo |
| Flecha | `PopoverPrimitive.Arrow` 12×6, `fill-popover`; apunta al centro del ancla | se exporta como `PopoverArrow` en `ui/popover.tsx` |
| Cabecera | título a la izquierda · «Saltar» arriba a la derecha, alineado a la primera línea | título `head` 18/24 600 `ink` (DM Sans; Space Grotesk queda para `h1`); «Saltar» = `Button ghost size="sm"` `text-ink-mid` |
| Cuerpo | 1-2 frases, `mt-1` | `text-body` 14/20 `ink-mid`, `measure-body` |
| Pie | `mt-4`, fila: «2 de 5» a la izquierda · Atrás + Siguiente a la derecha, `gap-2` | contador `text-meta` `ink-faint` `tabular-nums`; Atrás `Button ghost`; Siguiente/Terminar `Button` default |
| Base | filete `border-t hairline`, `mt-3 pt-2`, «No mostrar más» alineado a la izquierda | `Button ghost size="sm"` `text-ink-faint underline underline-offset-4`, sin padding lateral |

**Jerarquía de botones (P12, §11).** Una sola índigo: Siguiente (Terminar en el último). Atrás fantasma en tinta, ausente
en el paso 1 (no deshabilitado: el hueco lo ocupa Siguiente, que queda siempre en el mismo borde derecho). Saltar arriba,
lejos de Siguiente, para que no se toque por error al avanzar. «No mostrar más» es lo último y lo más chico: se lee como
salida, no como opción. Sin iconos en ningún botón (P6 no aplica: no hay icono que sume).

### Velo y aro
- **Velo:** capa `fixed inset-0 z-50` transparente que se come los clics (D11: no cierra, no hace nada) + el «agujero»
  sobre el ancla con `box-shadow: 0 0 0 9999px var(--scrim)`. Token nuevo `--scrim`: claro `rgb(20 22 26 / 0.32)`
  (tinta al 32 %), oscuro `rgb(0 0 0 / 0.55)`. Más liviano que el `bg-black/80` de Dialog a propósito: el usuario tiene
  que poder leer la pantalla que le están explicando. La barra inferior y la superior también quedan bajo el velo.
- **Aro:** rectángulo del ancla + 4 px por lado, `rounded-lg`, `ring-2 ring-focus` (índigo `#3b45d6` / `#8e97ff`), sin
  sombra ni pulso. El aro no es una acción: marca «lo que tiene que mirarse» (§4); no compite con Siguiente porque es
  un trazo, no un relleno. Contraste ≥ 3:1 contra papel en los dos temas (1.4.11).
- Durante el recorrido el ancla no se puede tocar (queda bajo la capa); la única interacción es el cartel.

### Colocación
| Paso | Escritorio (1440) | Celular (375) |
|---|---|---|
| 1 `home-today` | `side="bottom" align="start"` | debajo, ancho completo |
| 2 `strategy-tabs` | `bottom start` | debajo |
| 3 `strategy-review` | `bottom center` (flecha a la pestaña) | debajo; la flecha sigue a la pestaña aunque el cartel sea de ancho completo |
| 4a / 4b | `top end` sobre la fila de acciones del detalle / `bottom center` del botón | sobre o bajo el grupo «Decidir» / el botón, según entre |
| 5 `agent` | `bottom end` bajo «Agente ⌘J» | `top end` sobre la pestaña «Agente», `sideOffset` 12 |
- `sideOffset` 12 y `collisionPadding` 16. Bajo md, el padding inferior es `calc(3.75rem + env(safe-area-inset-bottom) + 8px)`
  en los pasos 1–4: el cartel **nunca tapa la barra inferior** (P8). La caja nunca se centra en pantalla (P15).
- Ancla fuera de vista: `scrollIntoView({ block: "center", inline: "center" })` (también el `TabsList` que scrollea de
  costado); el aro y el cartel aparecen recién cuando el scroll terminó. Centrar libra las barras pegajosas.

### Movimiento
- Entrada del cartel: la de `PopoverContent` (fade + zoom 95 %, 150 ms). Aro dentro de la misma pantalla: transición de
  posición y tamaño 200 ms `ease-out`, y recién después entra el cartel. Cambio de pantalla: velo, aro y cartel salen
  (150 ms), se ve el skeleton (P2) y vuelven juntos cuando aparece el ancla.
- `prefers-reduced-motion`: sin zoom, sin deslizamiento del aro ni scroll suave (`behavior: "auto"`); todo aparece en
  su lugar con un fade de 100 ms o directo.

### Estados
| ID | Paso (Maga) | Estado | Qué ve el usuario | CA |
|---|---|---|---|---|
| E1 | 1 | primer paso | sin Atrás; «1 de Y»; foco en Siguiente | CA1 |
| E2 | 2, 3, 4a | intermedio | Atrás + Siguiente; el aro viaja (2→3 en la misma pantalla) | CA5 |
| E3 | 4b | Sugerencias vacía | mismo cartel sobre «Buscar sugerencias ahora»; cuenta como el paso 4 | CA2 |
| E4 | 5 (o el último tras filtrar) | último | Siguiente pasa a «Terminar»; Atrás sigue | CA5 |
| E5 | 3 | ancla fuera de vista | la pestaña 9 se desplaza al centro, después aro y cartel | CA2 |
| E6 | 1→2, 3→4 | cambio de pantalla | velo y cartel se van, skeleton, reaparecen en el ancla nueva | CA2 |
| E7 | cualquiera | ancla ausente 2 s | el paso no se ve; el contador baja («3 de 4») y se anuncia | CA2 |
| E8 | todos | 375 px | ancho 100 % − 32 px, nunca sobre la barra inferior; botones de 44 px de alto | CA5 |
| E9 | todos | tema oscuro | mismos tokens; velo más denso, borde `hairline-firm`, aro `#8e97ff` | CA5 |
| E10 | todos | reducir movimiento | sin deslizamiento ni zoom; mismo orden de aparición | CA5 |
| E11 | último | Terminar | se cierra y aparece el aviso de cierre (D10); queda en Sugerencias | CA4 |
| E12 | cualquiera | Saltar o Esc | se cierra y aparece el aviso de Saltar; guarda el paso | CA4 |
| E13 | cualquiera | No mostrar más | se cierra con su aviso; si falla al guardar, aviso con `errorText()` y el cartel sigue | CA3 |
| E14 | — | menú de la cuenta | «Ver recorrido» o «Seguir recorrido · 3 de 5» | CA4 |

### Textos clave (≤ 90 caracteres de cuerpo: 2 líneas a 320 px)
Cambios sobre Maga: cuerpos recortados a dos líneas; «te muestro» pasa a tercera persona (X16: una sola voz, Nokko
habla de sí en tercera); 4a recupera «Nada sale sin tu permiso» (P13) en lugar de nombrar botones que ya están a la vista.
| Paso | Título | Cuerpo |
|---|---|---|
| 1 | Tu día, en una lista | Lo que espera tu decisión hoy. Elige cuánto tiempo tienes y verás sólo lo que cabe. |
| 2 | Tu estrategia, siempre a mano | Tu ICP, tus segmentos y tus mensajes. De aquí sale todo lo que Nokko te sugiere. |
| 3 | Mejora tu estrategia con datos | Pide una revisión con IA. Sus propuestas llegan a Sugerencias y sólo se aplican si las aceptas. |
| 4a | Aquí decides | Riesgos y próximos pasos, cada uno con su porqué. Nada sale sin tu permiso. |
| 4b | Aquí decides | Hoy estás al día. Cuando Nokko vea un riesgo o un próximo paso, lo traerá aquí. |
| 5 | ¿Dudas? Pregúntale al agente | Te ayuda a priorizar, preparar una llamada o escribir a una cuenta. Ábrelo con ⌘J. (< md: sin la última frase) |
- Botones: «Siguiente» · «Atrás» · «Terminar» · «Saltar» · «No mostrar más». Contador: «2 de 5».
- Avisos (`toast` de sonner, sin variante de éxito; ya libra la barra inferior con `mobileOffset`):
  Terminar → «Recorrido terminado» + «Puedes volver a verlo desde tu menú › Ver recorrido.» (D10) ·
  Saltar/Esc → «Puedes seguirlo desde tu menú › Seguir recorrido.» ·
  No mostrar más → «No volverá a aparecer solo. Puedes verlo desde tu menú › Ver recorrido.»
- **Menú de la cuenta** (`UserMenu`, `route.tsx`): ítem propio entre «Plegar menú» y el separador de «Cerrar sesión».
  «Seguir recorrido» con «3 de 5» en `DropdownMenuShortcut` (sobrescribir a `tracking-normal opacity-100 text-ink-faint
  tabular-nums`: el 60 % de opacidad no da AA) · «Ver recorrido» sin contador si no hay paso guardado. Oculto en demo.

### Imagen
Ninguna (§9: la marca es la llave; el cartel no lleva ilustración).

### Accesibilidad
- `PopoverContent` con `role="dialog"`, `aria-labelledby` = título, `aria-describedby` = cuerpo; foco atrapado en el
  cartel (Radix `modal` + `onInteractOutside` cancelado por D11). Foco inicial en Siguiente; Tab sigue el orden visual
  (Saltar, Atrás, Siguiente, No mostrar más). Esc = Saltar; ←/→ = Atrás/Siguiente. Al cerrar, el foco vuelve a `main`.
- Región `aria-live="polite"` `sr-only`: «Paso 2 de 5: Tu estrategia, siempre a mano». El «2 de 5» visible no es live.
- El velo lleva `aria-hidden`; el aro no se anuncia. Foco visible de los botones = `:focus-visible` del sistema, que
  se distingue del aro porque está dentro del cartel.
- Contraste: cuerpo `ink-mid` y «No mostrar más» `ink-faint` sobre `popover` ≥ 4.5:1 en los dos temas.
