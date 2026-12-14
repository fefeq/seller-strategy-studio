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

**CA1 (límite, O-028).** `src/lib/mcp/ai-limit.ts:9-12` (constantes y herramientas), `:61` (`mcpAiGate`). El control
corre dentro de `ask()` (`src/lib/ai-gateway.ts:53`), así que sólo cuenta y frena cuando de verdad se va a pagar un
modelo. La fila de cada llamada lleva `tool` y `user_id` (`src/lib/ai-usage.ts:49-52`) y se escribe con el cliente
del servidor: con el del usuario, RLS la rechazaba si la empresa activa cambiaba a mitad de la llamada y el límite
no contaba (hallazgo de la revisión de seguridad del commit). Sin `user_id`/`tool` previos no hizo falta migración.

**CA2 (tope).** `src/lib/mcp/ai-limit.ts:25` (`capText`: Owner ve el enlace al tope, el resto «Pídele al Owner que lo
revise.»; gasto ilegible también frena). App y Telegram no pasan `gate`: sin cambios.

**CA3.** `src/lib/mcp/tools/agent-tools.ts:169`; manifest regenerado con el extractor.

**CA4 (F-025).** `src/lib/mcp/context.ts:15` (`mcpAppContext`, nunca lanza), `src/lib/mcp/index.ts:24`,
`agent-tools.ts:226-228`, y las dos métricas de finanzas en `src/lib/mcp/tools/metrics.ts:23`.

**CA5 (O-029).** `agent-tools.ts:191` y `src/lib/mcp/tools/companies.ts:59`.

**CA6.** lint (0 errores), tsc, 8383 tests y build en verde. Sin dependencias, sin migración, sin archivos NUNCA.

**Interpretaciones y límites conocidos**

- `drive_read_file` sobre un Doc, hoja o texto no llama a la IA: no se limita ni se frena por tope (sólo los PDF).
- El límite es por persona en todas sus empresas y con ventanas móviles (última hora, últimas 24 h).
- Las llamadas simultáneas se cuentan en memoria, por instancia del servidor: con varias instancias, una ráfaga puede
  pasar el límite por las que estén en vuelo.
- Una llamada que el proveedor rechaza (no se cobra) no cuenta.
- Una herramienta ya oculta para el rol, llamada desde un listado en caché, responde «no encontrada» (del SDK); el
  chequeo al ejecutar queda como segunda barrera.
- `errorText` traduce un 401/402 del proveedor de IA como sesión caducada o saldo agotado (igual que en la app).
- Las filas O-028 y O-029 de `hallazgos.md` viven en la rama `docs/ui-b-capa3`: se cierran (con F-025) cuando esa
  rama esté en `main`; acá no se duplican.

**Queda manual (después de publicar; gasta IA)**

1. Conectar un asistente a `https://nokko.ai/mcp` con un AE: en la lista no aparecen `set_currency`,
   `set_play_enabled` ni las métricas de finanzas; con el Owner sí.
2. Pedir un `draft_followup`: responde el borrador y queda una fila en `integration_usage` con `tool` y `user_id`.
3. Con el tope de IA en US$ 0, repetirlo: mensaje del tope y sin fila nueva. Restaurar el tope.
