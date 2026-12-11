# Cola única: «Sugerencias» como el único lugar donde se decide

Estado: **lista para flujo UX (Maga); plan técnico y ADR-002 aprobados por Marcelo** · Fecha: 2026-12-10 · Origen: D6 de `specs/auditoria-ux-ui/spec.md`
Carril: **GRANDE**. Junta tres tablas con permisos distintos (`suggestions`, `approvals`, `agent_pending_actions`)
en una sola vista, toca la superficie de seguridad de ADR-001 (O-001, O-008), cuatro canales que deciden o cuentan
(app, agente, Telegram, mail diario) y la navegación. Pide ADR del modelo de la cola y flujo UX (Maga) antes del build.

## 1. Problema

Decidir está repartido en cinco lugares sin un «estás al día» (M-001): Sugerencias, Aprobaciones, «Mis pendientes»
del Agente, «Hoy» de Inicio y Avisos. Consecuencias ya auditadas:
- Las filas «Piloto automático» de «Hoy» llevan a Sugerencias, donde no aparecen (P-002); la sugerencia del piloto manda a «Hoy → Pendientes del agente», que no existe.
- Inicio saca la sugerencia urgente de «Hoy» y el titular no la menciona (P-001); filas iguales a 375 px y texto de máquina «gasta ia · coste aprox.: sin dato» (P-005); puntos de color sin palabra (V-005).
- En la pila, la carta de atrás tapa los botones en móvil (P-003); «Marcar como hecha» cierra una pregunta sin responderla (P-004); en escritorio no hay deshacer (P-007, M-006).
- Tres nombres para el piloto automático (P-029) y un aviso de error crudo en Avisos (P-022).

## 2. Objetivo

Que la persona tenga **una sola cola** de lo que Nokko ya preparó y espera su decisión, con el número y la fuente
a la vista (mandato de `DESIGN.md` §1), que la decida ahí mismo (app y Telegram) y que al vaciarla vea «Estás al día».

## 3. Inventario de fuentes actuales

| Fuente | Dónde se ve hoy | Qué decide la persona | Archivo |
|---|---|---|---|
| `suggestions` pendientes | `/inbox` (pila) y «Hoy»; la mejor va a «Ahora» de Inicio | aprobar, posponer, descartar | `src/components/suggestions.tsx:89-124`, `:420`, `:541-569`; `src/routes/_authenticated/inbox.tsx:95` |
| `approvals` pendientes (sólo aprobadores) | `/approvals` («Más») y «Hoy» | aplicar o rechazar | `src/routes/_authenticated/approvals.tsx:43,62`; `src/components/home/today-inbox.tsx:57-63` |
| `strategy_changes` pendientes | arriba de la lista de `/inbox` (`StrategyChanges`); hoy los ve todo miembro, precios incluidos (S21) | aplicar, rechazar o «lo hice a mano» | `src/components/strategy-execute.tsx:238`; `src/lib/strategy.functions.ts:25-28` |
| `agent_pending_actions` · `mcp` | bloque «Acciones de tus asistentes de IA» arriba de `/inbox` | confirmar o cancelar | `src/components/assistant-actions.tsx:15-27`; `inbox.tsx:72` |
| `agent_pending_actions` · `agent` (chat) | dentro de la conversación del Agente | confirmar o cancelar | `src/components/agent.tsx:144-148`; `src/lib/agent.functions.ts:108` |
| `agent_pending_actions` · `autopilot` | «Hoy» (lleva a `/inbox`, donde no está) y «Mis pendientes y umbral del piloto» del Agente | confirmar o cancelar | `src/lib/autopilot.server.ts:57-63`, `:143-152`; `src/lib/agent/tools/autopilot.ts:13`; `agent.tsx:105-110,405`; `src/lib/today-inbox.ts:107-114` |
| Todas las acciones pendientes del usuario | «Hoy» de Inicio, mezcladas | ninguna: sólo enlaza | `today-inbox.tsx:70-75`; `today-inbox.ts:64-130` |
| Reuniones de hoy, tareas, respuestas de Gmail | «Hoy» de Inicio | nada se decide: se atiende | `today-inbox.ts:76-120`; `today-inbox.tsx:64-98` |
| `notifications` | Avisos, barra superior | marcar leído | `src/components/notification-center.tsx:62-69,144`; `src/routes/_authenticated/route.tsx:234,348` |
| Conteos de pendientes | mail diario y briefing | nada | `src/lib/daily-email.server.ts:126-131`; `src/components/briefing.tsx:96-104` |
| Decisión por Telegram | bot | confirmar o cancelar, decidir sugerencia | `src/routes/api/public/telegram/webhook.ts:91-125` |
| Navegación | «Sugerencias» en «Hoy», «Aprobaciones» en «Más» | — | `src/lib/nav.ts:40,67` |

## 4. Decisiones

- **D1 (Marcelo, D6 auditoría):** «Sugerencias» (`/inbox`) es la única cola donde se decide. Absorbe Aprobaciones, las acciones pendientes del Agente y las del piloto automático. Tiene un estado «Estás al día».
- **D2 (Marcelo, D4 auditoría):** la pantalla y el menú se llaman «Sugerencias», nunca «Bandeja» (X17).
- **D3 (Marcelo, D5 auditoría):** cada ítem sigue el mandato «Nokko ya hizo la cuenta y te deja la decisión»: qué propone, con qué fuente y, si gasta, cuánto («sin dato» si falta; sin convertir USD a EUR).
- **D4 (Marcelo, D8 auditoría):** cabecera con 1 botón principal y 1 secundario como máximo; el resto en «Más acciones».
- **D5 (Marcelo, ADR-001):** lo que una sugerencia ejecuta sólo lo escribe el servidor. La cola no amplía grants.
- **D6 (técnica):** se decide sólo con las funciones de servidor que ya existen (`decideSuggestionCore`, `decidePending`/`decideAgentAction`, el update de `approvals`); la app y Telegram comparten la misma lógica.
- **D7 (técnica):** cada fuente conserva su visibilidad actual (RLS y `canDecideApprovals`); la cola no muestra nada que la persona hoy no pueda ver.
- **D8 (técnica):** un solo cálculo de «pendientes» que usan la cola, Inicio, el briefing y el mail diario.
- **D9 (Marcelo, 2026-12-10):** «Hoy» de Inicio es un resumen de la cola (cuántas hay y la más urgente) con «Ver todas» a Sugerencias. En Inicio no se decide nada (D9–D11 responden S3).
- **D10 (Marcelo, 2026-12-10):** la cola es sólo lo que espera un sí o un no. Reuniones, tareas y respuestas de Gmail no entran.
- **D11 (Marcelo, 2026-12-10):** Avisos queda como campana informativa; si algo pide una decisión, se vuelve ítem de la cola.
- **D12 (Marcelo, 2026-12-10):** lo que el Agente propone en el chat se puede confirmar ahí y también aparece en la cola; al decidirlo en un lado desaparece del otro (responde S4).
- **D13 (Marcelo, 2026-12-10):** el piloto automático muestra un ítem por cuenta, con los pasos que gastan adentro, no uno por paso (responde S5).
- **D14 (Marcelo, 2026-12-10):** dentro del ítem del piloto, cada paso muestra su costo y se puede quitar antes de confirmar; confirmar ejecuta los que quedan.
- **D15 (Marcelo, 2026-12-10): modo desatendido.** Esta spec queda autorizada para construir, mergear con la revisión independiente aprobada y publicar en Lovable. Sin migraciones: si aparece una, se frena. La dirección visual la elige Claude (la que recomiende Varo, sin cambiar `DESIGN.md`) y queda anotada para que Marcelo la revise.
- **D16 (Marcelo, 2026-12-11):** los cambios de estrategia pendientes (`strategy_changes`, hoy `StrategyChanges` en `/inbox`) son un cuarto tipo de ítem de la cola, cuentan en el número y se deciden con su decisor de servidor existente. Amplía D1, el plan y el ADR-002 (consecuencia prevista: «un tipo más»).
- **D17 (Marcelo, 2026-12-11):** quitar un paso del ítem del piloto lo cancela; no vuelve como ítem. Si se quiere, se pide a mano.
- **D18 (Marcelo, 2026-12-11):** la tarjeta «Ahora» de Inicio deja de mostrar sugerencias con botones; se decide sólo en la cola, y «Hoy» muestra cuántas hay, la más urgente y «Ver todas».
- **D19 (orquestador, 2026-12-11, sale de D10 y D16; ratificada por Marcelo el 2026-12-11):** un AE o SDR, que no puede aplicar cambios de estrategia, deja de verlos en Sugerencias, igual que las aprobaciones; la cola muestra sólo lo que esa persona puede decidir.
- **D20 (Claude por delegación de Marcelo, D15, 2026-12-11):** dirección visual **A · Libro** de Varo (`docs/design/direcciones-cola-unica.html`, brief en `diseno.md`), pendiente de que Marcelo la mire. La columna «De dónde» dice «Sugerencia» también para las sugerencias; hasta confirmar, un paso quitado del piloto se puede «Devolver», y al confirmar se cancela (D17).
- **D21 (técnica, 2026-12-11).** «Dejar el mío» (E16, `needs_confirmation`) no escribe nada: el cambio de estrategia sigue pendiente en la cola. La columna «De dónde» dice «Sugerencia» (D20 manda sobre el flujo de Maga). Hasta 30 s de demora entre decidir en otro lugar y que el ítem salga de la cola cumple CA6.
- **D22 (seguridad O1, ronda 2 del PR #205, 2026-12-11).** Un cambio de estrategia sólo se aplica o se deshace si su destino y sus valores coinciden con la `strategy` de la sugerencia de la que sale (la escribe sólo el servidor, ADR-001); si no, se rechaza sin escribir nada. Cuando quien lo propuso no es quien aceptó la sugerencia, la cola dice «Propuesto por <persona>». Deshacer sólo toca los campos del propio cambio. **Queda abierto (pide migración):** el `insert` de `strategy_changes` admite filas con `status` distinto de `pending`; una fila falsa ya «aplicada», con valores iguales a los de la sugerencia, podría llevar un `previous` inventado para esos mismos campos o, si es un alta, apuntar a otro registro con esos mismos valores, que «Deshacer» borraría. Se cierra permitiendo insertar sólo filas `pending` sin `previous`, `undo_until`, `applied_at` ni `decided_*`. Y como cualquier miembro puede registrar su propia aceptación, la etiqueta «Propuesto por» es informativa, no un control.
- **D23 (seguridad O2, 2026-12-11).** Una aprobación `stage_change` muestra el deal y la etapa destino antes de «Aplicar», sin atajo de teclado ni gesto; si no se puede leer cuál es, «Aplicar» queda deshabilitado. El servidor lee la evidencia con la misma función que la pantalla (`stageMoveOf`): lo que la pantalla no reconoce como movimiento no mueve ningún deal.
- **D24 (seguridad O4, 2026-12-11).** En el mail diario las aprobaciones y las acciones del agente van sólo por su tipo («Aprobación pendiente», «Acción del agente»), sin título libre; las sugerencias y los cambios de estrategia conservan su título.
- **D25 (endurecimiento de `strategy_changes` sin migración, 2026-12-11; O5 a O8 y revisión).**
  - Aplicar y deshacer exigen que la sugerencia de origen esté `approved`, además de coincidir (D22). La comparación es por contenido, con las claves ordenadas.
  - Deshacer una edición exige que `previous` sea igual a `base` campo por campo. Deshacer un alta sólo borra un registro nacido con el cambio: ni anterior a `applied_at` (con 60 s de margen entre relojes) ni anterior a la sugerencia, cuya fecha sólo escribe la base. Al deshacer no se devuelve ninguna marca de origen: los campos tocados quedan sin marca, que ya cuenta como valor de la persona.
  - La cola no lista cambios cuya sugerencia no esté `approved` (o no se pueda ver) y dice «Propuesto por otra persona» también cuando la fila no tiene autor.
  - Aceptar una sugerencia con una propuesta vieja que no coincide o ya no está pendiente avisa en vez de reutilizarla.
  - En el mail diario sólo conservan título las sugerencias que genera el servidor (con `strategy`, o de un detector que un miembro no puede insertar; la política de 0118 sólo le deja `setup_question` y `account_cooling`, que van por tipo) y los cambios de esas sugerencias; el resto va por tipo.
  - Ronda 2: la ventana de deshacer no se toma de la fila tal cual: `applied_at` no puede estar en el futuro, `undo_until` no puede pasar de `applied_at` + 24 h y deshacer vence a las 24 h de `applied_at` (60 s de margen entre relojes). «Cambios de estrategia aplicados» lista sólo lo que el servidor aceptaría deshacer: sugerencia `approved`, coincidencia con ella y ventana abierta. En un alta, `applied_at` y `undo_until` quedan con el reloj del registro creado, así un reloj de la app adelantado no impide deshacerla; los controles no se aflojan. Si hay una propuesta vieja que no sirve, el aviso dice que el cambio se aplique a mano; el destrabe va con la migración (O-012).
  - **Sigue abierto (pide migración):** cualquier miembro puede insertar filas en `strategy_changes` con cualquier `status` y fechas, y marcar una sugerencia como `approved`. Lo anterior acota qué puede lograr con eso, no lo impide: una fila falsa «aplicada» todavía puede hacer que «Deshacer» devuelva el valor que la propia fila muestra como anterior, o borre un registro creado después de la sugerencia con esos mismos valores.

- **D26 (migración de permisos de `strategy_changes`, aprobada por Marcelo el 2026-12-11).** Cierra O-012, O-013 y el resto de O-014: `authenticated` ya no inserta filas directo (sólo 'pending' vía RPC con chequeo de rol), SELECT sólo para quien decide cambios de estrategia, y `decide_strategy_suggestion` usa `auth.uid()` en vez de `p_by`. Migración nueva, re-ejecutable, al final del journal, con test en PGlite; la aplica Lovable con control antes y foto después.
  - **Hecho (2026-12-11, `drizzle/migrations/0122_strategy_changes_permissions.sql`, test `src/lib/strategy-changes-permissions.pg.test.ts`):** sin `INSERT` para `authenticated`; RPC `create_strategy_change` (`security definer`) que sólo crea `pending`, firmada por `auth.uid()` (Telegram nombra a la persona y se le controla el rol igual), sobre una sugerencia `approved` de la misma empresa y con el mismo contenido que ésta; `SELECT` para owner y sales_leader, deal desk sólo `products`; `UPDATE` sin cambios; `decide_strategy_suggestion` conserva la firma y exige `p_by = auth.uid()` a quien tiene sesión.
  - **Opción A (coordinador, 2026-12-11, coherente con D19):** quien no puede decidir un cambio de estrategia tampoco lo acepta: el servidor lo rechaza antes de decidir y sigue pendiente para un líder; posponer y descartar siguen igual. La cola y «Equipo» muestran «Solo la acepta un líder», Telegram no manda el botón y el agente lo ve como `puede_aceptar: false`. Consecuencia a confirmar: Deal Desk ya no acepta una sugerencia de precio sin valor que escribir (propuesta manual, que sólo cierra un líder).
  - **Ronda 2 del PR #211 (2026-12-11, dentro de `0122`, todavía sin aplicar; revisión de Oli y revisión independiente):**
    - O-014: la política de `UPDATE` controla el rol también sobre la fila nueva, y el trigger `strategy_changes_guard` deja a una sesión sólo las escrituras del código: lo propuesto no cambia, `target_id` sólo pasa de vacío a valor al sellar un alta, `previous` y la ventana se escriben al aplicar, y las únicas transiciones son `pending`→`applied`/`rejected`/`done_by_hand` y `applied`→`undone`/`pending` (vuelta atrás, que borra todo lo del intento).
    - La RPC controla el rol contra la tabla de la sugerencia (no contra lo que manda quien llama), admite `manual` sólo si la sugerencia no trae `change`, y guarda como base el valor actual del destino; `p_base` es sólo informativo y no se rechaza (Oli O4: la sugerencia ya quedó aceptada y el reintento no vuelve a proponer, así que un rechazo la dejaría sin propuesta).
    - `decide_strategy_suggestion` aplica la misma regla de rol al aceptar un cambio de estrategia (misma firma).
    - Producción tenía 0 filas en `strategy_changes` (control del 2026-12-11): no hace falta limpiar nada.
  - **Orden de publicación:** aplicar la migración y publicar el código seguidos; entre una cosa y la otra, aceptar un cambio de estrategia lo deja aceptado sin propuesta. Después hay que pedir a Lovable que regenere `types.ts` (RPC nueva).
## 5. Criterios de aceptación

- **CA1 (D13):** el piloto automático pendiente aparece en `/inbox` como un ítem por cuenta, con cada paso que gasta y su costo adentro, y se confirma o cancela ahí; la sugerencia `account_researched` de esa cuenta no suma otro ítem (P-002).
- **CA2:** las acciones de asistentes (`mcp`), del chat del Agente y del piloto aparecen en la misma lista que las sugerencias, con su origen en palabras («Piloto automático», «Agente», «Asistente de IA»: un solo nombre, P-029).
- **CA3:** un aprobador ve las aprobaciones pendientes en `/inbox` y las aplica o rechaza ahí; quien no es aprobador no las ve.
- **CA4 (D9, D11, D12):** con la cola vacía y todas las fuentes leídas, `/inbox` muestra «Estás al día». Fuera de la cola sólo se decide, en el chat del Agente, lo que el Agente propuso ahí; Inicio, Avisos, briefing y mail no tienen botones de decisión.
- **CA5 (D8, D10, D13):** el número de pendientes es el mismo en la cola, Inicio, el briefing y el mail diario para la misma persona; cuenta sólo lo que espera un sí o un no y el piloto suma uno por cuenta.
- **CA6:** decidir por Telegram un ítem lo saca de la cola de la app sin recargar a mano.
- **CA7:** toda decisión se puede deshacer durante la ventana del mazo, en móvil y en escritorio (P5 de `DESIGN.md`; cierra P-007). Si la acción gasta, no se ejecuta antes de que venza la ventana.
- **CA8:** a 375 px los botones de decisión nunca quedan tapados y hay leyenda de gestos (cierra P-003).
- **CA9:** una sugerencia-pregunta no tiene «Marcar como hecha» como principal; el texto sólo nombra botones que existen (P-004).
- **CA10:** ningún texto visible dice «Bandeja», «Hoy → Pendientes del agente» ni «gasta ia» (`autopilot.server.ts:153`, P-005).
- **CA11:** sin cambios de grants ni RLS en `suggestions` y `agent_pending_actions`; los tests de ADR-001 siguen en verde.
- **CA12 (D9, D10):** «Hoy» de Inicio muestra cuántas hay, la más urgente y «Ver todas», que abre `/inbox`; reuniones, tareas y respuestas de Gmail siguen en Inicio y en su pantalla, fuera de la cola y del número (cierra P-001).
- **CA13 (D12):** una acción propuesta en el chat aparece también en la cola. Decidida en el chat, sale de la cola al refrescar (S9); decidida en la cola, el chat la muestra decidida. Nunca se ejecuta dos veces (`decidePending` reclama antes).
- **CA14 (D11):** ningún aviso de la campana pide una decisión ni tiene botones de decidir.
- **CA15 (D16, D19):** un líder ve y decide en `/inbox` los cambios de estrategia pendientes y cuentan en el número; un AE no los ve ni cuentan; deal_desk sólo ve los de `products`.
- **CA16 (D17):** un paso quitado del ítem del piloto queda cancelado y no vuelve en la próxima corrida del piloto.
- **CA17 (D18):** «Ahora» de Inicio no tiene botones de decisión ni muestra sugerencias.

## 6. Datos y seguridad

- **Tablas.** Se leen `suggestions`, `agent_pending_actions`, `approvals` y `strategy_changes` (D16). Sin tablas, columnas, vistas, grants ni migraciones nuevas (D5, D7, CA11). Escriben sólo los decisores de servidor que ya existen: `decideSuggestionCore`, `decidePending` y el core de `decide_approval` vía `decideApprovalNow` (S6) y `applyStrategyChange`/`rejectStrategyChange`/`doneByHandStrategyChange` (S16). La cola no les suma ningún escritor.
- **Clientes.** `/inbox` y el resumen de Inicio leen con el cliente del navegador (RLS) y nunca escriben (guarda de fuente, S12). Toda decisión va por server function con la sesión de la persona (`requireSupabaseAuth` → `userCtx`). El mail diario y Telegram leen con el cliente privilegiado (sin RLS): ahí el filtro explícito del loader es la única barrera.

| Fuente | Quién la ve | Filtro explícito del loader (replica la RLS) | Quién la decide |
|---|---|---|---|
| `suggestions` | su dueño o sin asignar | `org_id`, `status=pending`, `user_id` nulo o propio, `canViewStrategy`, `limitStrategy` | `decideSuggestionCore` (`canActOnSuggestion`, grants 0118) |
| `agent_pending_actions` | sólo su autor | `org_id`, `user_id=userId`, `status=pending` | `decidePending` (`user_id` + `canUseTool` con sus roles) |
| `approvals` | owner, sales_leader, deal_desk | `org_id`, `status=pending`; nada si el rol no decide | core `decide_approval` + trigger `guard_approval` |
| `strategy_changes` | quien puede aplicarlo: owner, sales_leader; deal_desk sólo `products`; precios sólo con `canPrice` | `org_id`, `status=pending`, `canApplyChange(roles, target_table)` (S15) | `applyStrategyChange` / `rejectStrategyChange` / `doneByHandStrategyChange`, sólo con la sesión de la persona; ni cliente privilegiado ni Telegram (S16) |

- **Por rol.** AE y SDR no ven ni deciden aprobaciones ni cambios de estrategia (D19); nadie ve acciones pendientes de otro; precios sólo con `canPrice`. Telegram decide sugerencias y acciones pendientes, no aprobaciones (`guard_approval` lee `auth.uid()`; abrirlo es migración, S7). Efecto visible: Deal Desk pasa a ver sus aprobaciones contadas en mail y briefing (S8).
- **Qué se guarda.** Sólo el estado que ya guarda cada decisor. La cola no suma llamados de IA ni logs, y nunca guarda prompts, respuestas de IA ni texto de error de proveedor (CLAUDE.md §7). Una lectura que gasta muestra su resultado completo (S11).

## 7. Riesgos y vuelta atrás

| Riesgo | Cómo se detecta y se evita |
|---|---|
| Loader privilegiado sin filtro: el mail o Telegram cuenta lo que la persona no ve | Test del loader con fake client que graba filtros por fuente y rol; revisión de Oli (S8) |
| Falso «Estás al día» si falla una lectura | Contrato `failed`: la cola dice qué fuente no leyó; test (S10) |
| Una decisión se escribe desde el navegador (el `update` de `approvals.tsx` mueve el deal antes de reclamar) | Guarda de fuente (S12) y `decideApprovalNow` (S6) |
| Doble decisión (chat y cola, app y Telegram) | Los decisores reclaman antes de ejecutar; test «doble decisión aplica una vez» |
| Cola vieja tras decidir en otro canal | Refresco al volver el foco, cada 30 s y después de decidir (S9) |
| Dos ítems por lo mismo del piloto | Agrupar por cuenta (D13), con test |
| Romper ADR-001 | Tests de 0118 en verde (CA11) |

**Vuelta atrás:** cada paso del plan es un PR revertible; revertir el código alcanza. No hay tablas, filas ni migraciones
que deshacer y no se tocan datos de producción. Lo decidido antes de revertir queda decidido, como cualquier decisión de hoy.

## 8. Preguntas cerradas para Marcelo

Respondidas: D14.

## 9. Fuera de alcance

- Cambiar qué detecta cada detector, el umbral del piloto automático o los topes de gasto.
- Grants, RLS o migraciones (si hicieran falta, frena y va por PREGUNTÁ PRIMERO).
- Historial y alta manual de Aprobaciones (`approvals.tsx:67`), y si «Aprobaciones» sale del menú: lo define el flujo de Maga.
- La bandeja de respuestas de Gmail (`/replies`) y el texto de errores de proveedores en Avisos (P-022, va por su lote).
- Rediseño de la tarjeta de estrategia de Inicio (P-006) y la carta de onboarding del AE (M-004).

## Revisión de Sergio

Sergio: NO LISTA · 2026-12-10 · Plan: `specs/cola-unica/plan-tecnico.md` · ADR: `decisions/adr-002-cola-unica.md` (borrador)

La arquitectura cierra sin migraciones ni cambios de RLS o grants. Falta lo que la spec tiene que decir antes del build:

- **S1 BLOQUEANTE:** falta la sección «Datos y seguridad». Tiene que decir, por fuente, quién la ve y quién la decide (tabla «Permisos» del plan), que los lectores con cliente privilegiado (mail diario, Telegram) replican la RLS con filtros explícitos, y que el navegador sólo lee. La escribe el orquestador con Marcelo.
- **S2 BLOQUEANTE:** falta «Riesgos y vuelta atrás» (falso «Estás al día» si falla una lectura, loader privilegiado sin filtro, vuelta atrás = revertir el PR, sin datos que deshacer).
- **S3 BLOQUEANTE (Marcelo):** las preguntas 1–3 de §6 definen qué cuenta CA5 y qué prohíbe CA4; se responden antes del build.
- **S4 BLOQUEANTE (Marcelo):** CA4 («ningún otro lugar ofrece decidir») choca con confirmar dentro del chat del Agente (`agent.tsx:144-148`). Hay que decidir si el chat conserva su botón.
- **S5 BLOQUEANTE (Marcelo):** el piloto crea la acción pendiente y además una sugerencia `account_researched` que manda a confirmarla (`autopilot.server.ts:143-158`): en la cola serían dos ítems por lo mismo.
- **S6 CONDICIÓN:** las aprobaciones se deciden con el core de `decide_approval` vía una server function fina (`decideApprovalNow`), nunca con el `update` del navegador de `approvals.tsx:49-65`.
- **S7 CONDICIÓN:** CA6 aplica a sugerencias y acciones pendientes. Las aprobaciones no se deciden por Telegram en esta entrega (`guard_approval` lee `auth.uid()`; abrirlo es migración y va por PREGUNTÁ PRIMERO).
- **S8 CONDICIÓN:** CA5 se cumple con un único `queueCount(loadDecisionQueue(...))` en cola, Inicio, briefing, mail y agente; un test con fake client verifica los filtros explícitos por fuente y rol. Efecto visible: Deal Desk pasa a ver sus aprobaciones contadas en mail y briefing.
- **S9 CONDICIÓN:** CA6 sin realtime: la cola refresca al volver el foco, cada 30 s y después de cada decisión.
- **S10 CONDICIÓN:** con una fuente sin leer, la cola lo dice y no muestra «Estás al día».
- **S11 CONDICIÓN:** confirmar desde la cola una lectura que gasta (`SPENDING_READS`) muestra el resultado completo.
- **S12 CONDICIÓN:** CA11 se verifica además con una guarda de fuente: ningún archivo de la cola escribe `suggestions`, `agent_pending_actions` ni `approvals` con el cliente del navegador.
- **S13 NOTA:** el texto de CA10 está hoy en `autopilot.server.ts:153`, no en `:152`.

## Validación

Maga: flujo propuesto · 2 pasos (antes 5) · 2026-12-10

Varo: diseno.md · 17 estados · 2026-12-11 · dirección A «Libro» (elegida por Claude según D15; revisar en `docs/design/direcciones-cola-unica.html`)

Sergio: LISTA CON CONDICIONES · 2026-12-11 · S14 verificado (§3, §6, D19, CA15–CA17) · Plan actualizado (D16–D19) · ADR-002: una línea en Consecuencias

- **S22 NOTA:** en §6 «Tablas», la lista de escritores no nombra los decisores de `strategy_changes` (`applyChange`, `rejectChange`, `markDoneByHand`); la fila de la tabla sí los nombra y es la que vale.

Antes (NO LISTA, 2026-12-11):

S1–S13 resueltos (§6, §7, D9–D14, CA4–CA13; S13 corregido en CA10). D16–D18 no rompen la arquitectura ni piden migración.
Único bloqueante, editorial y sin decisión de Marcelo:

- **S14 BLOQUEANTE → resuelto 2026-12-11 (§3, §6, D19, CA15–CA17):** D16–D18 no llegaron a la spec. Sumar: fila `strategy_changes` en §3 (`strategy-execute.tsx:238`, `strategy.functions.ts:25-28`) y en la tabla de §6 (copiar la del plan); CA15 (D16: un líder ve y decide en `/inbox` los cambios de estrategia pendientes; un AE no los ve ni cuentan), CA16 (D17: un paso quitado queda cancelado y no vuelve en la próxima corrida del piloto) y CA17 (D18: «Ahora» de Inicio no tiene botones de decisión).
- **S15 CONDICIÓN:** el loader filtra `strategy_changes` por `org_id`, `status=pending` y `canApplyChange(roles, target_table)` (op manual → sólo owner/sales_leader); test con fake client: AE sin cambios, deal_desk sólo `products`. Lectura con `fetchAll`, nunca `.limit(50)`.
- **S16 CONDICIÓN:** los cambios de estrategia se deciden sólo con `applyStrategyChange`/`rejectStrategyChange`/`doneByHandStrategyChange` y la sesión de la persona; ningún cliente privilegiado los decide y Telegram tampoco (CA6 no aplica a este tipo).
- **S17 CONDICIÓN:** si aplicar devuelve `needs_confirmation`, el ítem vuelve con «¿Sustituir un valor escrito por una persona?»; `overwrite: true` nunca se manda sin ese sí.
- **S18 CONDICIÓN:** el deshacer de 24 h de los cambios aplicados sigue disponible en `/inbox`, fuera de la lista y del número.
- **S19 CONDICIÓN (D17):** al vencer la ventana, los pasos quitados se cancelan con `decidePending` y los que quedan se confirman; salir sin confirmar no cancela nada. Test: el piloto no re-propone un paso cancelado (índice 0107).
- **S20 CONDICIÓN (D18):** `guide-card.tsx:113` deja de usar `SuggestionDeck` y `homeFocus` pierde el caso «sugerencia».
- **S21 NOTA:** hoy `StrategyChanges` muestra cambios de precio a todo miembro; con S15 la cola sólo los muestra a roles `canPrice`.
- Elisa: escenarios.md · 24 escenarios (ALTA 19) · 2026-12-11
