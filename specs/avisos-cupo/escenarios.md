# Escenarios — avisos de cupo
Revisado: 2026-12-14 · Carril: MEDIANO · Total: 10 (ALTA 7 · MEDIA 3 · BAJA 0)

Convenciones: IDs `T1..T10` (los `E1..E11` son los estados de Varo en `diseno.md`). Todos los datos son inventados.
Se incluyen las decisiones de Marcelo del 2026-12-14 (D6 pendiente de pasar a la spec, ver entrega): con cupo agotado,
«Subir límite y reactivar» (principal) + «Reactivar igual» (secundaria); la línea de 25 sólo si quedan más de `MAX` sin
calificar. Regla común a todo texto: nunca «en cola», «hasta mañana» ni «se reanuda sola»; toda cifra sale de datos o de `MAX`.

## Matriz de cobertura
| Origen | Escenarios |
| CA1 (fila «Hoy: N de M…») | T1, T7 |
| CA2 (aviso en Leads y Entrada) | T1, T2, T4, T6, T8 |
| CA3 (tarjeta de Inicio) | T2, T3, T5, T8 |
| CA4 (línea de 25 e importación) | T9, T10 |
| CA5 (chequeos, sin migración) | Prueba antes del merge, paso 8 (no es escenario) |
| S1 (columnas explícitas, sin `*` ni `token_hash`) | T1 (revisión de la query) |
| S2 (pausada = inactiva + motivo) | T5 |
| S3 (día UTC) | T7 |
| S4 (tarjeta primera, tope 4, `canManage`) | T2, T3 |
| S5 (`MAX` compartido) | T9, T10 |
| S6 (reactivar con cupo agotado) | T1, T6 |
| S7 (misma query key, todo desaparece) | T4 |
| E1 / E2 | T3 / T2 · E3 / E4 → T6 / T1 · E5 → T2 · E6 → T8 · E7 / E8 → T4 · E9 → T7 · E10 → T9 · E11 → T10 |
| Maga: dudas de A-P2 (¿va a aguantar el día?) | T1, T6 |
| Regresión: Entrada (crear, límite diario, Pausar manual), 423 de la ingesta, botón «Calificar con IA (X de Y)» | T5, T9 |

## Escenarios

### T1 · Cupo agotado: dos acciones y textos honestos · DOMINIO · ALTA
Cubre: CA1 · CA2 · S1 · S6 · D5 · D6 · E4
Dado: Owner. Conexión «Webhook Demo A», `active=false`, `paused_reason` = límite, `daily_limit=200`, `day_count=200`,
`day_date`=hoy UTC, `max_per_request=50`.
Cuando: abre Entrada de leads y luego Leads.
Entonces: arriba de las dos pantallas hay un solo aviso: «En pausa · Webhook Demo A», «Hoy: 200 de 200», que los envíos se
rechazan hasta reactivarla y que, sin subir el límite, el próximo envío la vuelve a pausar. Campo «Límite diario» con 200.
Acciones: «Subir límite y reactivar» (índigo, deshabilitada mientras el campo sea ≤ 200) y «Reactivar igual» (secundaria).
Con 300 en el campo, la primaria se habilita y reactiva con límite 300. La fila muestra «Hoy: 200 de 200 filas · máximo 50
por envío». Ningún texto dice «en cola» ni «hasta mañana». La query de `lead_sources` pide columnas explícitas (sin `*`
ni `token_hash`).
Se verifica: AUTO (integración de componente, `-leads-entrada.test.tsx`) · textos prohibidos por regex en el mismo test · S1 por revisión del PR

### T2 · Quién ve qué según el rol · PERMISOS · ALTA
Cubre: CA2 · CA3 · S4 · E2 · E5
Dado: la misma conexión pausada de T1 en la empresa «Demo SA». Cuatro usuarios: Owner, Marketing, SDR, AE.
Cuando: cada uno abre Inicio, Leads y Entrada.
Entonces: Owner y Marketing ven la tarjeta «Reactiva tu conexión» (primera) y el aviso con botones. SDR y AE no ven la
tarjeta (Inicio idéntico al de hoy) y ven el aviso sin campo ni botones, cerrando con «Pídele a un Owner, Sales Leader o
Marketing que la reactive.». En la fila de Entrada ven sólo el estado. Si SDR/AE fuerzan la actualización por API, la
política «leaders update» la rechaza y no cambia nada. La tarjeta no depende de `HomeRole`: Marketing, que cae en «ae»,
la ve igual.
Se verifica: AUTO (unitario `home-cards.test.ts` por rol + componente en `-leads-entrada.test.tsx`) · MANUAL el rechazo por API con un AE de prueba en la preview

### T3 · La tarjeta va primera y respeta el tope de 4 · FELIZ · ALTA
Cubre: CA3 · S4 · E1
Dado: Marketing con una conexión pausada por límite y, además, otras 4 tarjetas de Inicio que hoy compiten (pendientes
de calificar, respuestas sin leer, etc.).
Cuando: abre Inicio; luego repite con una sola tarjeta posible.
Entonces: se ven 4 tarjetas como máximo y la de pausa es la primera (en las tres listas de `ORDER`). Sola, ocupa su lugar
sin hueco. Al tocarla lleva a `/leads/entrada`. Mientras la fuente de pausadas no terminó de leerse, `homeUpToDate` no da
el Inicio por completo (no parpadea una tarjeta que aparece tarde y baja al resto). Sin `canManage` la query no corre.
Se verifica: AUTO (unitario, `src/lib/home-cards.test.ts`; `enabled` sólo con `canManage` en test de componente)

### T4 · Reactivar: todo desaparece junto y no vuelve al recargar · NAVEGACIÓN · ALTA
Cubre: CA2 · CA3 · S7 · E7 · E8
Dado: Owner con una conexión pausada por límite, cupo con margen (`day_count=20` de 200). Abre una segunda pestaña en Inicio.
Cuando: toca «Reactivar» en el aviso de Entrada. Luego F5, atrás y adelante, y abre el mismo enlace en la otra pestaña.
Entonces: aviso, tarjeta de Inicio y línea roja/estado de la fila cambian a la vez: la fila queda «Activa»; no hay segunda
escritura ni conexión duplicada; el aviso no reaparece al recargar ni al volver con atrás. En la otra pestaña la tarjeta
se va al recargar o al volver a enfocar. Si la escritura falla (sin red), toast con `errorText()` y el aviso queda igual
(sigue pausada, sin quedar en estado intermedio).
Se verifica: AUTO (integración: una sola `["lead-sources"]` invalidada; falla simulada) · MANUAL F5/atrás/otra pestaña en la preview

### T5 · Pausa manual no avisa; y lo que ya andaba sigue andando · REGRESIÓN · ALTA
Cubre: S2 · CA2 · CA3 · regresión Entrada · D3
Dado: Sales Leader. «Webhook Demo B» pausada a mano (`active=false`, `paused_reason` nulo) y «CSV Demo C» activa.
Cuando: abre Inicio, Leads y Entrada; después pausa y reactiva «CSV Demo C» con los botones, crea una conexión nueva y
cambia su límite diario.
Entonces: no hay aviso de límite ni tarjeta (la pausa manual no es pausa por límite); la fila de B dice «En pausa» con
«Reactivar». Pausar no pide confirmación y deja `paused_reason` en nulo. Crear conexión y cambiar el límite funcionan como
antes. Un envío a una conexión pausada sigue rechazado con 423. No hay reanudación automática a la medianoche UTC (D3).
La regla S2 es una función pura con test: `active=false` + motivo → sí; `active=false` + nulo → no; `active=true` → no.
Se verifica: AUTO (unitario de la regla; `intake-atomic.test.ts` y `-intake-logs.test.ts` sin cambios y en verde)

### T6 · Casi agotado vs cupo con margen · BORDE · ALTA
Cubre: CA2 · S6 · E3 · E4
Dado: Marketing. Conexión X: `daily_limit=200`, `day_count=170`, `max_per_request=50` (quedan 30, menos que un envío).
Conexión Y: `day_count=20`.
Cuando: ve el aviso de X, luego el de Y (una por vez).
Entonces: X: «Hoy ya entraron 170 de 200. Si la reactivas sin subir el límite, el próximo envío la vuelve a pausar.»,
campo «Límite diario» y el texto «Para que entre un envío completo: al menos 220», con las dos acciones de T1. Y: sólo
«Reactivar» (principal), sin campo ni advertencia. Con `day_count=150` (quedan exactamente 50) cuenta como margen: sólo
«Reactivar». «Reactivar igual» deja el límite como estaba.
Se verifica: AUTO (unitario del umbral `quedan < max_per_request` + componente)

### T7 · Uso de hoy en día UTC, cerca de medianoche · BORDE · ALTA
Cubre: CA1 · S3 · D4 · E9
Dado: conexión con `daily_limit=200`, `day_count=200`, `day_date`=ayer UTC; usuario con zona horaria local donde aún es
«ayer» o ya es «mañana».
Cuando: abre Entrada a las 23:59 UTC y a las 00:01 UTC (reloj simulado).
Entonces: a las 23:59 UTC con `day_date`=ese día, la fila dice «Hoy: 200 de 200 filas…»; a las 00:01 UTC, con `day_date` ≠
hoy UTC, dice «Hoy: 0 de 200 filas…» y el aviso (si sigue pausada, porque no hay reanudación) no afirma que el cupo esté
agotado ni usa «hasta mañana». La fecha local del usuario no influye. Conexión sin ningún envío (`day_count` nulo/0, primera
vez): «Hoy: 0 de 200 filas».
Se verifica: AUTO (unitario con reloj falso, función de uso del día)

### T8 · Dos o más conexiones pausadas · BORDE · MEDIA
Cubre: CA2 · CA3 · E6
Dado: Owner con 2 conexiones pausadas por límite («Webhook Demo A», «CSV Demo C») y una tercera pausada a mano. Luego
se suman otras dos por límite (4 en total).
Cuando: abre Inicio, Leads y Entrada.
Entonces: un solo aviso por pantalla: «En pausa · 2 conexiones» con una sub-fila por conexión (nombre + «Hoy: N de M» +
sus acciones); la pausada a mano no cuenta. Con 4, se ven 3 sub-filas y «y 1 más» lleva a Entrada. La tarjeta dice
«Reactiva 2 conexiones» (o 4) y su línea «Webhook Demo A y 1 más…». Reactivar una deja el aviso con la otra.
Se verifica: AUTO (componente + `home-cards.test.ts`)

### T9 · Línea de 25: con 25 no, con 26 sí · BORDE · MEDIA
Cubre: CA4 · S5 · D4 · E10 · regresión botón «Calificar con IA (X de Y)»
Dado: SDR en Leads. Caso a: 25 pendientes. Caso b: 26 pendientes. Caso c: 80 pendientes.
Cuando: abre Leads y toca «Calificar con IA».
Entonces: a) sin línea (no hay resto que explicar), botón igual que hoy. b) línea «La IA califica hasta 25 leads por vez.
Para el resto, vuelve a tocar Calificar con IA.»; tras la corrida: «Calificaste 25. Quedan 1…»; al calificar el último, la
línea se va con el botón. c) tras la corrida «Calificaste 25. Quedan 55…», visible hasta el siguiente clic. El 25 sale de
`MAX` importado de `src/lib/lead-qualify.ts` (módulo sin imports de servidor): si el test cambia `MAX`, el texto cambia
sin tocar la UI. «Calificar con IA (X de Y)» no se mueve.
Se verifica: AUTO (componente con `MAX` mockeado; el módulo compartido se importa desde cliente y servidor sin romper `build`)

### T10 · Importación terminada · FELIZ · MEDIA
Cubre: CA4 · S5 · E11 · NAVEGACIÓN
Dado: AE importa un CSV inventado de 60 leads («leads-demo.csv»).
Cuando: termina la importación; luego F5 en esa pantalla.
Entonces: el bloque de progreso es reemplazado por «Entraron 60 leads. La IA los califica de a 25: toca Calificar con IA en
Leads.» y el enlace «Ir a Leads» (no sólo un toast). El número sale de `MAX`. Con F5 el bloque no queda en pantalla ni se
reimporta el archivo ni se duplican leads. Con una importación fallida, no aparece este mensaje.
Se verifica: AUTO (componente) · MANUAL la importación real y F5 en la preview

## Prueba antes del merge
En la preview, con datos de prueba (nunca reales), un Owner/Marketing y un AE:
1. Con una conexión de prueba con `daily_limit` bajo, mandar envíos hasta que se pause. Ver aviso en Entrada y Leads, y tarjeta primera en Inicio. (CA2, CA3, T1)
2. Con cupo agotado: comprobar las dos acciones, que la primaria no se habilita sin subir el límite y que ningún texto dice «en cola» ni «hasta mañana». (CA2, S6)
3. Reactivar y confirmar que aviso y tarjeta desaparecen juntos; F5, atrás y otra pestaña: no vuelven. (CA2, CA3, S7)
4. Entrar como AE: aviso sin botones y con «Pídele a…», sin tarjeta; probar que Marketing sí ve la tarjeta. (CA2, CA3)
5. Pausar una conexión a mano: no debe aparecer aviso ni tarjeta; reactivarla con el botón. (S2, regresión)
6. Con 2 conexiones pausadas: un solo aviso con sub-filas, tarjeta «Reactiva 2 conexiones». (CA2, CA3)
7. Con más de 25 leads sin calificar: ver la línea, calificar y leer «Calificaste 25. Quedan …»; importar un CSV y ver «Entraron N leads…». (CA4)
8. Correr `npm run lint`, `npx tsc --noEmit`, `npm test`, `npm run build`; revisar que el PR no trae migración ni toca archivos NUNCA. (CA5)
