# Diseño — sugerencia-resultado (F-024)

## Flujo y usabilidad

Maga · 2026-12-14 · Spec D1–D7 · Patrones: P2, P3, P4, P5, P8, P9, P10. Sin patrones de referencia de Mobbin en el pedido.

**Tarea.** Quién: el AE/SDR o el founder, días después de aceptar una sugerencia, cuando ya sabe si le respondieron.
Qué quiere: «anotar cómo salió, sin buscarla». Terminó: el resultado queda marcado, lo ve su equipo y suma en Métricas.

**FLUJO ACTUAL** (`queue-book.tsx:138`, `OutcomeCapture`): P1 Sugerencias → Para mí · P2 elegir la sugerencia en la
lista · P3 tocar un chip, *antes* de aceptarla · pasos 3 · decisiones 2 · clics 3 · dudas 3 («¿lo ve mi equipo?»,
«¿marco algo que todavía no pasó?», «¿dónde lo veo después?»). Marcar después de aceptar: **no hay camino**.

**PROBLEMAS**
- U1 · tras aceptar · la sugerencia sale de la cola (`status = pending`) y con ella el chip; con D5 (sólo aceptadas) el
  chip queda siempre deshabilitado donde vive y no existe donde hace falta · visibilidad del estado, control · **4**
- U2 · P3 · el chip sólo se monta si la fila trae cadena causal (`causalChain`), que los detectores reales no traen, y
  nunca en celular (`queue-deck.tsx` no lo monta) · flexibilidad, P8 · **3**
- U3 · P3 · cuatro chips apagados junto a ↵ H E en el panel de decisión: ruido sin acción posible · Hick, Krug · 2
- U4 · deshacer = volver a tocar el chip encendido, sin aviso: nadie lo descubre · P5, visibilidad · 2
- U5 · corregir lo de otro (D6) pisa su marca sin que se sepa de quién era · prevención de errores · 2
- U6 · migración: el toast del plan («N migrados · M fuera…») habla en sistema y mezcla «ya registradas» (no se
  pierde nada) con «no aceptadas» (sí quedan fuera) · lenguaje del usuario · 2

**FLUJO PROPUESTO**
- P1 Sugerencias (abre en Para mí) · P2 bloque **«¿Cómo salió?»** debajo de la cola (y de «Estás al día» cuando no hay
  nada: es cuando hay tiempo) · P3 un chip en la fila → guardado · pasos 2 · decisiones 1 · clics 2 · dudas 0.
- Bloque: mis sugerencias **aprobadas** de los últimos 30 días (asignadas a mí o sin asignar, como la cola). Primero
  las sin resultado; después las marcadas, con el chip encendido. Se ven 5 + «Ver todas (N)». Fila = título + cuenta
  + «Hecha hace 3 d» + los 4 chips (Respondió · Objeción · Reunión agendada · Sin respuesta), radiogroup, ≥ 44 px.
- Corregir: tocar otro chip (1 clic); gana el último (D6). Si la marcó otra persona, la fila dice en `text-meta`
  «Marcó Ana · hace 2 d» antes de tocar. Deshacer: toast P5 «Guardado: Respondió · Deshacer» (vuelve al valor
  anterior; si no había, a vacío) o tocar el chip encendido (vuelve a vacío). Sin «¿estás seguro?». Sin atajo Z
  (Z ya es el deshacer de la cola).
- «Editó el borrador» **no se pregunta**: se toma solo de la variante local y se muestra como `text-meta`
  «Con borrador editado». Condición: corregir desde otro dispositivo no lo vuelve a `false` (hoy `p_edited` lo pisaría).
- Panel de decisión (cola): se **quita** `OutcomeCapture`. Al aceptar, el aviso existente suma «Cuando sepas cómo salió,
  márcalo en "¿Cómo salió?"».
- Equipo (`suggestion-board.tsx`): en Hechas y Resueltas solas, columna **Resultado**: chips si la persona puede
  corregir (D6: sin asignar, cualquiera; asignada, dueño, Owner y Sales Leader), texto quieto si no. Mismo toast.

**Qué ve cada rol.** AE/SDR: «¿Cómo salió?» con lo suyo y lo sin asignar; en Equipo, el resultado de lo que ya ve.
Owner/Sales Leader: lo mismo + corrigen cualquier fila en Equipo. Todos: en Métricas sólo agregados (D6).

**Migración local (D3)**, al abrir Sugerencias en cualquier pestaña y ancho (no atada a donde se monta el chip: hoy
sólo existe en escritorio y con cadena causal, U2). Toast neutro, una vez, sólo si hubo algo:
«Subimos 12 resultados que tenías sólo en este navegador. Ahora los ve tu equipo.» + si aplica, segunda línea
«3 quedaron fuera porque esas sugerencias no se aceptaron.» Las «ya registradas» no se cuentan como fuera. Falla
parcial: «No pudimos subir 2; lo intentamos de nuevo la próxima vez que abras Sugerencias.» (P4, P21).

**Métricas** → sección Rendimiento, panel **«Resultado de las sugerencias aceptadas · {trimestre}»** (usa el selector
de trimestre de la cabecera): 4 filas punto + palabra + conteo tabular (P10), en el orden Reunión agendada ·
Respondió · Objeción · Sin respuesta. Debajo, `text-meta`: «N resultados marcados» y, si hay, «Además, K de sugerencias
que se reabrieron (no suman arriba)». Nunca porcentaje sobre «aceptadas» ni tasa: la función no da el total de
aceptadas sin resultado (D4). Una corrección mueve el resultado al período de la última marca (`recorded_at`).

**Estados**
- Cargando: esqueleto de 3 filas (P2); los chips no se tocan hasta que llega el valor.
- Vacío del bloque: sin aprobadas en 30 días, el bloque no aparece. Vacío de Métricas (P3 secundario, sin
  ilustración): «Todavía no hay resultados marcados en {trimestre}. Se marcan en Sugerencias, en "¿Cómo salió?"» + link.
- Error al cargar: «No pudimos cargar tus resultados.» + Reintentar (P2). En Métricas, igual dentro del panel.
- Error al marcar: el chip vuelve a su estado anterior + toast `errorText` (P4). Si la sugerencia se reabrió mientras
  tanto: «Esta sugerencia volvió a estar pendiente: decídela de nuevo para marcar su resultado.»
- Sin permiso de corregir (Equipo): texto quieto «Respondió · marcó Ana», sin chips apagados.

**POR QUÉ ES MEJOR**
- El resultado se marca donde está la sugerencia después de aceptarla, no antes (U1 · visibilidad, D5).
- Mismo bloque en escritorio y celular, con o sin cadena causal (U2 · P8, flexibilidad).
- Un panel de decisión con una sola cosa que decidir (U3 · Hick).
- Deshacer visible con toast, corregir con 1 clic, autor a la vista antes de pisar (U4, U5 · P5, prevención).
- Aviso de migración en palabras del usuario y sin falsas pérdidas (U6 · lenguaje del usuario).

**LO QUE NO CAMBIARÍA:** los 4 chips y sus etiquetas (`OUTCOMES`) · marcar con 1 clic sin formulario · «editado»
automático · el log local intacto · Métricas sin estimaciones.

## Dirección visual
Varo · 2026-12-14 · Superficie: existente · Respeta: D4, D5, D6 + decisiones de Marcelo de hoy. Sin tokens nuevos.
Momento firma: Nokko **pregunta** («¿Cómo salió?», voz de §10) y la respuesta es un toque; el chip elegido se enciende
como un filtro activo (§7), nunca con tinta llena (X5). La cola sigue siendo lo que domina Para mí: el bloque es segundo.

## Jerarquía y layout
- **Para mí:** bloque debajo de la cola (y de «Estás al día»), a 48 px (32 en celular, §5), ancho de la cola. Un Panel
  (§6) hermano de la cola, nunca dentro. Cabecera: `h2` `head` «¿Cómo salió?» + Badge índigo suave «3 sin marcar»
  (sólo si > 0) · debajo `text-meta` «Lo que aprobaste en los últimos 30 días». Filas sin fondo ni sombra,
  `divide-hairline`, `px-5 py-3`.
- **Fila (md+):** grilla `minmax(0,1fr) auto`. Izquierda: título `text-body` 500, 1 línea con truncado (title completo
  en `title`) · `text-meta`: «Cuenta · Hecha hace 3 d» [· «Con borrador editado»] [· «Marcó Ana · hace 2 d»].
  Derecha: los 4 chips en una fila, centrados en vertical. **Celular:** título en 2 líneas, meta, y chips en grilla
  2×2 a todo el ancho (nunca un renglón huérfano de 1 chip).
- **Chip:** píldora `min-h-11` (44 px en todo ancho), `px-4`, `text-body` 500. Apagado: `paper-raised` + borde
  `hairline-firm` + `ink-mid`. Encendido: `accent-brand-soft` + borde índigo + `accent-text` + `Check` 16 delante
  (el estado no depende sólo del color). Sin colores de estado en el chip: un resultado no es salud (P10).
- **«Ver todas (12)»:** Button ghost `sm` al pie del panel; despliega en el lugar (no navega) y pasa a «Ver menos».
- **Equipo** (`suggestion-board.tsx`), sólo con filtro Hechas o Resueltas solas: columna **Resultado** entre Estado
  y Antigüedad, `min-w-[15rem]`, chips en 2×2 tamaño `sm` (36 px; puntero en md+). En la tarjeta de celular, eyebrow
  «Resultado» a todo el ancho debajo de Responsable/Estado, chips 2×2 de 44 px. Sin permiso (D6): texto quieto
  `text-body` «Respondió» + `text-meta` «marcó Ana»; sin resultado: «Sin marcar» `text-meta`. Nunca chips apagados.
- **Métricas → Rendimiento:** Panel «Resultado de las sugerencias aceptadas» (`head`) + `text-meta` «{trimestre}».
  4 filas con filete `hairline`: punto 8 px + palabra `text-body` + conteo `metric-s` tabular alineado a la derecha.
  Puntos: Reunión agendada `state-ok` lleno · Respondió `state-ok` aro 2 px · Objeción `state-watch` · Sin respuesta
  `series-5` (gris: sin respuesta es ausencia, no alarma; nunca `state-alarm`). Sin barras ni proporciones (D4).
  Pie `text-meta`: «18 resultados marcados» · «Además, 2 de sugerencias que se reabrieron (no suman arriba)».
- **Panel de decisión** (`queue-book.tsx:138`): se quita `OutcomeCapture` (y el componente de `suggestions.tsx:262`).

## Componentes
Panel, Badge, Button ghost `sm`, Skeleton, ScreenState (`page.tsx`, `ui/`) · `ui/toggle-group.tsx` `type="single"`
para los chips (radiogroup; si Radix no expone `role="radio"`, `role="radiogroup"` + `aria-checked`) · toast de sonner
existente. Nuevo: `OutcomeChips` (fila de chips reutilizada en «¿Cómo salió?» y Equipo, prop `size`) → P24 [PROPUESTO].

## Estados
| ID | Paso | Estado | Qué ve el usuario | CA |
| E1 | P2 | carga | Skeleton de 3 filas con la geometría real (2 barras de texto + 4 píldoras de 44); chips inertes | CA1 |
| E2 | P2 | vacío | sin aprobadas en 30 d el bloque no se monta; Métricas: línea quieta `text-meta` + link | CA3 |
| E3 | P2 | error de carga | ScreenState dentro del panel: «No pudimos cargar tus resultados.» + Reintentar | CA1 |
| E4 | P3 | marcado | chip encendido al instante (optimista) + toast «Guardado: Respondió» · Deshacer | CA1 |
| E5 | P3 | error al marcar | el chip vuelve a su estado previo + toast `errorText()` | CA1 |
| E6 | P3 | reabierta | toast «Esta sugerencia volvió a estar pendiente…»; la fila sale del bloque al refrescar | CA1 |
| E7 | P2 | marcada por otra persona | chip encendido + «Marcó Ana · hace 2 d» en la meta antes de tocar | CA1 |
| E8 | P1 | migración local | toast neutro (sin icono), 2 líneas, 8 s, una vez por dispositivo; falla parcial igual | CA2 |
| E9 | Equipo | sin permiso | texto quieto «Respondió · marcó Ana»; sin chips | CA1 |

## Textos clave
Los de Maga, sin cambios. Al aceptar, el aviso existente suma 2.ª línea `text-meta`: «Cuando sepas cómo salió,
márcalo en "¿Cómo salió?"». Toast deshacer: acción «Deshacer» (no «Revertir»), mismo plazo que la cola (P5).

## Imagen
Ninguna: es un bloque con datos (§9, «dónde no»).

## Accesibilidad
Cada grupo de chips con `aria-label` «Resultado de: {título}»; flechas entre chips, Tab entra y sale del grupo. Toast
en `aria-live="polite"` con «Deshacer» alcanzable por teclado. «Ver todas» con `aria-expanded`. Punto de Métricas
siempre con su palabra (P10); `series-5` es gráfico con texto al lado. Foco índigo 2 + 2 (§7).
