# Escenarios — cola única («Sugerencias»)
Revisado: 2026-12-11 · Carril: GRANDE · Total: 24 (ALTA 19 · MEDIA 5 · BAJA 0)
Tests: vitest (sin e2e en el repo). AUTO = vitest en `src/lib/*.test.ts` o `src/components/*.test.tsx` (archivos a crear los nombra el plan: `decision-queue.test.ts`, loader con fake client, `decideApprovalNow`). 375/1440 px y navegador: MANUAL.

## Matriz de cobertura
| Origen | Escenarios |
|---|---|
| CA1 · CA16 | T1, T2, T15 |
| CA2 · CA10 | T20 |
| CA3 · CA15 | T3, T4, T5, T6 |
| CA4 · CA14 · CA17 | T9, T10, T22 |
| CA5 (S8) | T8, T5 |
| CA6 (S7, S9) | T13 |
| CA7 · duda de Maga «¿ya se ejecutó?» | T11, T12 |
| CA8 · CA9 | T19 · T21 |
| CA11 (S12) | T18 |
| CA12 · S20 | T22 |
| CA13 | T14, T16 |
| S6 · S10 · S11 · S15 · S16 · S17 · S18 · S19 · S21 | T3 · T9 · T17 · T4,T5 · T6,T13 · T7 · T24 · T2,T15 · T5 |
| E1–E4 · E5–E6 · E7–E9 | T22 · T1,T23 · T9,T10 |
| E10–E11 · E12–E13 · E14 | T11,T12 · T2 · T17 |
| E15 · E16 · E17 | T13,T16 · T7 · T21 |
| Regresión: sugerencia (`decideSuggestionCore`), `/approvals` historial y alta manual, deshacer 24 h de estrategia, chat del Agente, Inicio (reuniones, tareas, Gmail) | T24, T14, T22 |

## Escenarios
### T1 · Un ítem por cuenta con sus pasos · FELIZ · ALTA · Cubre: CA1 · E6
Dado: un líder con el piloto automático pendiente en una cuenta con 2 pasos que gastan, más la sugerencia `account_researched` de esa cuenta. Cuando: abre Sugerencias.
Entonces: ve un solo ítem «Piloto automático» con los 2 pasos y su costo («sin dato» si falta); la sugerencia de la cuenta no suma otra fila; el número cuenta 1 por esa cuenta.
Se verifica: AUTO unitario (`decision-queue.test.ts`: agrupa por `args.account_id`) + MANUAL en preview.
### T2 · Quitar, devolver y confirmar pasos del piloto · FELIZ · ALTA · Cubre: CA16 · CA1 · E12 · E13 · S19
Dado: ítem del piloto con 3 pasos. Cuando: quita el paso 2, lo devuelve, lo vuelve a quitar, confirma y deja pasar los 5 s; en otra corrida quita los 3.
Entonces: el total y «Confirmar N pasos» se recuentan en cada cambio; al vencer la ventana se confirman 2 y se cancela 1 (`decidePending`); el piloto no re-propone el cancelado (23505, índice 0107); sin pasos la principal queda apagada con «Quita menos pasos o cancela».
Se verifica: AUTO integración (piloto + PGlite, `autopilot*.test.ts`) y componente; MANUAL el texto.
### T3 · El aprobador aplica y la doble decisión aplica una vez · PERMISOS · ALTA · Cubre: CA3 · S6
Dado: owner, sales_leader y deal_desk con una aprobación pendiente. Cuando: la aplica desde la cola; en otra pestaña la aplica otra vez.
Entonces: se decide por `decideApprovalNow` (nunca `update` del navegador); el deal se mueve una sola vez; la segunda recibe «ya decidida».
Se verifica: AUTO integración (`decideApprovalNow`: claim antes de mover el deal; rol AE rechazado con «Tu rol no permite esta acción»).
### T4 · AE y SDR no ven lo que no pueden decidir · PERMISOS · ALTA · Cubre: CA3 · CA15 · S15
Dado: org con aprobaciones, cambios de estrategia y acciones pendientes de otra persona. Cuando: entra un AE o un SDR.
Entonces: no ve aprobaciones ni cambios de estrategia, ni acciones ajenas; ninguno suma a su número ni a su mail o briefing.
Se verifica: AUTO unitario (loader con fake client que graba filtros: `org_id`, `status=pending`, `user_id`, rol).
### T5 · Deal desk: sólo `products`, precios sólo con `canPrice` · PERMISOS · ALTA · Cubre: CA15 · CA5 · S8 · S15 · S21
Dado: cambios de estrategia sobre `products`, otra tabla y `product_price`, y una aprobación. Cuando: entra deal_desk, y después un sales_leader sin `canPrice`.
Entonces: deal_desk ve sólo `products` y sus aprobaciones, y mail y briefing ahora las cuentan; el precio sólo le llega a quien `canPrice`; op manual sólo owner o sales_leader. Lectura con `fetchAll`, sin `.limit(50)`.
Se verifica: AUTO unitario (loader privilegiado: el filtro explícito es la única barrera).
### T6 · El líder decide cambios de estrategia con su sesión · FELIZ · ALTA · Cubre: CA15 · S16
Dado: sales_leader con 1 cambio de estrategia pendiente en la cola. Cuando: aplica, y en otro caso rechaza o marca «Lo hice a mano».
Entonces: el ítem cuenta en el número; cada acción va por `applyStrategyChange`/`rejectStrategyChange`/`doneByHandStrategyChange` con su sesión; ningún cliente privilegiado ni Telegram lo decide.
Se verifica: AUTO unitario (la cola llama sólo esas funciones) + MANUAL en preview.
### T7 · Aplicar pisaría un valor escrito por una persona · BORDE · ALTA · Cubre: S17 · E16
Dado: cambio de estrategia cuyo destino editó una persona. Cuando: el líder aplica y el servidor devuelve `needs_confirmation`.
Entonces: el ítem vuelve con «¿Sustituir un valor escrito por una persona?»; `overwrite: true` sólo tras «Sustituir»; con «Dejar el mío» no se escribe nada.
Se verifica: AUTO componente (cola) + unitario del payload; MANUAL el texto.
### T8 · Mismo número en cola, Inicio, briefing y mail · DOMINIO · ALTA · Cubre: CA5 · S8
Dado: una persona con 1 sugerencia, 1 acción, 1 aprobación, 1 cambio y 1 piloto de 2 pasos. Cuando: se ve el número en la cola, Inicio, briefing, mail diario y el total del agente.
Entonces: en los cinco lugares es 4 más el piloto = 5 (1 por cuenta); no cuenta reuniones, tareas ni respuestas de Gmail.
Se verifica: AUTO unitario (`queueCount(loadDecisionQueue(...))` es el único cálculo; los lectores lo importan).
### T9 · Una fuente no se pudo leer · FALLO · ALTA · Cubre: CA4 · S10 · E7 · E8
Dado: falla la lectura de aprobaciones con las demás vacías; en otro caso fallan todas. Cuando: se abre Sugerencias o Inicio.
Entonces: franja «No pude leer las aprobaciones. Lo demás está abajo.» + «Reintentar»; titular «Al menos N»; si todas fallan, error con `errorText()`. Nunca «Estás al día».
Se verifica: AUTO unitario (contrato `failed`) y componente.
### T10 · Cola vaciada: «Estás al día» · FELIZ · ALTA · Cubre: CA4 · E9
Dado: cola con 1 ítem, todas las fuentes leídas. Cuando: lo decide y vence la ventana.
Entonces: «Estás al día» con «Buscar sugerencias ahora» e «Ir al pipeline»; en 375 no queda «Todo decidido».
Se verifica: AUTO componente + MANUAL a 375 y 1440.
### T11 · Deshacer dentro de 5 s, igual en móvil y escritorio · FELIZ · ALTA · Cubre: CA7 · E10 · duda de Maga
Dado: un ítem que gasta. Cuando: lo confirma, mira la cuenta regresiva y toca «Deshacer» (o Z); en otro caso espera los 5 s.
Entonces: con deshacer vuelve a su lugar y no se ejecutó nada ni se gastó; al vencer se ejecuta una vez; la selección pasa al siguiente y el foco no cae al `body`.
Se verifica: AUTO unitario (timers falsos: nada se ejecuta antes de la ventana) + MANUAL a 375 y 1440.
### T12 · La decisión falla · FALLO · ALTA · Cubre: CA7 · E11
Dado: servidor caído o sesión vencida al vencer la ventana. Cuando: la decisión se envía.
Entonces: la fila vuelve a su lugar seleccionada con el error en `errorText()`; no queda decidida a medias ni se gasta.
Se verifica: AUTO componente (mutación rechazada).
### T13 · Se decide en Telegram · DOMINIO · ALTA · Cubre: CA6 · E15 · S7 · S9 · S16
Dado: ítem abierto en la app y en Telegram. Cuando: se confirma en Telegram; la app vuelve al foco o pasan 30 s. En Telegram se prueba una aprobación y un cambio de estrategia.
Entonces: el ítem sale de la cola sin recargar a mano y el abierto dice «Ya se decidió en otro lugar»; Telegram no decide aprobaciones ni cambios de estrategia.
Se verifica: AUTO unitario (refresco por foco, 30 s e invalidación; `webhook.ts` no tiene esos decisores) + MANUAL con el bot.
### T14 · Chat del Agente y cola se mantienen en sincronía · DOMINIO · ALTA · Cubre: CA13 · CA2
Dado: una acción propuesta en el chat. Cuando: se decide en el chat y, en otro caso, en la cola.
Entonces: aparece en las dos partes; decidida en una, la otra la muestra decidida («Decidido en Sugerencias»); `decidePending` reclama y nunca corre dos veces.
Se verifica: AUTO integración (doble decisión aplica una vez) + MANUAL.
### T15 · NAVEGACIÓN dentro de la ventana de 5 s · NAVEGACIÓN · ALTA · Cubre: CA7 · CA16 · S19
Dado: ítem confirmado y piloto con un paso quitado, ventana abierta. Cuando: recarga (F5), vuelve atrás/adelante o cierra la pestaña antes de los 5 s.
Entonces: no se decide ni se gasta nada (dirección segura); el ítem sigue en la cola; el paso quitado reaparece; ninguna cancelación parcial.
Se verifica: MANUAL en preview; AUTO unitario de «salir sin confirmar no cancela».
### T16 · NAVEGACIÓN después de decidir y en otra pestaña · NAVEGACIÓN · ALTA · Cubre: CA13 · CA6 · E15
Dado: ítem recién decidido (ventana vencida), mismo enlace abierto en otra pestaña. Cuando: F5, atrás y adelante; en la otra pestaña intenta decidirlo.
Entonces: el ítem no vuelve ni se escribe una segunda vez; la otra pestaña dice «Ya se decidió en otro lugar»; sin registro fantasma.
Se verifica: MANUAL; AUTO integración de la segunda escritura (claim).
### T17 · Lectura que gasta deja su resultado · DOMINIO · ALTA · Cubre: S11 · E14
Dado: acción de `SPENDING_READS` confirmada desde la cola. Cuando: vence la ventana y corre.
Entonces: bloque «Resultado» completo arriba de la lista hasta «Cerrar»; fuera del número; no se pierde lo pagado.
Se verifica: AUTO componente + MANUAL.
### T18 · Sin grants ni escrituras desde el navegador · REGRESIÓN · ALTA · Cubre: CA11 · S12
Dado: el repo con la cola. Cuando: corren los tests.
Entonces: los tests de 0118 (ADR-001) siguen en verde y ningún archivo de la cola escribe `suggestions`, `agent_pending_actions` ni `approvals` con el cliente del navegador.
Se verifica: AUTO unitario (guarda de fuente) + `npm test`.
### T19 · 375 px: botones libres y leyenda · FELIZ · ALTA · Cubre: CA8
Dado: móvil a 375 px con sugerencia, acción y piloto. Cuando: recorre el mazo.
Entonces: botones de palabra fijos, nunca tapados; leyenda «→ sí · ← no · ↑ más tarde» sólo en sugerencias, «Esta carta se decide con botones» en el piloto, que no se desliza.
Se verifica: MANUAL a 375 px.
### T20 · Origen en palabras y sin texto de máquina · REGRESIÓN · MEDIA · Cubre: CA2 · CA10
Dado: acciones `mcp`, `agent` y `autopilot`. Cuando: se listan.
Entonces: «Asistente de IA», «Agente», «Piloto automático», un nombre por origen; ningún texto dice «Bandeja», «Hoy → Pendientes del agente» ni «gasta ia».
Se verifica: AUTO unitario (etiqueta por `source` + búsqueda de cadenas en `src/`).
### T21 · Pregunta sin «Marcar como hecha» · BORDE · MEDIA · Cubre: CA9 · E17
Dado: una sugerencia que es pregunta. Cuando: se abre el detalle.
Entonces: la principal es «Responder con el agente»; no hay «Marcar como hecha» ni texto que nombre un botón inexistente.
Se verifica: AUTO componente.
### T22 · Inicio resume y no decide · REGRESIÓN · MEDIA · Cubre: CA12 · CA14 · CA17 · S20 · E1–E4
Dado: Inicio con cola, con cola vacía y cargando. Cuando: se abre Inicio y la campana de Avisos.
Entonces: línea con número, la más urgente y «Ver todas» a `/inbox`, sin botones; esqueleto sin saltos; vacía «Nada espera tu decisión»; «Ahora» sin sugerencias; Avisos sin botones; reuniones, tareas y Gmail siguen fuera del número.
Se verifica: AUTO componente (`guide-card`, `homeFocus`) + MANUAL a 375 y 1440.
### T23 · 1440 y 768 px: el libro · FELIZ · MEDIA · Cubre: E5 · E6
Dado: escritorio. Cuando: carga y se navega con ↑↓ ↵ E H.
Entonces: esqueleto al cargar; cinco columnas, detalle a la derecha; a 768–1023 sin «Hace» y «De dónde».
Se verifica: MANUAL.
### T24 · Lo que ya andaba sigue andando · REGRESIÓN · MEDIA · Cubre: S18 · regresión
Dado: producción actual. Cuando: se decide una sugerencia normal, se entra a `/approvals`, y se aplica un cambio de estrategia.
Entonces: la sugerencia se decide como hoy; `/approvals` conserva historial y alta manual, con sus pendientes sin botones; el deshacer de 24 h sigue en `/inbox` fuera de lista y número.
Se verifica: AUTO unitario + MANUAL.

## Prueba antes del merge
1. Con un líder, abrí Inicio y fijate que el número coincide con `/inbox` y que no hay botones (CA5, CA12, CA17).
2. En `/inbox`, abrí el piloto: un ítem por cuenta; quitá un paso, devolvelo, confirmá y esperá (CA1, CA16).
3. Confirmá una acción que gasta y tocá «Deshacer» a 1440 y a 375 (CA7).
4. Apretá F5, atrás y adelante dentro de los 5 s y después de decidir; abrí el enlace en otra pestaña (CA7, CA13).
5. A 375 px recorré el mazo: botones libres y leyenda (CA8, CA9).
6. Decidí por Telegram y volvé a la app sin recargar (CA6).
7. Con un AE, comprobá que no hay aprobaciones ni cambios de estrategia; con deal_desk, sólo `products` (CA3, CA15).
8. Apagá una fuente o sin conexión: «Al menos N», nunca «Estás al día» (CA4).
9. Vaciá la cola: «Estás al día» (CA4).
10. Buscá «Bandeja» y «gasta ia» en la UI (CA10); `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`.
