# Diseño · Sugerencias con contexto (F-023)

## Flujo y usabilidad

Maga · 2026-12-14 · spec D1–D5, CA1–CA3 · patrones P2, P3, P4, P5, P9, P19, X9
**Tarea.** Un founder o líder comercial en escritorio limpia su cola de Sugerencias. Quiere saber por qué le llega cada una, no volver a evaluar lo que ya decidió y sacarse de encima en un gesto las que se repiten. Termina cuando la cola queda vacía y puede ver lo que decidió.

FLUJO ACTUAL (descartar 6 con la misma señal): P1 elige la fila · P2 lee «Por qué ahora» (body sin detector) · P3 E · se repite 6 veces → pasos 6 · decisiones 6 · clics 12 · dudas 3 (¿de dónde sale? ¿ya lo decidí? ¿cuántas iguales quedan?). Ver lo decidido: no existe.
PROBLEMAS:
- U1 · P2 · la línea «Señal:» sólo sale si hay `causalChain` (`queue-why.tsx:87`). En el resto no se ve el origen · Nielsen 1, visibilidad · 3
- U2 · cola · cuando una sugerencia vuelve, no hay rastro de la decisión anterior y se reevalúa · Nielsen 6, reconocer antes que recordar · 3
- U3 · P1–P3 · 6 decisiones iguales en serie y 6 avisos de deshacer apilados · Hick + Nielsen 7, eficiencia · 3
- U4 · tarjeta móvil · el texto se corta a 3 líneas: si la señal va dentro del body, se pierde · Nielsen 1 · 2
FLUJO PROPUESTO: P1 elige una fila (ya ve la señal en la lista) · P2 en el detalle, bloque de grupo: «Descartar las 6» → pasos 2 · decisiones 1 · clics 2 · dudas 1 (¿cuáles entran?, se resuelve con «Ver cuáles»). Ver lo decidido: 1 clic.

**Señal (CA1).** Va en la primera línea de «Por qué ahora», en todas las operativas: «Señal: {etiqueta del detector} · {dato de body}» y, debajo, «Abrir el registro». Si falta el dato: «Señal: {etiqueta} · sin dato». En la fila de la lista, la etiqueta del detector reemplaza el origen genérico, y en la tarjeta móvil va antes del corte de 3 líneas (U4). Nunca una cifra calculada (D3).
**Decididas (CA2).** Arriba de la lista van dos píldoras de vista: «Por decidir | Decididas». No son pestañas de filtro (X9 deja las píldoras para la vista), van en la URL (`?vista=decididas`) y se recuerdan por pantalla (P19). Cada fila de solo lectura muestra título · señal · estado (Aprobada, Descartada, Aplicada, Más tarde) · fecha. Las estratégicas suman «Decidió {nombre}» y «Motivo: {texto}». Al elegir una fila, el panel derecho muestra el mismo «Por qué ahora» sin botones (P9). Al pie, una sola vez, en `text-meta`: «En las sugerencias operativas guardamos solo el estado y la fecha.» (D4). Orden: la más reciente arriba.
**Decisión en grupo (CA3).** Si la sugerencia elegida es elegible y hay al menos una más con el mismo detector que tú puedes decidir, aparece un bloque debajo de los botones ↵ H E:
- «Esta señal se repite en {N} sugerencias.» · «Ver cuáles» abre la lista con casillas, todas marcadas, para sacar alguna · botones «Aprobar las {N}» (outline) y «Descartar las {N}» (ghost). El número se actualiza al desmarcar. Sin atajo de teclado, para que un ↵ no decida un grupo por error. ↵ H E siguen valiendo para la sugerencia sola (D5).
- Si hay excluidas, una línea `text-meta` debajo: «{K} quedan fuera: tienen un cambio propuesto, un formulario, gastan saldo o están asignadas a otra persona.»
- Sin confirmación previa (P5): las N salen juntas de la lista con un solo aviso, «Descartadas {N} · Se aplica en 5 s · Deshacer». Z deshace el grupo entero.
- Resultado: «Descartaste {N} sugerencias.» Si algo falla: «Descartaste {M} de {N}. {N−M} no se pudieron: ya estaban decididas o no tienes permiso.» Las que fallaron vuelven a la cola (P4).
- Móvil: el mismo bloque dentro de la tarjeta, con botones de 44 px y «Ver cuáles» como hoja inferior (P8).
**Estados.** Carga: esqueleto con la geometría de la lista (P2). Error: «No pudimos cargar lo que decidiste. Revisa tu conexión y reintenta.» + Reintentar (P2, P4). Decididas vacía: línea quieta (P3, vista secundaria): «Todavía no decidiste nada. Lo que apruebes o descartes aparecerá aquí.» Sin `canViewStrategy`: no se muestran las estratégicas y al pie va «Tu rol no ve las decisiones de estrategia.» Sin permiso de precios: sin columna Gasta (CA-19).
**Dos caminos para el grupo (elige el PM).** A, recomendado: el bloque dentro del detalle. Mantiene P9 y los atajos, cuesta 2 clics y el usuario sólo descubre el grupo al abrir una de sus sugerencias. B: un encabezado de grupo en la lista con casillas, como en Gmail o Linear. Se ve antes, pero rompe la navegación ↑↓ de P9 y contradice P19 («lote sólo en Tabla»).
**Me aparto de la convención.** No uso selección libre con casillas en toda la lista, como Gmail: el grupo lo arma la señal (D5), y eso le ahorra al usuario decidir qué va junto.
**Lo que no cambiaría.** ↵ H E y Z, la ventana de 5 s, los chips al rechazar propuestas (P16), el vacío «Estás al día» y el «Motivo (opcional)» de las estratégicas.
