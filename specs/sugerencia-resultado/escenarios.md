# Escenarios — sugerencia-resultado (F-024)
Revisado: 2026-12-14 · Carril: GRANDE · Total: 25 (ALTA 20 · MEDIA 4 · BAJA 1)
Los IDs son T1..T25 (no E) para no chocar con los estados E1–E9 de Varo. Sin ficha de cierre en el pedido: nada se da por cubierto fuera de acá.

## Matriz de cobertura
| Origen | Escenarios |
| CA1 (base por empresa, lo ve el equipo con permiso) | T1, T2, T3, T5, T17, T21 |
| CA2 (migración local sin pérdida ni duplicados) | T8, T9, T10 |
| CA3 (Métricas ligadas a aceptadas) | T11, T12, T16 |
| CA4 (otra empresa no ve ni escribe) | T4 |
| CA5 (chequeos, migración re-ejecutable, journal) | T20 |
| S5 (orden migración → código) · S12 (tests PGlite) | T20 |
| S7 (log local intacto, idempotente) · S13 (migra y guarda fecha) | T8, T9 |
| S8 (org_id lo fija el trigger) | T4 |
| S9 (aceptada = approved/resolved) | T2, T12 |
| S10 (escritura sólo por la función, una fila) | T5, T9 |
| S11 (políticas y lectura según D6) | T3, T17 |
| D5 sólo tras aceptar | T2, T6 |
| D6 un resultado, gana el último | T5, T15, T21 |
| D8 resueltas solas sólo desde Equipo | T17 |
| D9 bloque debajo de la cola, 30 días | T1, T22 |
| D10 Métricas sin separar editado; migración al abrir /inbox | T8, T11 |
| E1 | T25 · E2 | T22 · E3 | T23 · E4 | T1, T16 · E5 | T7 · E6 | T6 · E7 | T21 · E8 | T8, T10 · E9 | T17 |
| P1–P3 (flujo de Maga) | T1, T8, T24 |
| Regresión: cola de decisión (ADR-002) | T18 |
| Regresión: `suggestions` grants/RLS (ADR-001) y tablero Equipo | T19 |
| Regresión: Métricas existentes | T11 |

## Escenarios

### T1 · Marco cómo salió una sugerencia que aprobé · FELIZ · ALTA
Cubre: CA1 · D9 · P1–P3 · E4
Dado: una AE aprobó hace 3 días una sugerencia asignada a ella, sin resultado
Cuando: abre Sugerencias (Para mí), baja al bloque «¿Cómo salió?» y toca «Respondió»
Entonces: el chip se enciende al instante con check, aparece el toast «Guardado: Respondió · Deshacer», el badge «sin marcar» baja en 1 y la fila pasa a las marcadas. En la base hay una fila con `recorded_by` = ella y `org_id` de su empresa. Un Sales Leader de la misma empresa ve ese resultado.
Se verifica: MANUAL (preview) + AUTO integración PGlite (`suggestion-outcomes.pg.test.ts`)

### T2 · No se puede marcar lo que no se aceptó · PERMISOS · ALTA
Cubre: CA1 · D5 · S9
Dado: sugerencias en estado `pending`, `snoozed` y `dismissed`, y otras en `approved` y `resolved`
Cuando: se intenta registrar un resultado sobre cada una (por la función `record_suggestion_outcome`, y a mano con INSERT directo)
Entonces: sobre pending/snoozed/dismissed falla con error de permiso y no queda fila; sobre approved y resolved pasa. Marcar no NULL sobre una des-aceptada también falla. La UI no ofrece chips en una sugerencia no aceptada.
Se verifica: AUTO integración (PGlite) · MANUAL la parte de UI

### T3 · Una AE no toca lo asignado a otro; el líder sí · PERMISOS · ALTA
Cubre: CA1 · D6 · S11
Dado: una sugerencia aprobada asignada a la AE-2 con resultado marcado, y otra aprobada sin asignar
Cuando: la AE-1 intenta leerla y corregirla; después lo intentan Sales Leader y Owner
Entonces: la AE-1 no ve el resultado de la asignada a AE-2 (ni por tabla ni en Equipo) pero sí lee y corrige el de la sin asignar. Sales Leader y Owner leen y corrigen ambas. UPDATE de `suggestion_id`, `org_id` o `recorded_by` falla; DELETE de `authenticated` falla.
Se verifica: AUTO integración (PGlite) · MANUAL con cuentas AE y Sales Leader

### T4 · Alguien de otra empresa no ve ni escribe nada · PERMISOS · ALTA
Cubre: CA4 · S8
Dado: empresa A con resultados y un usuario que es miembro sólo de B (y otro miembro de A y B, trabajando en A)
Cuando: el de B intenta leer, insertar y actualizar resultados de A y llama `suggestion_outcome_counts(A)`; el miembro doble pasa `org_id` de B al insertar en A
Entonces: B no lee ni escribe (42501 en la función de conteo); `anon` no tiene privilegios; el `org_id` queda el de la sugerencia (A) y el conteo de A no suma nada de B.
Se verifica: AUTO integración (PGlite)

### T5 · Dos personas marcan lo mismo: gana la última · DOMINIO · ALTA
Cubre: CA1 · D6 · S10
Dado: una sugerencia aprobada sin asignar; AE-1 marcó «Respondió»
Cuando: AE-2 marca «Objeción» (y después AE-1 repite «Objeción», mismo valor)
Entonces: una sola fila por sugerencia; el valor es «Objeción»; `recorded_by` y `recorded_at` son los del último que marcó, incluso cuando el valor no cambia (O9). Con `recorded_by` o `recorded_at` falsos desde el cliente, el servidor los pisa con `auth.uid()` y `now()`.
Se verifica: AUTO integración (PGlite)

### T6 · Marco una sugerencia que se reabrió mientras tanto · FALLO · ALTA
Cubre: CA1 · D5 · E6
Dado: la AE tiene el bloque abierto; otra persona reabrió esa sugerencia (volvió a `pending`)
Cuando: la AE toca un chip
Entonces: no se guarda nada; el chip vuelve a su estado previo y sale «Esta sugerencia volvió a estar pendiente: decídela de nuevo para marcar su resultado.»; al refrescar la fila sale del bloque.
Se verifica: MANUAL (dos sesiones) + AUTO integración (rechazo en PGlite)

### T7 · Falla el guardado y el chip vuelve atrás · FALLO · ALTA
Cubre: CA1 · E5
Dado: la AE sin conexión (o servicio caído) frente a una fila sin resultado
Cuando: toca «Reunión agendada»
Entonces: el chip se enciende un instante y vuelve a apagado; aparece el toast con el error (`errorText`), sin mensaje técnico; nada queda guardado; al volver la conexión y tocar de nuevo se guarda.
Se verifica: MANUAL (modo offline del navegador) + AUTO unitario del manejo de error del componente

### T8 · Primera vez que abre Sugerencias con resultados locales · FELIZ · ALTA
Cubre: CA2 · S13 · D10 · E8 · P1
Dado: un navegador con log local de N=4 sugerencias aceptadas y M=2 no aceptadas (una `pending`, una `dismissed`), sin marca de migración
Cuando: la persona abre /inbox (cualquier pestaña, en 375 px y en escritorio)
Entonces: se suben 4 filas con su fecha original (`recorded_at` = `at`, nunca futura); las 2 no aceptadas no se suben; un toast neutro de 2 líneas: «Subimos 4 resultados… Ahora los ve tu equipo.» + «2 quedaron fuera porque esas sugerencias no se aceptaron.»; la marca guarda fecha ISO; el log local sigue intacto.
Se verifica: MANUAL (sembrar localStorage) + AUTO unitario (selección: filtra por marca y por aceptadas, cuenta lo de afuera)

### T9 · Volver a correr la migración no duplica · BORDE · ALTA
Cubre: CA2 · S7 · S10
Dado: la migración de T8 ya corrió
Cuando: la persona recarga, abre Sugerencias en dos pestañas a la vez, y otra persona entra en el mismo navegador con otra sesión
Entonces: no hay filas duplicadas (UNIQUE por sugerencia) ni toast repetido; un resultado ya marcado en la base por el equipo no se pisa con el local; entradas locales nuevas posteriores a la marca sí se suben; el segundo usuario migra con su propia marca.
Se verifica: AUTO integración (`INSERT … ON CONFLICT DO NOTHING` como authenticated) + MANUAL dos pestañas

### T10 · La migración falla a medias · FALLO · ALTA
Cubre: CA2 · E8
Dado: 5 resultados locales aceptados; la red falla después de subir 3
Cuando: se abre Sugerencias
Entonces: las 3 quedan; toast «No pudimos subir 2; lo intentamos de nuevo la próxima vez que abras Sugerencias.»; la marca NO avanza; al reabrir se suben las 2 restantes sin duplicar las 3.
Se verifica: MANUAL (cortar red a mitad) + AUTO unitario (error en una fila no frena las demás)

### T11 · Métricas cuenta lo marcado por tipo · FELIZ · ALTA
Cubre: CA3 · D4 · D10 · E4
Dado: en el trimestre hay 18 resultados de aceptadas (mezcla de tipos, algunos con borrador editado) de varias personas
Cuando: un AE y un Sales Leader abren Métricas → Rendimiento
Entonces: ambos ven el panel «Resultado de las sugerencias aceptadas · {trimestre}» con 4 filas (Reunión agendada, Respondió, Objeción, Sin respuesta), punto + palabra + conteo; pie «18 resultados marcados»; el total coincide con la base; ningún porcentaje ni tasa; no se separa editado. Cambiar el trimestre cambia la cifra. Lo que ya mostraba Métricas sigue igual. Una corrección mueve el resultado al período de su última marca.
Se verifica: AUTO integración (`suggestion_outcome_counts`) + MANUAL

### T12 · Una sugerencia reabierta no suma a las aceptadas · BORDE · ALTA
Cubre: CA3 · S9
Dado: una sugerencia con resultado «Respondió» que después volvió a `pending`
Cuando: se abre Métricas
Entonces: no suma en las 4 filas; aparece aparte «Además, 1 de sugerencias que se reabrieron (no suman arriba)»; la fila de la base se conserva; si se vuelve a aprobar, vuelve a sumar arriba.
Se verifica: AUTO integración (PGlite) + MANUAL

### T13 · Recargo la página justo después de marcar · NAVEGACIÓN · ALTA
Cubre: CA1 · E4
Dado: la AE acaba de marcar «Objeción» y el toast sigue visible
Cuando: aprieta F5
Entonces: el chip sigue encendido (viene de la base), no hay segunda escritura (una sola fila, mismo `recorded_at`), no reaparece el toast ni se reabre el estado anterior.
Se verifica: MANUAL

### T14 · Atrás y adelante después de marcar · NAVEGACIÓN · ALTA
Cubre: CA1 · P3
Dado: la AE marcó una fila y navegó a Métricas
Cuando: vuelve con Atrás a Sugerencias y luego Adelante
Entonces: el bloque muestra el resultado marcado sin volver al valor anterior; no se dispara ninguna escritura ni migración nueva; Métricas muestra el conteo actualizado.
Se verifica: MANUAL

### T15 · La misma sugerencia en dos pestañas · NAVEGACIÓN · ALTA
Cubre: D6 · CA1 · E4
Dado: pestaña 1 y pestaña 2 de la misma persona, abiertas sobre la misma fila sin resultado
Cuando: en la 1 marca «Respondió»; en la 2 (desactualizada) marca «Sin respuesta»; después toca «Deshacer» en el toast viejo de la 1
Entonces: gana la última marca («Sin respuesta»), sin filas duplicadas; el «Deshacer» viejo no revive un valor más viejo que el vigente ni deja un registro fantasma (si no puede aplicarse, avisa); al recargar cualquier pestaña se ve un solo estado.
Se verifica: MANUAL (dos pestañas)

### T16 · Deshacer devuelve el valor anterior · DOMINIO · ALTA
Cubre: CA3 · E4 · D2
Dado: una fila sin resultado y otra que ya tenía «Respondió»
Cuando: marca «Objeción» en cada una y toca «Deshacer» en el toast; también toca el chip encendido para apagarlo
Entonces: la primera vuelve a vacío, la segunda vuelve a «Respondió»; apagar el chip lo deja vacío. La fila de la base se conserva con `outcome` NULL (no se borra) y Métricas no la cuenta. Deshacer vale aunque la sugerencia se haya des-aceptado.
Se verifica: AUTO integración (PGlite) + MANUAL (teclado alcanza «Deshacer»)

### T17 · En Equipo, quien no puede corregir ve texto, no chips · PERMISOS · ALTA
Cubre: CA1 · D6 · D8 · E9 · S11
Dado: en Equipo, filtros Hechas y Resueltas solas, con una sugerencia asignada a AE-2 (marcada por Ana) y una sin asignar
Cuando: AE-1 abre Equipo; luego Sales Leader
Entonces: AE-1 ve en la asignada «Respondió» + «marcó Ana», sin chips apagados, y chips en la sin asignar; Sales Leader ve chips en todas. Las «resueltas solas» sólo se marcan desde Equipo (no aparecen en «¿Cómo salió?» de Para mí). Columna «Resultado» sólo con esos dos filtros.
Se verifica: MANUAL (cuentas AE y Sales Leader)

### T18 · Regresión: decidir en la cola sigue igual · REGRESIÓN · ALTA
Cubre: ADR-002 · D9 · P1
Dado: Para mí con sugerencias pendientes
Cuando: aprueba, pospone, descarta y deshace (Z) con teclado (↵ H E) y con mouse
Entonces: se comporta como antes, sin chips de resultado en el panel de decisión; al aprobar, el aviso suma «Cuando sepas cómo salió, márcalo en "¿Cómo salió?"»; la sugerencia aprobada aparece en el bloque; el bloque queda debajo de la cola (y de «Estás al día») sin empujar la decisión.
Se verifica: MANUAL + AUTO unitario/e2e existentes de la cola si los hay

### T19 · Regresión: `suggestions` y Equipo no cambian de permisos · REGRESIÓN · ALTA
Cubre: ADR-001 · CA1
Dado: la migración aplicada
Cuando: un AE intenta cambiar `status`, `assigned_to` o `org_id` de una sugerencia desde el navegador; se abre el tablero Equipo sin filtros de resultado
Entonces: las acciones de `suggestions` siguen sólo desde el servidor (mismos grants y políticas que antes); el tablero muestra lo mismo que antes para cada rol; no hay columnas nuevas en `suggestions`.
Se verifica: AUTO integración (test de grants existente + foto de permisos antes/después) + MANUAL

### T20 · La migración es re-ejecutable y los chequeos pasan · REGRESIÓN · ALTA
Cubre: CA5 · S5 · S12
Dado: el PR con `0130` (y `0131` del comentario)
Cuando: se corre la migración dos veces y `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`
Entonces: sin error en la segunda corrida; entrada agregada al final del journal sin tocar las anteriores; existen los tests O1, O2, O3/D6, O5, O6, O9, O11 y CA4; no se tocó ningún archivo NUNCA ni autogenerado; la foto de permisos tras aplicar incluye tabla y las 3 funciones; el código se publica sólo después de aplicar la migración.
Se verifica: AUTO (CI) + MANUAL (revisión de la foto y del orden)

### T21 · Veo quién marcó antes y si el borrador fue editado · BORDE · MEDIA
Cubre: CA1 · D6 · E7
Dado: una sugerencia sin asignar que Ana marcó hace 2 días, con borrador editado
Cuando: AE-2 abre «¿Cómo salió?» y después corrige tocando otro chip
Entonces: antes de tocar, la fila dice «Marcó Ana · hace 2 d» y «Con borrador editado»; al corregir pasa a nombre de AE-2; el «editado» se conserva (ver DECISIONES_PM 2).
Se verifica: MANUAL

### T22 · Sin sugerencias aprobadas · BORDE · MEDIA
Cubre: CA3 · E2 · D9
Dado: una cuenta nueva, o una sin aprobadas en 30 días, o con una aprobada hace 31 días
Cuando: abre Para mí y Métricas
Entonces: el bloque «¿Cómo salió?» no aparece (la de 31 días tampoco); Métricas dice «Todavía no hay resultados marcados en {trimestre}…» con link a Sugerencias, sin ceros engañosos ni porcentajes.
Se verifica: MANUAL

### T23 · No cargan los resultados · FALLO · MEDIA
Cubre: CA1 · CA3 · E3
Dado: la base responde con error al abrir el bloque y Métricas
Cuando: la persona abre Sugerencias y Métricas
Entonces: dentro del panel «No pudimos cargar tus resultados.» + Reintentar (el resto de la pantalla funciona); Reintentar carga bien al volver el servicio; sin cifras inventadas (D4: «sin dato»).
Se verifica: MANUAL (cortar red / bloquear la petición)

### T24 · Celular de 375 px y sólo teclado · BORDE · MEDIA
Cubre: P2 · P3 · D9 · accesibilidad de diseno.md
Dado: pantalla de 375 px y una sesión sólo con teclado, con 7 aprobadas (2 sin marcar)
Cuando: recorre el bloque, marca, corrige y usa «Ver todas (7)»
Entonces: chips en grilla 2×2 de 44 px sin desborde horizontal ni chip huérfano; Tab entra y sale del grupo y las flechas mueven entre chips; el foco se ve; «Ver todas» tiene `aria-expanded` y despliega en el lugar; toast con «Deshacer» alcanzable por teclado; estado no depende sólo del color (check); se ven 5 primero, las sin resultado arriba.
Se verifica: MANUAL (devtools 375 px) + AUTO unitario (roles/aria si el repo tiene tests de componentes)

### T25 · Carga del bloque · BORDE · BAJA
Cubre: CA1 · E1
Dado: conexión lenta
Cuando: se abre Para mí
Entonces: esqueleto de 3 filas con la forma real; los chips no responden al toque hasta que llega el valor; no hay salto de layout al llegar.
Se verifica: MANUAL (throttling)

## Prueba antes del merge
Preview con migración aplicada y cuentas Owner, Sales Leader, AE-1 y AE-2 (datos de prueba, nunca reales).
1. (CA2, S13) Sembrar en localStorage 4 aceptadas + 2 no aceptadas, abrir /inbox a 375 px: ver el toast con «4» y «2 quedaron fuera»; recargar: no se repite ni duplica (T8, T9).
2. (CA2) Cortar la red a mitad de otra migración: ver el aviso de falla parcial y que al reabrir se completan (T10).
3. (CA1) Como AE-1, aprobar una sugerencia y marcarla en «¿Cómo salió?»; F5, Atrás y Adelante: queda igual (T1, T13, T14).
4. (CA1, D6) Entrar como Sales Leader en otra ventana: ver el resultado de AE-1; como AE-2 en una asignada a AE-1: no se ve ni se corrige (T3, T17).
5. (D6) Dos pestañas, misma fila: marcar distinto en cada una y deshacer en la vieja; queda un solo valor, el último (T5, T15, T16).
6. (CA1, D5) Reabrir una sugerencia desde otra sesión y tocar un chip en la vieja: aviso de pendiente, nada guardado (T6, T2).
7. (CA3) Abrir Métricas con AE y con líder: mismas 4 cifras, sin porcentajes; reabrir una marcada: pasa a «se reabrieron» (T11, T12).
8. (CA1, accesibilidad) 375 px y sólo teclado: Tab, flechas, «Deshacer», «Ver todas» (T24).
9. (Regresión) Decidir en la cola con ↵ H E y Z; ver la 2.ª línea del aviso y el bloque debajo (T18).
10. (CA4, CA5) Con un usuario de otra empresa: no ve nada; revisar la foto de permisos y que lint, tsc, test y build estén verdes (T4, T19, T20).
