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
