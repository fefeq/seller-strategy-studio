# Escenarios — Conector HubSpot
Revisado: 2026-12-11 · Carril: GRANDE · Total: 24 (ALTA 21 · MEDIA 3 · BAJA 0)

Dirección A (D15). Datos inventados (Andina Logística, Grupo Litoral). HubSpot siempre mockeado en tests (fixtures); el OAuth real sólo se prueba a mano. Tests propuestos junto a los existentes (`drive-company.test.ts`, `import-batch.test.ts`, `connections.test.ts`, `reply-inbox-sync.pg.test.ts`): `hubspot.test.ts`, `hubspot.pg.test.ts`, `hubspot/client.test.ts`, `hubspot-guard.test.ts`. S1 es una compuerta de T1 del plan (sin escenario); S2 y S5 se prueban dentro de T3, T6 y T7.

## Matriz de cobertura
| Origen | Escenarios |
|---|---|
| CA1 | T1, T2 · CA2 | T3 · CA3 | T4 · CA4 | T5, T6 · CA5 | T9, T10, T11 · CA6 | T8 · CA7 | T13, T14 |
| CA8 | T17 · CA9 | T18 · CA10 | T19 · CA11 | T20 · CA12 | T21 |
| E1-E4 | T1 · E2, E8, E23, E24 | T2 · E5, E19 | T5 · E6, E7, E9 | T4 · E10, E11, E13-E15, E18 | T9-T11 · E20 | T21 |
| E21, E22 | T18 · E26 | T19 · E27, E28 | T16 · E29-E32 | T13 · E31 | T14 · E33 | T15 · E12 | T24 |
| S2 | T3, T6 · S3 | T17 · S4 | T7 · S5 | T3 · S6 | T20 · S7 | T22 · S8 | T15 |
| P1-P5 de F1, F1 con 3 roles | T1, T2, T4 · F2 | T9-T11 · F3 | T13-T16 · F4 | T2, T18 |
| Navegación (F5, atrás, otra pestaña) | T23 |
| Regresión: Entrada CSV de cuentas/leads, deshacer lote, Drive, Pipeline sin HubSpot | T24 |

## Escenarios
### T1 · El Owner conecta HubSpot y la tarjeta muestra la cuenta · FELIZ · ALTA
Cubre: CA1 · E1, E3, E4 · F1 P1-P3 · Se verifica: MANUAL (OAuth real en la preview) + AUTO unitario `hubspot.test.ts` (qué ve cada rol)
Dado: Owner en Conexiones, HubSpot «Sin conectar». Cuando: toca «Conectar HubSpot» y autoriza. Entonces: aviso «Conectado a Andina Logística», tarjeta en «Leyendo» con contadores. Si cierra o bloquea la ventana: texto de Drive «No ha cambiado nada» y la tarjeta igual.
### T2 · Sales Leader y AE ven el estado, sin botones que no pueden usar · PERMISOS · ALTA
Cubre: CA1 · E2, E8, E23, E24 · F4 (AE en «Reconectar») · Se verifica: AUTO (unitario, reglas de rol) + MANUAL
Dado: HubSpot conectado, y otra vez en «Reconectar». Cuando: entran un Sales Leader y un AE. Entonces: ambos ven cuenta, última sincronización y errores; sólo el Sales Leader tiene «Sincronizar ahora»; nadie salvo el Owner ve «Conectar», «Volver a conectar» ni «Desconectar». El AE en «Reconectar» lee «Solo el Owner puede conectar o reconectar HubSpot. Avísale.» y no hay botón muerto. Llamar a las funciones de conectar/desconectar con sesión de AE o Sales Leader devuelve error.
### T3 · La clave de HubSpot no se lee desde el navegador con ningún rol · PERMISOS · ALTA
Cubre: CA2 · S2 · S5 · Se verifica: AUTO (integración PGlite `hubspot.pg.test.ts`, como 0105)
Dado: la migración aplicada con una conexión guardada. Cuando: `anon`, un miembro y un Owner consultan `hubspot_connections`, y un no miembro llama a `hubspot_connection_status`. Entonces: ninguno lee la clave; `anon` no accede a nada; el no miembro no ve estado de otra empresa; `hubspot_links` sólo se lee con `is_org_member`; no se puede insertar en `hubspot_links` un duplicado `(org, portal, tipo, id)`; la migración corre dos veces sin error y queda al final del journal.
### T4 · La primera lectura deja dos lotes en Entrada y no toca Cuentas ni Leads · FELIZ · ALTA
Cubre: CA3 · E4, E6, E7, E9 · F1 P4-P5 · Se verifica: AUTO (integración PGlite) + MANUAL
Dado: HubSpot con 3 empresas y 5 contactos, uno sin email; Cuentas y Leads con datos propios. Cuando: termina la primera lectura. Entonces: un lote de empresas y uno de contactos, con «nueva / actualiza / no entra» y motivo por fila («sin email»); Cuentas y Leads quedan idénticos hasta aprobar; el aviso dice «Listo para revisar». «Aprobar todo de HubSpot» aplica empresas y después contactos; los contadores coinciden.
### T5 · Una segunda sincronización sin cambios no crea nada · BORDE · ALTA
Cubre: CA4 · E5, E19 · Se verifica: AUTO (integración PGlite, sync con fixtures)
Dado: lote ya aprobado; (a) HubSpot sin ningún cambio desde el cursor; (b) otra empresa conectada cuyo HubSpot está vacío. Cuando: corre la sync diaria. Entonces: (a) cero filas y cero lotes; la tarjeta dice «Sin cambios en HubSpot desde el <fecha>»; (b) «Tu HubSpot no tiene empresas ni contactos todavía» y sin lote vacío. Un registro con la misma `hs_modified_at` no genera fila.
### T6 · Una empresa de HubSpot con el dominio de una cuenta existente propone «actualiza» · FELIZ · ALTA
Cubre: CA4 · S2 · D6 · Se verifica: AUTO (unitario + PGlite)
Dado: en Nokko la cuenta «Litoral SA» con dominio `litoral.example`; en HubSpot «Grupo Litoral» con ese dominio. Cuando: llega el lote y se aprueba. Entonces: la fila dice «actualiza Litoral SA», no «nueva»; al aprobar no hay una segunda cuenta, queda un enlace en `hubspot_links`, y se actualizan sólo nombre, dominio y dueño.
### T7 · La empresa se aprueba después de sus contactos y se enlaza, no se duplica · BORDE · ALTA
Cubre: S4 · D6 · Se verifica: AUTO (integración PGlite `approveImport`)
Dado: lotes de empresas y contactos del mismo dominio; el líder aprueba primero el de contactos (los contactos crean la cuenta). Cuando: aprueba el de empresas. Entonces: la company se enlaza a la cuenta que crearon los contactos, no se descarta como «ya existe» ni se crea otra; una sola cuenta, un solo enlace por ID de HubSpot. Aprobar dos veces el mismo lote no duplica.
### T8 · Aprobar una actualización de HubSpot no pisa lo que es de Nokko · DOMINIO · ALTA
Cubre: CA6 · D6 · Se verifica: AUTO (integración PGlite)
Dado: cuenta con ICP, segmento, MEDDPICC, plan de cuenta, toques y puntaje propios. Cuando: se aprueba una actualización de HubSpot con otro nombre y otro dueño. Entonces: cambian sólo nombre, dominio y dueño; todo lo demás queda igual, también en contactos y deals. Un test falla si la lista blanca crece.
### T9 · Sin mapeo de etapas no se trae ningún deal · FELIZ · ALTA
Cubre: CA5 · E10 · F2 · Se verifica: AUTO (unitario + PGlite)
Dado: empresas aprobadas, HubSpot con 6 deals y sin mapeo guardado. Cuando: corre la sync. Entonces: cero deals leídos a Entrada; la fila 3 dice «Llegan cuando apruebes las empresas» o «Elegir etapas»; con empresas sin aprobar, el panel avisa lo mismo y no trae deals.
### T10 · Mapeo con etapas sin coincidencia: no se puede guardar a medias · BORDE · MEDIA
Cubre: CA5 · E13, E18 · F2 P1-P2 · Se verifica: AUTO (unitario, sugerencias por nombre) + MANUAL
Dado: pipeline con «Closed won», «Closed lost», «Demo» y «Negociación»; Nokko sin «Demo». Cuando: el Owner abre «Elegir etapas». Entonces: ganado y perdido vienen sugeridos, las dos sin coincidencia en «Elige» con «Faltan 2», y «Guardar y traer deals» está deshabilitado hasta resolverlas. Al editar el mapeo después: «Se aplica desde la próxima sincronización» y lo aprobado no se mueve.
### T11 · Con mapeo completo cada deal llega en su etapa, y «no traer» lo deja afuera · FELIZ · ALTA
Cubre: CA5 · E11, E14, E15 · Se verifica: AUTO (integración PGlite)
Dado: mapeo con una etapa a «Propuesta», otra «No traer» y un pipeline entero «No traer». Cuando: llega el lote de deals y se aprueba. Entonces: los deals entran con la etapa de Nokko elegida; los de «No traer» figuran «no entra: etapa marcada No traer»; los del pipeline omitido no aparecen. Si una etapa de Nokko ya no existe al aprobar, la fila se salta con motivo.
### T12 · Deal sin empresa enlazada o con dueño que no es miembro · BORDE · MEDIA
Cubre: CA5 · D13 · Plan «Aprobación» · Se verifica: AUTO (integración PGlite)
Dado: un deal cuya company no está enlazada, y otro cuyo dueño de HubSpot no es miembro de Nokko. Cuando: se aprueba el lote. Entonces: el primero queda «se salta: sin cuenta enlazada» y el segundo entra sin dueño. Deshacer el lote de deals los quita sin tocar HubSpot.
### T13 · Guardar una nota: se ve el texto, se confirma y se crea una sola · FELIZ · ALTA
Cubre: CA7 · E29, E30, E32 · F3 · Se verifica: AUTO (unitario con cliente mockeado) + MANUAL en un HubSpot de prueba
Dado: cuenta enlazada «Grupo Litoral», un AE que ve el registro. Cuando: abre «Guardar nota en HubSpot», lee el texto con el pie «Desde Nokko · su nombre» y confirma. Entonces: una sola nota asociada a la empresa correcta, aviso «Nota guardada en HubSpot», una fila en `hubspot_note_log` (quién, cuándo, sin texto). Si cancela o cierra el diálogo, no se escribe nada. Desde un toque, la casilla marcada muestra el texto antes de «Registrar y guardar en HubSpot»; sin marcarla no se escribe.
### T14 · Doble clic o reintento no duplican la nota · FALLO · ALTA
Cubre: CA7 · E31 · U6 · Se verifica: AUTO (unitario: un solo POST) + MANUAL
Dado: diálogo con texto. Cuando: hace doble clic en «Guardar en HubSpot», y otra vez con la respuesta de HubSpot lenta. Entonces: un solo POST de nota y un solo registro en el log; el botón queda con carga y el diálogo bloqueado; sin reintento automático.
### T15 · El registro ya no existe en HubSpot: la nota no se crea y el texto se queda · FALLO · ALTA
Cubre: CA7 · E33 · S8 · Se verifica: AUTO (unitario, HubSpot responde «no existe») + MANUAL
Dado: cuenta enlazada cuyo registro se borró en HubSpot (el enlace sigue en Nokko). Cuando: el AE confirma la nota. Entonces: «Ya no existe en HubSpot»; el diálogo no se cierra, el texto escrito sigue ahí con «Copiar texto»; no hay fila en el log. Con la clave caída, mismo comportamiento con «HubSpot pidió reconectar».
### T16 · «Guardar nota» sólo aparece donde puede funcionar · BORDE · MEDIA
Cubre: CA7 · CA9 · E27, E28 · Se verifica: AUTO (unitario, reglas de visibilidad)
Dado: una cuenta sin enlace, otra con enlace y HubSpot en «Reconectar», y una empresa sin conexión. Cuando: se abre «Más acciones». Entonces: sin enlace o sin conexión, la acción no aparece; en «Reconectar» aparece desactivada con «HubSpot está sin acceso: avisa a tu Owner».
### T17 · El cliente de HubSpot sólo puede leer y crear notas · DOMINIO · ALTA
Cubre: CA8 · S3 · D1 · Se verifica: AUTO (unitario `hubspot/client.test.ts`)
Dado: la lista cerrada de operaciones. Cuando: el test las recorre. Entonces: sólo hay lecturas (la búsqueda POST incluida) y crear nota con asociación; el test falla si aparece cualquier otra, o un PATCH, PUT o DELETE, sobre empresas, contactos, deals, etapas o propiedades.
### T18 · Clave revocada o límite de HubSpot: la tarjeta lo dice y la app sigue · FALLO · ALTA
Cubre: CA9 · E21, E22 · D9 · F4 · Se verifica: AUTO (integración PGlite) + MANUAL revocando la app en HubSpot
Dado: conexión activa. Cuando: HubSpot responde 401, y en otra corrida 429. Entonces: con 401, estado «Reconectar» y aviso al Owner; «Volver a conectar» retoma sin duplicar nada. Con 429, estado «Atención», «se reintenta mañana», cursor guardado. En ambos, Cuentas, Leads, Pipeline y Conexiones de otros servicios funcionan.
### T19 · Desconectar no borra lo que ya entró · DOMINIO · ALTA
Cubre: CA10 · E26 · D10 · Se verifica: AUTO (integración PGlite) + MANUAL
Dado: cuentas, leads y deals aprobados, y un lote pendiente. Cuando: el Owner confirma «Desconectar». Entonces: la clave se borra y la sync se frena; cuentas, leads, deals y sus IDs de HubSpot siguen; el lote pendiente sigue en Entrada; «Guardar nota» deja de aparecer.
### T20 · Logs y uso de HubSpot sin datos de clientes · DOMINIO · ALTA
Cubre: CA11 · S6 · D11 · Se verifica: AUTO (unitario + integración: se recorren logs, `integration_usage` y `last_error_kind`)
Dado: una sync y una nota con fixtures con nombres, emails, montos y texto reconocibles. Cuando: terminan, con éxito y con error. Entonces: ningún log ni fila de uso contiene esos valores; sólo contadores y códigos cerrados (`rate_limited`, `reconnect`), nunca el texto del proveedor.
### T21 · Dos «Sincronizar ahora» seguidos no corren dos sincronizaciones · FALLO · ALTA
Cubre: CA12 · E20 · Se verifica: AUTO (integración con `job_locks`) + MANUAL
Dado: Sales Leader en la tarjeta. Cuando: toca «Sincronizar ahora» dos veces seguidas, y el mantenimiento diario llega en paralelo. Entonces: la segunda responde «running»; una sola corrida y sin lotes dobles; «Sincronizando…» deshabilitado mientras corre; un candado vencido deja volver a sincronizar.
### T22 · Agente, MCP y Telegram no ven HubSpot · PERMISOS · ALTA
Cubre: S7 · Se verifica: AUTO (test de guarda de imports, como reply-inbox)
Dado: los módulos del agente, MCP y Telegram. Cuando: el test recorre sus imports. Entonces: ninguno importa `hubspot/*`, ni `hubspot_*` en sus consultas; fallar el test bloquea el merge.
### T23 · Recargar, volver y abrir en otra pestaña no repite ni revierte nada · NAVEGACIÓN · ALTA
Cubre: CA3 · CA7 · E9 · E32 · Se verifica: MANUAL (preview) + AUTO la idempotencia de `completeHubspotConnect`
Dado: justo después de (a) volver de HubSpot, (b) «Aprobar todo de HubSpot», (c) «Guardar en HubSpot». Cuando: F5, atrás/adelante, y el mismo enlace en otra pestaña. Entonces: (a) el código de retorno usado no reconecta ni duplica la conexión y muestra la tarjeta; (b) el lote no se aplica dos veces ni reaparece como pendiente; (c) no hay segunda nota ni diálogo reabierto con el texto viejo. No se ve el estado anterior.
### T24 · Lo que ya andaba sigue andando · REGRESIÓN · ALTA
Cubre: S4 · D4 · Se verifica: AUTO (`import-batch.test.ts`, `connections.test.ts`, `drive-company.test.ts`) + MANUAL
Dado: una empresa sin HubSpot. Cuando: sube un CSV de cuentas con una cuenta repetida, otro de leads, deshace un lote y usa Drive. Entonces: el CSV de cuentas sigue descartando el duplicado como «ya existe» (no actualiza); lotes viejos con `origin` nulo se ven y se deshacen igual; Drive conecta; Entrada dice «HubSpot se conecta en Conexiones»; Pipeline y Cuentas sin cambios.

## Prueba antes del merge
1. Con tu cuenta de Owner, entrá a Conexiones y conectá una cuenta de HubSpot de prueba; comprobá que aparece su nombre (CA1). Cerrá la ventana a medias una vez: no tiene que cambiar nada.
2. Entrá como AE y como Sales Leader: se ve el estado y no hay botones de más (CA1, CA9).
3. Esperá la primera lectura y mirá Entrada: dos lotes; Cuentas y Leads siguen igual (CA3). Aprobá todo y revisá que los números coincidan.
4. Apretá «Sincronizar ahora» dos veces seguidas y de nuevo sin cambios en HubSpot: una sola corrida y ningún lote nuevo (CA4, CA12).
5. Abrí «Elegir etapas»: dejá una etapa sin elegir (el botón no deja guardar), después completá y mirá cómo llegan los deals (CA5).
6. En una cuenta enlazada, guardá una nota: leé el texto, confirmá, doble clic, y mirá en HubSpot que haya una sola (CA7).
7. Borrá la empresa en HubSpot y probá la nota de nuevo: avisa y el texto no se pierde (CA7).
8. Después de aprobar el lote y de guardar la nota, apretá F5 y atrás: nada se repite (CA3, CA7).
9. Revocá la app en HubSpot y sincronizá: tarjeta en «Reconectar», aviso al Owner y el resto de Nokko funciona (CA9). Desconectá y mirá que Cuentas, Leads y deals siguen (CA10).
