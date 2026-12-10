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

## 6. Datos y seguridad

- **Tablas.** Se leen `suggestions`, `agent_pending_actions` y `approvals`. Sin tablas, columnas, vistas, grants ni migraciones nuevas (D5, D7, CA11). Escriben sólo los decisores de servidor que ya existen: `decideSuggestionCore`, `decidePending` y el core de `decide_approval` vía `decideApprovalNow` (S6). La cola no les suma ningún escritor.
- **Clientes.** `/inbox` y el resumen de Inicio leen con el cliente del navegador (RLS) y nunca escriben (guarda de fuente, S12). Toda decisión va por server function con la sesión de la persona (`requireSupabaseAuth` → `userCtx`). El mail diario y Telegram leen con el cliente privilegiado (sin RLS): ahí el filtro explícito del loader es la única barrera.

| Fuente | Quién la ve | Filtro explícito del loader (replica la RLS) | Quién la decide |
|---|---|---|---|
| `suggestions` | su dueño o sin asignar | `org_id`, `status=pending`, `user_id` nulo o propio, `canViewStrategy`, `limitStrategy` | `decideSuggestionCore` (`canActOnSuggestion`, grants 0118) |
| `agent_pending_actions` | sólo su autor | `org_id`, `user_id=userId`, `status=pending` | `decidePending` (`user_id` + `canUseTool` con sus roles) |
| `approvals` | owner, sales_leader, deal_desk | `org_id`, `status=pending`; nada si el rol no decide | core `decide_approval` + trigger `guard_approval` |

- **Por rol.** AE y SDR no ven ni deciden aprobaciones; nadie ve acciones pendientes de otro; precios sólo con `canPrice`. Telegram decide sugerencias y acciones pendientes, no aprobaciones (`guard_approval` lee `auth.uid()`; abrirlo es migración, S7). Efecto visible: Deal Desk pasa a ver sus aprobaciones contadas en mail y briefing (S8).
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
