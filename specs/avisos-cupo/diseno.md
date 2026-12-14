# Diseño: avisos de cupo

## Flujo y usabilidad
Maga · 2026-12-14 · Spec D1–D5, Sergio S1–S7 · Patrones P3, P4, P5, P10, P21, P22.

**Tarea A (pausa):** quien gestiona conexiones (`canManage`) quiere que los leads vuelvan a entrar. Terminó cuando ve
la conexión «Activa» y sabe si va a aguantar el resto del día. **Tarea B (calificar):** cualquier rol quiere los leads
calificados. Terminó cuando sabe cuántos faltan y qué tocar.

FLUJO ACTUAL A: P1 nota que no entran leads (nadie avisa) · P2 va a Leads · P3 abre Entrada · P4 busca la línea roja
«Pausada: …» · P5 prende el switch · pasos 5 · decisiones 2 · clics 3 · dudas 4
FLUJO ACTUAL B: P1 «Calificar con IA (25 de 80)» · P2 ve 25 calificados · pasos 2 · dudas 2

PROBLEMAS
- U1 · A-P1 · la pausa es silenciosa y los envíos se rechazan (423) sin que nadie lo vea · visibilidad del estado · 4
- U2 · A-P4 · no se ve el uso del día ni el motivo en lenguaje humano · reconocer antes que recordar · 3
- U3 · A-P5 · el switch no dice qué hace ni que va a volver a pausar: `day_count` no se reinicia (S6) · prevenir errores · 3
- U4 · A · sin reanudación automática (D3), «hasta mañana» sería falso: mañana sigue pausada · lenguaje del usuario · 3
- U5 · B-P2 · «25 de 80» no explica por qué 25 ni si el resto se perdió · ayuda y documentación · 2

FLUJO PROPUESTO A: P1 Inicio, tarjeta primera «Reactiva tu conexión» → Entrada · P2 «Reactivar» en el aviso (y en la
fila) · pasos 2 · decisiones 1 · clics 2 · dudas 0. Desde Leads el aviso ya trae «Reactivar»: 1 paso.
- Tarjeta (sólo `canManage`, primera, S4): «Reactiva tu conexión» / «Reactiva N conexiones»; línea «{nombre} llegó a su
  límite diario y rechaza los envíos» (N>1: «{nombre} y N−1 más…») · Krug, la acción es el título (DESIGN §10).
- Aviso arriba de Leads y Entrada (todos los roles, S2; `state-watch`, P22): «En pausa · {nombre} llegó a su límite de
  {M} filas por día. Los envíos se rechazan hasta que la reactives. Hoy: N de M.» Sin `canManage`: «Pídele a un Owner,
  Sales Leader o Marketing que la reactive.» Nunca «en cola» ni «se reanuda sola» · U1, U4.
- Reactivar con cupo agotado o casi (quedan menos filas que `max_per_request`): en el mismo aviso, «Hoy ya entraron N de
  M. Si la reactivas sin subir el límite, el próximo envío la vuelve a pausar.» + campo «Límite diario» con M +
  primaria «Subir límite y reactivar» + secundaria «Reactivar igual». Mismo permiso que hoy (`canManage`) · U3, prevenir.
- Fila de Entrada: «Activa»/«En pausa» (punto + palabra, P10) + «Hoy: N de M filas · máximo K por envío» (CA1) + botón
  «Pausar»/«Reactivar» en lugar del switch. Pausar no confirma: es reversible (P5). Al reactivar, aviso y tarjeta se
  van juntos (S7) y la fila confirma «Activa» · U2, visibilidad.

FLUJO PROPUESTO B: pasos 2 · dudas 0. Junto al botón: «La IA califica hasta {MAX} leads por vez. Para el resto, vuelve a
tocar Calificar con IA.» Al terminar: «Calificaste {X}. Quedan {R}: vuelve a tocar Calificar con IA.» Al cerrar una
importación (P21): «Entraron N leads. La IA los califica de a {MAX}: toca Calificar con IA en Leads.» · U5.

LO QUE NO CAMBIARÍA: el botón «Calificar con IA (X de Y)» y su lugar; el campo de límite diario de la fila; P21 de importar.

## Dirección visual
Varo · 2026-12-14 · Superficie: existente · Respeta D1–D5, S1–S7 y el flujo de arriba · DESIGN P5, P10, P12, P21, P22, §6, §7, §9.

**Momento firma:** ninguno nuevo, a propósito. El aviso es la única pieza con estado de la pantalla y se lee en un golpe,
en el orden de IKEA: qué pasó (punto + «En pausa» + nombre), cuánto (Hoy: N de M), qué tocar (una acción índigo).

**Aviso (`ui/alert`, P22).** Debajo de `h1` + `lede`, antes de todo, a 24 px; ancho del contenido. Radio 16,
`bg-paper-edge`, `border border-hairline` (en oscuro el fondo solo no se separa del panel), sin sombra (no es tarjeta),
padding 16 / 20 desde md. Uno solo por pantalla, aunque haya varias pausadas. `role="status"`, no `alert`: ya está al
cargar y no debe interrumpir al lector de pantalla en cada visita; no roba el foco.
- R1: punto 8 px `state-watch` + «En pausa» DM Sans 600 `text-state-watch` + « · » + nombre 600 `ink`.
- R2: motivo y consecuencia en `text-body` `ink-mid`, `measure-body`; cifras 600 `ink` `tabular-nums`.
- R3 (agotado o casi, `canManage`): «Hoy ya entraron N de M. Si la reactivas sin subir el límite…» + `Field` «Límite
  diario» en línea (input radio 16, 112 px, `inputMode=numeric`, valor M) + `text-meta` debajo: «Para que entre un
  envío completo: al menos {N+K}.» (cifra calculada de datos, D4).
- Acciones: desde md, columna derecha (`grid-cols-[minmax(0,1fr)_auto]`), alineadas abajo con el campo; en 375 debajo,
  ancho completo, 44 px, la primaria arriba. Cupo con margen: «Reactivar» `default`. Agotado o casi:
  **A (dos):** «Subir límite y reactivar» `default` + «Reactivar igual» `ghost` (secundaria quieta: no compite).
  **B (una):** sólo «Subir límite y reactivar». En las dos, la primaria se deshabilita mientras el campo sea ≤ M.
- Varias pausadas: R1 «En pausa · N conexiones»; una sub-fila por conexión (nombre + «Hoy: N de M» + sus acciones)
  con `divide-hairline`; desde la cuarta, «y N más» en `link` a Entrada.
- Sin `canManage`: sin campo ni botones; cierra con «Pídele a un Owner, Sales Leader o Marketing que la reactive.»
- Una índigo por vista (§11): con el aviso en pantalla, «Nueva conexión» de Entrada baja a `outline`.

**Fila de Entrada.** La línea roja sale. Debajo del nombre, el estado como `HealthDot` (punto 8 + palabra 500 `text-xs`):
«Activa» punto `state-ok`, texto `ink-mid` · «En pausa» punto y texto `state-watch`. A su lado, `text-meta` `ink-mid`
`tabular-nums` «Hoy: N de M filas · máximo K por envío» (en 375 baja a su renglón). Sin barra de uso: una barra por
fila vuelve la lista un tablero, y P21 reserva la barra para tareas largas. El Switch sale; en su lugar, alineado abajo
con los campos: «Pausar» `ghost` sm · «Reactivar» `outline` sm (la índigo es del aviso). Si la pausa es por límite,
«Reactivar» de la fila lleva el foco al campo del aviso: una sola decisión, en un solo lugar. Sin `canManage`, sólo el
estado.

**Tarjeta de Inicio.** Sin pieza nueva (presupuesto de §9): `leads` sobre `area-2-soft`, el grupo de destino (Vender).
Título-verbo 600 + línea `ink-mid`, como las demás. Sin punto ni ámbar: la tarjeta es navegación y el área nunca es
estado (P10); la urgencia la da el primer lugar. Sola, horizontal con `cuadro` (D15); con otras, `banda` desde md.

**Línea de 25.** Leads: `text-meta` `ink-mid` bajo la fila de acciones de la cabecera, alineada al final desde md (bajo
«Calificar con IA»), a la izquierda en 375. Sólo si `pending > MAX`: con menos no hay resto que explicar. Al terminar
la corrida la misma línea pasa a «Calificaste X. Quedan R…» y queda hasta el próximo clic (un toast se va antes de
leerse); con R = 0 se va con el botón. Importar: al cerrar bien, el bloque de progreso del CSV se reemplaza por
`text-body` «Entraron N leads. La IA los califica de a {MAX}…» + «Ir a Leads» `link`; nunca sólo un toast.

| ID | Paso | Estado | Qué ve | CA |
|---|---|---|---|---|
| E1 | A-P1 | pausa, `canManage` | Inicio: «Reactiva tu conexión» primera | CA3 |
| E2 | A-P1 | sin pausa o sin `canManage` | Inicio sin la tarjeta | CA3 |
| E3 | A-P2 | pausada, cupo con margen | aviso R1–R2 + «Reactivar» | CA2 |
| E4 | A-P2 | agotado o casi | aviso R1–R3, variante A o B | CA2 |
| E5 | A-P2 | sin `canManage` | aviso sin acciones + «Pídele a…» | CA2 |
| E6 | A-P2 | varias pausadas | aviso con sub-filas | CA2 |
| E7 | A-P2 | reactivada | aviso y tarjeta se van; fila «Activa» | CA2 |
| E8 | A-P2 | error al reactivar | toast `errorText()`; el aviso queda igual | CA2 |
| E9 | A | fila | estado + «Hoy: N de M…»; `day_date` ≠ hoy UTC → 0 (S3) | CA1 |
| E10 | B-P1/P2 | Leads, antes y después | línea de 25 → «Calificaste X. Quedan R…» | CA4 |
| E11 | B | CSV importado | «Entraron N leads…» + «Ir a Leads» | CA4 |

**Claro y oscuro.** Mismos tokens. Sumar a `color-palette.test` `state-watch` sobre `paper-edge` ≥ 4,5 en los dos
temas (no está medido en §4). Borde `hairline` del aviso obligatorio en oscuro; la pieza usa `--illustration-base`.

**Capturas que cierran la revisión** (375 y 1440, claro y oscuro):
1. Entrada, una pausada por límite, Owner (E4, variante elegida) · 2. la misma con rol AE (E5) · 3. Leads con dos
pausadas (E6) · 4. Inicio con la tarjeta sola y con cuatro (E1) · 5. Entrada tras reactivar (E7) · 6. Leads con más
de MAX sin calificar, antes y después de una corrida (E10) · 7. Subir CSV terminado (E11) · 8. 375 con foco de
teclado en «Límite diario» y en la primaria del aviso.
