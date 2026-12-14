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

## Dirección visual
Varo · 2026-12-14 · Superficie: existente · Respeta: D2–D5, flujo de Maga (supuestos A y píldoras), P3 P4 P5 P9 P10 P16 P19, P23 (nuevo)
**Momento firma:** el número del grupo. «Esta señal se repite en **6** sugerencias» con la cifra en `metric-s` (SG 600 20/26,
tabular): es el único dato grande del detalle, es real (cuenta de la cola, D3) y dice el ahorro sin color. Todo lo demás
es tipografía y filete; el índigo sigue siendo sólo ↵ (§11: una acción índigo por vista).
**Jerarquía del detalle (de arriba abajo):** eyebrow → `h2` → «Por qué ahora» (abre con la Señal) → ↵ H E → bloque de grupo.
El bloque va **debajo** y separado por `border-t border-hairline` + 20 px arriba, sin fondo ni tarjeta: plano, para que
se lea como «además», nunca como otra decisión principal. «Por qué ahora» pasa a `paper-edge` `rounded-xl` (hoy
`rounded-lg bg-paper-sunk/60`, fuera de P9 y §6).
**Señal (CA1).** Primera línea de «Por qué ahora», `text-body`: «Señal:» `ink-mid` + etiqueta 600 `ink` + « · » + el dato
en `ink` (la primera oración del `body`, máx. 2 líneas; el resto del body sigue debajo como hoy). Sin Badge ni color:
la etiqueta no es estado (P10). En la fila del libro la etiqueta reemplaza «Sugerencia» en «De dónde»; en la tarjeta móvil
va como `eyebrow` antes del texto cortado a 3 líneas. Detector desconocido: «Sugerencia», nunca la clave cruda.
Etiquetas (una fuente en `src/lib`, con test): `stale_deal`/`deal_stale` Deal sin movimiento · `past_close_date` Cierre
vencido · `meddpicc_gaps` Huecos de MEDDPICC · `no_decision_maker` Sin decisor · `meeting_no_prep` Reunión sin preparar ·
`meeting_no_notes` Reunión sin notas · `late_lead` Lead sin respuesta · `followup_sequence` Seguimiento pendiente ·
`low_coverage` Cobertura de pipeline baja · `account_missing_key` Cuenta sin datos clave · `account_signal` Novedad en la
cuenta · `account_cooling` Cuenta que se enfría · `account_researched` Cuenta investigada · `lead_enriched` Lead
enriquecido · `meeting_prepped` Reunión preparada · `unassigned_accounts` Cuentas sin dueño · `product_qualified` Uso de
producto alto · `usage_drop` Caída de uso · `trial_conversion` Conversión de prueba baja · `registration_expiring`
Registro por vencer · `setup_incomplete` Configuración incompleta · `onboarding_stalled` Puesta en marcha detenida ·
`discoveries` Nuevos descubiertos · `plays_diagnosis` Diagnóstico de plays · `setup_question` Pregunta para configurar.
**Bloque de grupo (CA3).** Renglón 1: frase `text-body` `ink-mid` con la cifra firma. Renglón 2: «Ver cuáles» (ghost `sm`
+ `ChevronDown` vía `IconText`) a la izquierda; a la derecha «Aprobar las 6» outline `sm` y «Descartar las 6» ghost `sm`,
sin `Kbd`. «Ver cuáles» abre debajo (`ui/collapsible.tsx`) filas de 40 px: `ui/checkbox.tsx` + título truncado +
registro en `text-meta`; alto máx. 240 px con el desvanecido de §5. Al desmarcar cambian a la vez la cifra y los botones;
con 0 marcadas los botones van deshabilitados (§7) y la frase dice «Ninguna marcada». «{K} quedan fuera: …» en
`text-meta` al pie del bloque, siempre visible (no dentro de «Ver cuáles»): explica por qué el número no es el total.
**Aviso único (P5).** El mismo toast de la cola (borde izquierdo `primary` = tinta, 3 px, id `queue:group:{detector}`): título
«Descartadas 6», descripción «Se aplica en 5 s», acción «Deshacer»; Z lo deshace entero. Al cerrar: `toast.success`
«Descartaste 6 sugerencias.»; parcial: `toast` neutro (no error: lo hecho, hecho) con «Descartaste 4 de 6. 2 no se
pudieron: …» y las 2 vuelven a su lugar en la lista (P4). Nunca seis avisos apilados.
**Píldoras de vista.** `ui/toggle-group.tsx` «Por decidir 12 | Decididas» arriba a la izquierda del libro, 16 px antes de
él; activo = `accent-brand-soft` + borde índigo (§7). Sólo «Por decidir» lleva conteo (tabular). < md: a todo el ancho,
dos mitades de 44 px.
**Decididas (CA2), sólo lectura.** Mismo libro y misma geometría (filas de 52, cabecera `eyebrow`), columnas: Estado ·
Qué · Fecha. Estado = punto + palabra (P10): Aprobada y Aplicada `state-ok`, Más tarde `state-watch`, Descartada punto
`ink-faint` (descartar no es una alarma). Qué = título 500 + `text-meta` «Señal: etiqueta». Estratégica: segunda línea
`text-meta` «Decidió Ana · Motivo: …» truncada. Fecha `text-meta` tabular a la derecha («12 dic»; «sin dato» si el
sync la tocó). Detalle: eyebrow «Aprobada · 12 dic 2026» + `h2` + «Por qué ahora» igual, sin botones ni bloque de grupo;
la estratégica suma un `dl` «Decidió · Cuándo · Motivo» (sin motivo: «Sin motivo escrito»). La línea D4 va donde hoy van
los atajos (pie del libro), una vez. < md: filas de 64 px apiladas en el papel; tocar abre `ui/drawer.tsx` con el detalle.
**Vacíos y errores.** Carga: `Skeleton` de 8 filas de 52 px con la geometría del libro (P2). Error: ScreenState con el
texto de Maga + Reintentar. Decididas vacía y «Sin permiso» de estrategia: línea quieta `text-meta`, sin ilustración (P3).
**Móvil (375).** El bloque de grupo va en la tarjeta, debajo de los botones, con los mismos tres controles a 44 px:
«Ver cuáles» arriba a todo el ancho; «Aprobar» y «Descartar» en dos mitades. «Ver cuáles» abre `ui/drawer.tsx` con las
casillas (filas de 48) y los dos botones fijos al pie con safe-area (P8). El aviso sube arriba, como hoy (CA8).
**Claro/oscuro.** Sólo tokens: el filete del bloque es `hairline` (#272b33 en oscuro, se ve), la casilla usa
`hairline-firm`; el punto de Descartada es decorativo (la palabra lleva el significado). Sin pares de color nuevos para AA.
**Accesibilidad.** El bloque es `<section aria-label="Decidir en grupo">`; la cifra vive dentro de la frase (se lee
entera); los botones dicen la cifra («Descartar las 6 sugerencias con esta señal» como nombre accesible); «Ver cuáles»
con `aria-expanded`; el cambio de cifra al desmarcar se anuncia en `aria-live="polite"`. Píldoras = `radiogroup`.
**Capturas que cierran la revisión** (1440 y 375, claro y oscuro salvo que se diga): libro con Señal en fila y detalle ·
bloque cerrado · «Ver cuáles» abierto con 1 desmarcada · aviso de grupo con Deshacer · resultado parcial · Decididas con
una estratégica elegida · Decididas vacía · carga · error · móvil con la hoja de casillas (sólo claro).

## Revisión de capturas
Varo · 2026-12-14 · PR #264 · 26 capturas en `docs/design/capturas/sugerencias-contexto/` · estado: V1, V2, V3, V5, V7 y V9 corregidos y recapturados (34), sin revisar; V4, V6 y V8 no se hacen
**Bloquea el merge**
- V1 · detalle · 1440 · con «Ver cuáles» abierto el panel corta la lista: la 6.ª fila queda por la mitad, se pierde
  «1 queda fuera» y no hay desvanecido · brief: lista de 240 px como máx. con el desvanecido de §5 y «K quedan fuera»
  siempre visible · alta · `ver-cuales-1440-light.png`. Para cerrarlo: el panel de detalle crece o scrollea con la
  lista adentro, la lista lleva la máscara de §5 y la recaptura muestra la línea de excluidas.
**Menores (no bloquean)**
- V2 · tarjeta · 375 · el aviso de resultado («Descartaste 4 de 6…», 2 líneas) sale abajo y tapa la barra de
  decisión; el de cuenta regresiva sí sube · CA8: en < md el aviso va arriba · media · `parcial-375-light.png`.
  Mismo `position` que el de cuenta regresiva para los avisos de resultado del grupo.
- V3 · Decididas · 375 y 1440 · carga = 8 barras redondeadas a todo el ancho (no la geometría del libro: cabecera,
  filas de 52 y panel) y error = línea suelta, ambos hechos a mano en `decided-view.tsx` · brief + P2: ScreenState
  con esqueleto del libro · media · `decididas-carga-*`, `decididas-error-*`.
- V4 · tarjeta · 375 · «5 de 8» arriba con «Por decidir 4» en la píldora; tras el grupo el contador salta de 1 a 7.
  Dos cifras que no coinciden en la misma vista · D3 y duda nueva fuera del flujo de Maga · media ·
  `parcial-375-light.png`, `aviso-375-light.png`. Lo decide Maga (contador de avance o de pendientes).
- V5 · bloque de grupo · 375 · no verificable: las capturas son de página completa y dibujan lo fijo (barra de
  decisión, hoja, aviso) a mitad de página; la barra tapa «Ver cuáles» · brief: «Ver cuáles» a todo el ancho a 44 px
  · media · `grupo-375-*`. Recapturar a 375×812 con el bloque a la vista.
- V6 · aviso · 1440 oscuro · el toast sigue claro (fondo blanco, Deshacer negro) sobre la página oscura · §claro/
  oscuro: sólo tokens · baja, viene de antes (Toaster sin tema) · `aviso-1440-dark.png`.
- V7 · «Ver cuáles» · 1440 · abierto, el `ChevronDown` no gira; nada visual dice que se puede cerrar · brief:
  `aria-expanded` (está) + estado visible · baja · `ver-cuales-1440-light.png`.
- V8 · casillas · 1440 y 375 · la segunda línea repite «Pipeline» en las 6 filas: no distingue nada · brief:
  registro en `text-meta` · baja · `ver-cuales-1440-light.png`, `hoja-casillas-375-light.png`. Sin dato propio,
  se quita la línea.
- V9 · Decididas · fila estratégica · «Motivo: Sin motivo escrito» en la fila · brief: «Sin motivo escrito» sólo en
  el `dl` del detalle; en la fila sin motivo queda «Decidió Leo Demo» · baja · `decididas-1440-light.png`.
**No verificado (falta captura):** detector desconocido («Sugerencia», sin grupo) · sin `canViewStrategy` · sin
permiso de precios (sin columna Gasta) · 0 marcadas («Ninguna marcada», botones apagados) · Decididas vacía 375
oscuro (las vacías y carga/error sólo están en claro).
**Corregido en el brief:** el borde del aviso es `primary` (tinta), como el resto de la cola; el código ya estaba bien.
