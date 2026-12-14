# MCP: gasto de IA con límite, herramientas por rol y errores limpios

Revisado: 2026-12-14 · Carril: MEDIANO (toca gasto) · Sin migración · Hallazgos: O-028, F-025, O-029 · Fuente: auditoría de Oli 2026-12-14

## Problema

Por MCP (asistentes externos), `draft_proposal`, `draft_followup` y `drive_read_file` están marcadas «read» pero llaman
a la IA: se ejecutan sin confirmación, sin límite por usuario y saltean el tope mensual (lo manual pasa siempre en
`assertAiAllowed`, `src/lib/ai-budget.ts:163-168`). Además el listado muestra ~139 herramientas a cualquier rol
(F-025) y los errores de proveedores vuelven crudos al cliente (O-029, CLAUDE.md §7).

## Decisiones

- **D1** (Marcelo, 2026-12-14): límite de llamadas por usuario, no confirmación. Las herramientas siguen respondiendo al
  instante.
- **D2** (Marcelo, 2026-12-14): por MCP, las herramientas que gastan IA respetan el tope mensual de la empresa aunque
  las pida una persona. Excepción acotada al MCP: en la app y en Telegram sigue valiendo «lo que pide una persona
  siempre corre».
- **D3** (orquestador): límites como constantes en código: 30 llamadas con IA por usuario por hora y 200 por día,
  contadas desde `integration_usage` (`user_id`, `tool`, `created_at`), sin tabla nueva. Si esas filas no traen
  `user_id`/`tool` por la vía MCP, se completan al registrar (sin migración); si hiciera falta migración, se frena y se
  pregunta.
- **D4** (orquestador): esas tres herramientas pierden `readOnlyHint` e `idempotentHint` (un cliente no debe
  auto-aprobarlas).
- **D5** (Oli): F-025 se resuelve con `createAppContext` (roles de la empresa activa) + `enabled` por herramienta usando
  `canUseTool`; se mantiene el chequeo al ejecutar (`switch_company` cambia el rol y hay clientes con listado en caché).
- **D6** (orquestador): errores al cliente MCP vía `errorText(e)`; nunca `e.message` crudo de proveedores.
- **D7** (orquestador): `src/routes/mcp.ts` lo genera el plugin de Lovable: no se toca; el límite de tamaño de body
  queda al de la plataforma (O-003 sigue parcial).

- **D8** (orquestador, 2026-12-14, tras la revisión independiente):
  1. Si no se pueden leer los roles, `tools/list` no oculta nada; decide el chequeo al ejecutar, que pide probar de
     nuevo. Una herramienta oculta por rol responde al llamarla el texto de permiso, no «no encontrada».
  2. El control es del bucle de gasto: toda herramienta que por MCP llame a la IA pasa por el límite y el tope y no
     anuncia `readOnlyHint`/`idempotentHint`; un test falla si falta alguna en la lista.
  3. Dentro de una llamada no se cuenta dos veces (fila y en vuelo). El exceso entre instancias queda aceptado.
  4. La fila de una llamada exige empresa y persona; si falla después de pagar, se loguea y se entrega la respuesta.
  5. Al cliente MCP sólo llegan mensajes propios; el resto, texto genérico aunque parezca español.
  6. Los handlers que controlan el rol por dentro se ocultan también del listado cuando corresponde.

## Criterios de aceptación

- **CA1** Usuario que supera 30/h o 200/día recibe por MCP un mensaje claro en español neutro con «tú» («Llegaste al
  límite de N pedidos con IA por hora. Prueba de nuevo en unos minutos.») y no se llama a la IA. Test.
- **CA2** Con el tope mensual alcanzado, esas herramientas por MCP no llaman a la IA y lo dicen (mismo texto que FL-84/85
  según rol). En la app, lo manual sigue corriendo. Test de ambos caminos.
- **CA3** Las tres herramientas no anuncian `readOnlyHint`/`idempotentHint`. Test.
- **CA4** `tools/list` por MCP muestra sólo las herramientas que el rol puede usar; un AE no ve `set_currency` ni
  `set_play_enabled`; el chequeo al ejecutar sigue. Test.
- **CA5** Errores al cliente MCP pasan por `errorText`. Test con un error de proveedor que contiene texto sensible.
- **CA6** lint, tsc, test, build en verde; sin dependencias nuevas, sin migración, sin tocar archivos NUNCA.

## Fuera de alcance

Límite de body en `/mcp` (D7) · `bun audit` y actualización del SDK (dependencia: PREGUNTÁ PRIMERO) · cambiar D7 del
tope en la app.

## Build (2026-12-14, rama `fix/mcp-gasto`, PR abierto; sin merge ni publicar)

**CA1 (límite, O-028).** `src/lib/mcp/ai-limit.ts` (constantes, herramientas y `mcpAiGate`). El control corre dentro
de `ask()` (`src/lib/ai-gateway.ts`), así que sólo cuenta y frena cuando de verdad se va a pagar un modelo. La fila de
cada llamada lleva `tool`, `user_id` y `org_id` (`logAiCall`, `src/lib/ai-usage.ts`) y se escribe con el cliente del
servidor: con el del usuario, RLS la rechazaba si la empresa activa cambiaba a mitad de la llamada. Sin migración.

**CA2 (tope).** `capText` en `ai-limit.ts` (Owner ve el enlace al tope, el resto «Pídele al Owner que lo revise.»;
gasto ilegible también frena). App y Telegram no pasan `gate`: sin cambios.

**CA3.** `src/lib/mcp/tools/agent-tools.ts`; manifest regenerado con el extractor.

**CA4 (F-025) y D8.1, D8.7.** `src/lib/mcp/context.ts` (`mcpAppContext`, `markListing`, `listedFor`). El SDK aplica
`enabled` también en `tools/call` (ahí respondía «Tool … not found»); como en una llamada sólo evalúa la herramienta
pedida y en un listado todas en orden, la primera (`list_companies`) marca el listado y sólo entonces se filtra. El
contexto cargado para el listado lo reusa el handler. Ocultas por control interno: `delete_segment`, `delete_icp`,
`delete_pillar` (sólo Owner). `set_autopilot_threshold`, el Asesor y los plays a medida ya tenían `roles`. Probado
contra el handler real del SDK (`tools-by-role.test.ts`).

**D8.2.** `src/lib/mcp/ai-reach.test.ts` recorre el código con el compilador de TypeScript desde cada herramienta
hasta las llamadas que pagan un modelo. Las que **MCP ejecuta** y llegan a la IA son sólo `draft_proposal`,
`draft_followup` y `drive_read_file`: no hubo que sumar ninguna. Las demás que usan IA son de escritura y por MCP sólo
dejan una acción pendiente que una persona confirma en la app (ya declaran `readOnlyHint: false`):

- con confirmación de gasto propia (`SPEND_TOOLS`): `research_account`, `research_stakeholder`,
  `refresh_account_signals`, `create_battlecard_from_reviews`, `complete_account`;
- sin estimación de gasto: `draft_artifact`, `review_call`, `listening_coaching`, `prepare_meeting_brief`,
  `drive_import_to_knowledge`, `decide_suggestion`, `start_onboarding_read`, `approve_onboarding_block`.

`competitor_reviews` gasta Apify (`SPEND_TOOLS`), no un modelo.

**CA5 (O-029) y D8.5.** `src/lib/mcp/error-text.ts`: sólo pasan `UserError` (nuevo, `src/lib/errors.ts`), `ToolError`,
`ProviderError`, `DriveError` y `AiPausedError`. Los textos de Apollo y del 422 de Parallel que repiten el cuerpo del
proveedor siguen siendo `Error`. Un `error` guardado en la base y devuelto como dato (Stripe, informes de Parallel) se
reemplaza en la salida MCP; la app no cambia.

**CA6.** lint (0 errores), tsc, 8408 tests y build en verde. Sin dependencias, sin migración, sin archivos NUNCA.

**Interpretaciones y límites conocidos**

- `drive_read_file` sobre un Doc, hoja o texto no llama a la IA: no se limita ni se frena por tope (sólo los PDF).
- El límite es por persona en todas sus empresas y con ventanas móviles (última hora, últimas 24 h).
- Aceptado (D8.3): las llamadas en vuelo se cuentan en memoria por instancia; con varias, una ráfaga puede pasar el
  límite. Lo mismo para una llamada cuya fila no se pudo escribir: sigue contando sólo en esa instancia.
- Una llamada que el proveedor rechaza (no se cobra) no cuenta.
- Las escrituras que usan IA no tienen límite al **encolarse** por MCP: el gasto ocurre al confirmar, en la app, donde
  lo que pide una persona siempre corre (D2).
- Un mensaje propio que todavía sea `Error` llega a MCP como texto genérico: para que pase, usar `UserError`.
- Las filas O-028 y O-029 de `hallazgos.md` viven en la rama `docs/ui-b-capa3`: se cierran (con F-025) cuando esa
  rama esté en `main`; acá no se duplican.

**Queda manual (después de publicar; gasta IA)**

1. Conectar un asistente a `https://nokko.ai/mcp` con un AE: en la lista no aparecen `set_currency`,
   `set_play_enabled` ni las métricas de finanzas; con el Owner sí.
2. Pedir un `draft_followup`: responde el borrador y queda una fila en `integration_usage` con `tool` y `user_id`.
3. Con el tope de IA en US$ 0, repetirlo: mensaje del tope y sin fila nueva. Restaurar el tope.
