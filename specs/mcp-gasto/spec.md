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
