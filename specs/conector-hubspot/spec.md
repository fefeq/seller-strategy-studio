# Conector HubSpot: sólo lectura + notas

Estado: **spec** (2026-12-11). Carril: **GRANDE** (integración nueva con OAuth, secretos, esquema y permisos, datos de
clientes, pantallas nuevas). Origen: decisión 4 de Marcelo sobre `docs/discovery/competencia/` (05 §2 «Conector
HubSpot» y «Después» 1; 02 §1 y §2 «Conector HubSpot»). Fede (socio) se saltea: la idea llega de discovery.
**Sólo spec**: el build no arranca hasta que Marcelo lo pida (D12).

## 1. Problema

El cliente que ya tiene CRM no quiere otro (05 §2). Hoy, para trabajar con Nokko, tiene que cargar a mano o por CSV
sus empresas, contactos y deals; la «Entrada» de Leads acepta lotes de herramientas externas (`import_batches`,
`import_rows`, 0047), pero no hay un conector que los traiga. Además, lo que el equipo hace en Nokko (toques, planes
de cuenta, decisiones) no vuelve a HubSpot, donde el resto de la empresa mira. Relevamiento (2026-12-11):

- **G1.** No existe código de HubSpot: sólo menciones en textos (`integration-availability.ts:2` lo lista como CRM
  sin conector nativo; `sources.tsx:268`, `agent/tools/accounts.ts:75`).
- **G2.** Ya hay un patrón de conexión por empresa con OAuth y clave cifrada: Google Drive
  (`drive-company.functions.ts`, tabla `drive_company_connections` de 0105: sólo el Owner conecta, la clave se guarda
  cifrada con `connection-key-crypto.server.ts`, nadie la lee desde el navegador, los miembros ven sólo el estado).
- **G3.** Ya hay una cuarentena para lo que llega de afuera: Entrada (`import_batches` con `kind` `leads|accounts`,
  aprobación de líderes, deshacer). No contempla deals.
- **G4.** Sin dato: si la pasarela de conectores de Lovable (`authorizeAppUserOAuth`, la que usa Drive) ofrece HubSpot
  para usuarios de la app. El conector HubSpot que lista Lovable es para su propio agente, no para la app.

## 2. Objetivo

Que un Owner conecte la cuenta de HubSpot de su empresa en un paso, que Nokko traiga sus empresas, contactos, deals y
etapas sin cargar nada a mano y sin pisar lo que ya tiene, y que el equipo pueda dejar en HubSpot, con un clic
confirmado, una nota con lo que hizo en Nokko. HubSpot sigue siendo el CRM; Nokko es la capa de estrategia encima.

## 3. Decisiones

- **D1 — Sólo lectura + notas** (Marcelo, 2026-12-11). Nokko lee de HubSpot y la única escritura es crear notas
  (engagement «note») asociadas a una empresa, contacto o deal que ya existe en HubSpot. Nunca crea, edita ni borra
  empresas, contactos, deals, etapas ni propiedades en HubSpot.
- **D2 — Una cuenta por empresa, la conecta el Owner** (Claude, como Drive, G2). Una conexión HubSpot por empresa de
  Nokko. Conecta, reconecta y desconecta sólo el Owner. Los demás miembros ven el estado (conectado, cuenta, última
  sincronización, errores), nunca la clave.
- **D3 — OAuth, scopes mínimos** (Claude; 02 §2: el marketplace exige OAuth). Lectura de empresas, contactos, deals y
  pipelines/etapas, y escritura de notas; nada más. La clave queda cifrada en el servidor como la de Drive. Cómo se
  hace el OAuth (pasarela de Lovable si soporta HubSpot, o app pública propia de HubSpot) lo decide el plan técnico
  (G4); si hace falta una app propia, crearla y su secreto en Lovable Cloud → Secrets pasan por Marcelo (PREGUNTÁ
  PRIMERO).
- **D4 — Lo que llega pasa por Entrada** (Claude, G3; «toda escritura se confirma»). La primera lectura y las
  siguientes crean lotes en Leads → Entrada: empresas como `accounts`, contactos como `leads`, con «nuevo / actualiza /
  se salta» por fila y el motivo, igual que hoy. Nada entra a Cuentas o Leads sin que un líder apruebe el lote
  («Aprobar todo» ya existe). Deshacer un lote no toca HubSpot.
- **D5 — Deals: primero el mapeo de etapas** (Claude, propuesta; ver P1). Antes de traer deals, el Owner mapea cada
  etapa de cada pipeline de HubSpot a una etapa de Nokko (`deal_stages`), o la marca «no traer». Las etapas de
  HubSpot no crean etapas nuevas en Nokko (como Apollo, 02 §1). Sin mapeo, no se traen deals. Los deals entran como
  lote en Entrada, igual que D4.
- **D6 — HubSpot manda en sus campos, Nokko en los suyos** (Claude). Nombre, dominio, dueño, monto, etapa y fechas
  vienen de HubSpot y una sincronización posterior los actualiza (por Entrada, D4). Lo que sólo existe en Nokko
  (ICP, segmento, MEDDPICC, plan de cuenta, toques, puntajes) nunca se pisa ni se manda. Cada fila guarda su ID de
  HubSpot para no duplicar; si ya existe en Nokko una cuenta con el mismo dominio, la fila propone «actualiza» y la
  enlaza, no crea otra.
- **D7 — Notas: una persona las confirma, una por vez** (Claude; ver P2). En un toque, una cuenta o un deal enlazado a
  HubSpot aparece «Guardar nota en HubSpot». Abre el texto que se va a escribir (editable, con «Desde Nokko» al pie)
  y se envía con un clic. Nunca hay notas automáticas ni en lote. Si el registro ya no existe en HubSpot, la nota no se
  crea y lo dice. Se registra quién la mandó y cuándo.
- **D8 — Cuándo se sincroniza** (Claude). Al conectar (primera lectura), una vez por día en el mantenimiento de cada
  empresa (`orgMaintenance`), y con «Sincronizar ahora» (Owner y Sales Leader). Sin webhooks en v1. Sólo trae lo que
  cambió desde la última vez (fecha de modificación de HubSpot). Una sincronización a la vez por empresa
  (`job_locks`). HubSpot no cobra por la API; no hay gasto de IA (no se llama a ningún modelo).
- **D9 — Errores a la vista** (05 §2). En Conexiones, la tarjeta de HubSpot muestra: cuenta, última sincronización,
  cuántas filas trajo y los errores en palabras («HubSpot pidió reconectar», «Se llegó al límite de HubSpot; se
  reintenta mañana», «12 contactos sin email: no se traen»). Si la clave vence o se revoca, el estado pasa a
  «reconectar» y se le avisa al Owner.
- **D10 — Desconectar no borra nada** (Claude, como Drive). Desconectar borra la clave y frena la sincronización; lo
  ya aprobado en Nokko queda, con su ID de HubSpot. Los lotes pendientes en Entrada quedan para decidir.
- **D11 — Confidencialidad** (CLAUDE.md §7). Los datos de HubSpot viven sólo en la base. Los logs y el uso guardan
  contadores (filas leídas, notas creadas, errores por tipo), nunca nombres, emails, montos ni el texto de las notas.
  Las pruebas usan datos inventados.
- **D12 — Sólo spec por ahora** (Marcelo, 2026-12-11). El build espera dos cosas: que las entrevistas confirmen que el
  segmento vive en HubSpot (H4 de 05 §5; hoy sin dato) y el sí de Marcelo. No hay modo desatendido para esta spec.
- **D13 — Respuestas de Marcelo (2026-12-11)** a P1–P3: (P1) los deals entran **por Entrada**, como D5; (P2) **cualquier
  miembro** que ve el registro puede guardar una nota (siempre confirmada, D7); (P3) si la pasarela de Lovable no
  ofrece HubSpot para usuarios de la app (S1), **se espera a Lovable**: no hay app propia y el build queda frenado.
  Quedan como propuestas de Claude: deshacer deals como hoy con cuentas y leads; dueño no miembro → deal sin dueño.
- **D14 — Flujo de Maga** (Claude, 2026-12-11, recomendaciones de Maga; Marcelo puede cambiarlas): (a) la nota desde un
  toque va como casilla «Guardar también como nota en HubSpot» en el mismo formulario, con el texto a la vista;
  (b) los deals se traen recién cuando el lote de empresas está aprobado; (c) el mapeo de etapas viene presugerido
  por nombre (incluidas ganado y perdido) y el Owner lo confirma con «Guardar y traer deals».
- **D15 — Dirección visual A «El recorrido a la vista»** (Marcelo, 2026-12-11; `docs/design/direcciones-conector-hubspot.html`).
  El recorrido de 4 pasos desaparece cuando llega el primer lote de deals (recomendación de Varo, la toma Claude).
  P17 y P18 pasan de «propuesto» a §8 de `DESIGN.md` recién con el build.
- **D16 — Casos borde de Elisa** (Claude, 2026-12-11; técnicos, lo más simple): (a) un registro que cambió sólo en
  campos fuera de D6 se salta, sin fila; (b) una sincronización con un lote de HubSpot todavía pendiente suma sus
  filas a ese lote (una fila por ID de HubSpot, con el último valor), no crea otro; (c) un contacto cuya empresa no
  está aprobada entra como lead sin cuenta y se enlaza cuando la empresa se aprueba (S4).

## 4. Criterios de aceptación

- **CA1.** Sólo el Owner ve «Conectar HubSpot» en Conexiones; al volver de HubSpot, la tarjeta muestra la cuenta
  conectada. Un AE ve el estado pero no puede conectar, sincronizar ni desconectar.
- **CA2.** La clave no se puede leer desde el navegador con ningún rol (prueba en PGlite como en 0105).
- **CA3.** La primera lectura crea en Entrada un lote de empresas y uno de contactos, con acción y motivo por fila;
  Cuentas y Leads no cambian hasta aprobar.
- **CA4.** Una empresa de HubSpot con el dominio de una cuenta que ya existe en Nokko aparece como «actualiza» sobre esa
  cuenta, no como nueva. Una segunda sincronización sin cambios en HubSpot no crea filas.
- **CA5.** Sin mapeo de etapas no se trae ningún deal. Con mapeo, cada deal llega en la etapa de Nokko elegida; una
  etapa marcada «no traer» deja sus deals afuera.
- **CA6.** Ningún campo propio de Nokko (D6) cambia al aprobar una actualización que viene de HubSpot.
- **CA7.** «Guardar nota en HubSpot» muestra el texto antes de mandarlo, crea una sola nota asociada al registro
  correcto y deja registro de quién y cuándo. Sin confirmar, no se escribe nada.
- **CA8.** El cliente de HubSpot sólo puede hacer una lista cerrada de operaciones: lecturas (incluida la búsqueda,
  que en HubSpot es POST) y crear nota. El test recorre la lista y falla con cualquier otra (S3).
- **CA9.** Con la clave revocada, la tarjeta pasa a «Reconectar» y el Owner recibe el aviso; nada se rompe en el resto
  de la app.
- **CA10.** Desconectar no borra cuentas, leads ni deals ya aprobados.
- **CA11.** Los logs y `integration_usage` de HubSpot no contienen nombres, emails, montos ni texto de notas.
- **CA12.** Dos «Sincronizar ahora» seguidos no corren dos sincronizaciones a la vez.

## 5. Datos y seguridad

- Tabla nueva de conexión por empresa (clave cifrada, sin políticas para `authenticated`, estado por función segura),
  como `drive_company_connections`. Migración nueva, re-ejecutable, al final del journal y con test en PGlite.
- IDs de HubSpot en cuentas, leads y deals (o tabla de enlace) para no duplicar. Lo decide el plan técnico.
- `import_batches.kind` hoy admite `leads|accounts`: sumar deals pide migración (o un lote por otro camino).
- Notas: registro de quién mandó qué nota a qué registro (sin el texto en logs; el texto vive sólo en HubSpot y en el
  toque de Nokko de donde salió).
- Secretos nuevos, si hay app propia: client id y secret de HubSpot, en Lovable Cloud → Secrets.
- Permisos: conectar/desconectar Owner; sincronizar Owner y Sales Leader; aprobar lotes como hoy; nota: P2.

## 6. Riesgos y vuelta atrás

- **Duplicados** al cruzar con lo que ya está en Nokko → enlace por ID y dominio (D6), todo por Entrada (D4).
- **Volumen**: una cuenta de HubSpot grande puede traer miles de filas → lectura por páginas, lotes acotados,
  reintento al día siguiente si HubSpot limita. Sin dato del volumen real del segmento.
- **Escribir en el CRM del cliente** → sólo notas, una por vez, confirmadas (D1, D7).
- **Vuelta atrás**: desconectar frena todo (D10); un lote aprobado se deshace como hoy.

## 7. Fuera de alcance

Escribir empresas, contactos, deals o propiedades en HubSpot; sincronización en dos sentidos; webhooks; tareas,
emails, llamadas o reuniones de HubSpot; propiedades personalizadas; otros CRM (Pipedrive, Attio, Salesforce);
publicar la app en el marketplace de HubSpot.

## 8. Preguntas abiertas

Ninguna: P1–P3 respondidas en D13; casos borde en D14 y D16.

## 9. Validación

Pendiente: flujo de Maga, dirección de Varo y escenarios de Elisa. Las pantallas nuevas son la tarjeta de Conexiones,
el mapeo de etapas y «Guardar nota en HubSpot».

Maga: flujo propuesto · 13 pasos (antes 15) · 2026-12-11 · `diseno.md` § Flujo y usabilidad
Varo: diseno.md · 33 estados · 2026-12-11 · direcciones en `docs/design/direcciones-conector-hubspot.html` (A recomendada, pendiente de Marcelo)
Elisa: escenarios.md · 24 escenarios (ALTA 21) · 2026-12-11

### Revisión de Sergio

Sergio: LISTA CON CONDICIONES · 2026-12-11 · Plan: `plan-tecnico.md` · Carril GRANDE confirmado.

- **S1 (CONDICIÓN, compuerta).** T1 verifica si la pasarela de Lovable acepta HubSpot para usuarios de la app (el repo
  no lo dice: sin dato). Si no, el camino B (app propia de HubSpot, secretos nuevos) no arranca sin el sí de Marcelo y
  la revisión de Oli. Límites de API, tamaño de página y tope de búsqueda de HubSpot salen de la doc viva en T1, nunca
  inventados.
- **S2 (CONDICIÓN).** Enlace por tabla `hubspot_links` (única por empresa, portal, tipo e id de HubSpot), no por
  `external_id`: `accounts` no lo tiene y el de `leads`/`deals` ya lo usa Entrada.
- **S3 (CONDICIÓN, cumplida en CA8).** CA8 se reescribe como «lista cerrada de operaciones: lecturas (incluida la búsqueda, que en HubSpot
  es POST) y crear nota». El test recorre la lista del cliente y falla con cualquier otra.
- **S4 (CONDICIÓN).** «Actualiza» no existe hoy para cuentas: `approveImport` descarta el duplicado como «ya existe». La
  actualización de HubSpot escribe sólo la lista blanca de D6 y el enlace; el CSV de cuentas no cambia de conducta.
  Una company aprobada después de sus contactos se enlaza a la cuenta que estos crearon, no se descarta.
- **S5 (CONDICIÓN).** Migración: 4 tablas nuevas + `import_batches.origin` + `kind` admite `deals`, con los GRANT por
  rol del plan (`anon` nada; `authenticated` sin acceso a `hubspot_connections`; función de estado con REVOKE de
  `public, anon`). Re-ejecutable, al final del journal, test en PGlite.
- **S6 (CONDICIÓN).** Sync en Inngest con `job_locks` por empresa; los pasos devuelven sólo contadores; errores
  guardados como códigos cerrados, nunca texto del proveedor ni datos de clientes (D11, CA11).
- **S7 (CONDICIÓN).** Agente, MCP y Telegram no importan `hubspot/*` en v1 (test de guarda, como reply-inbox).
- **S8 (NOTA).** Borrados y fusiones en HubSpot no se propagan a Nokko; el enlace queda y la nota responde «ya no existe».
- Abiertas para Marcelo: P1, P2 y las de la entrega (camino B, deshacer deals, dueño del deal).
