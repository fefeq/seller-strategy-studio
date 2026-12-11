# Plan técnico — onboarding-v2
Revisado: 2026-12-11 · Spec: `specs/onboarding-v2/spec.md` · Respeta: D1–D17 · ADR-001 no aplica (no escribe `action`)

## Cómo encaja en lo que ya existe
- Se tocan: `src/lib/onboarding.ts` (BLOCKS, `Finding`, pasos), `src/lib/onboarding.server.ts` (Conocimiento), `src/lib/setup-extraction.ts` (+ productos en el mismo esquema), `src/lib/setup-undo.ts`, `src/lib/agent/tools/core-write.ts` (tool `upsert_product`), `src/components/onboarding/{reading,blocks}.tsx`, `steps.tsx` (paso final), ruta `onboarding.tsx`, `AGENTS.md` (líneas 11, 36 y 63).
- Nuevo puro y testeado: `src/lib/first-number.ts` y `src/lib/onboarding-knowledge.ts` (título, origen, recorte).
- No se toca: `applySetupItems`/`undoSetupItems` (sólo crecen sus tablas), `monthBudget`/`logUsage`, `/onboarding/completar`, archivos NUNCA.

## Datos
- Migración: **no**. `findings`, `block_status` y `proposal` son jsonb: `Finding.block?` y el bloque `products` son aditivos; sesiones viejas sin esos campos se leen igual.
- Paso final: se conserva el id `roadmap` (lo leen `onboardingDone`, `guide.ts`, detectores y filas en producción); cambia su contenido. `reading` sigue como id: sólo muestra avance. Una sesión guardada en `reading` con la lectura terminada abre Líneas de negocio (D16), no la revisión.
- Conocimiento: `knowledge_docs` sección `company`, scope `team`, título `Leído en el onboarding · <origen>` (Web · host, nombre del documento, Texto pegado). Re-lectura: busca por org + sección + título; si existe y nadie lo editó, actualiza; si una persona lo editó, no lo pisa. Sin índice único: una carrera entre dos miembros puede duplicar (aceptado; cerrarlo pide migración).
- Productos: `products` ya tiene único `(org_id, lower(trim(name)))`. Si el nombre existe, la tarjeta dice «Ya está en Productos» y no se escribe. `price` tiene default 0: la tool exige precio explícito.
- Vuelta atrás: revertir el PR. Lo escrito en Conocimiento queda (se borra a mano desde `/hub`, sólo Owner); productos se deshacen como hoy (Owner).

## Permisos
- Sin objetos nuevos: no hay `GRANT` que declarar. RLS sin cambios.
- `knowledge_docs` desde el job: corre con cliente admin (sin RLS). Inserta con `org_id`, `created_by` = quien lanzó y sección no vinculante; nunca `rules`/`mandatory`.
- `upsert_product`: roles `owner`, `sales_leader`, `deal_desk` (los de la RLS de precios). Otro rol ve el bloque Productos desactivado con el motivo (D17: hoy sin camino; se cubre con test de componente).
- D15: `set_quota` y `upsert_segment` ya exigen `owner`/`sales_leader` (`strategy.ts:88,229`), los mismos que entran al recorrido (`onboarding.tsx:71`). Sin permisos nuevos.

## Contratos
- `upsert_product` (write, registro del agente): `{ name, description?, price ≥ 0 obligatorio, billing? }` → `{ id }` o error si el nombre existe. TITLES + manifest regenerado con el extractor.
- `firstNumber({ quota, segments[{ name, winRate|null }], currency })` → `{ status: "ok" | "sin_dato", lines[], range?, missing[] }`. Cuota = `quotas` de la persona en el trimestre actual. Por segmento con win rate > 0: `cuota ÷ (wr/100)`. Uno: una cifra. Varios: «entre X e Y» y la cuenta por segmento («si todo viniera de…»), nunca un reparto inventado. Sin win rate: ese segmento dice «sin dato». Todo en la moneda de la empresa.
- Extracción: `products?[{ name, description, price|null, billing|null, source }]` en el mismo llamado (sin costo nuevo).
- D15, cuota: hoy `setupItems` no crea ítem si `quarter_quota` falta (`setup-extraction.ts:207`). Si tampoco hay cuota > 0 del trimestre en la base, Objetivos agrega un ítem `set_quota` sin `user_id` ni `period` (= quien aprueba, trimestre actual: lo mismo que lee `firstNumber`), con campo vacío; sin monto no cuenta en N. Monto > 0 (lo exige la tool).
- D15, win rate: si un segmento propuesto no trae `win_rate_target`, su tarjeta lo pide (> 0 y ≤ 100: con 0 la cuenta divide por cero). Un segmento que ya existe sin win rate y que `protectManual` dejó sin ítem también lo pide, con `segment_id` y sólo ese campo.
- `set_quota` no tiene undo hoy (`setup-undo.ts`) y un `upsert_segment` con `segment_id` tampoco: deshacer Objetivos no borra la cuota. El paso final lee la base, así que siempre muestra lo que quedó.

## Orden de ejecución
1. Puros + tests: `first-number.ts` (cuota vacía, dos monedas, varios segmentos), `onboarding-knowledge.ts`, `Finding.block`, BLOCKS.
2. Esquema de extracción + `proposalItems` (grupo Productos, D9) + ítems de cuota y win rate que faltan (D15), con tests.
3. Tool `upsert_product` + `setup-undo` (sólo filas creadas dan undo) + TITLES/manifest.
4. Job: entradas de Conocimiento después de `source_status`, con el texto completo ya extraído.
5. UI: lectura sólo avance → revisión por bloque con hallazgos → paso final; D3 a 375 y 1440 px.
6. AGENTS.md y `docs/estado-actual.md`.

## Lo que descarté
- Productos «Deducido» automáticos (opción B): pide columna de origen y precio nulo → migración (GRANDE, PREGUNTÁ PRIMERO).
- Índice único para Conocimiento: duplicar en una carrera rara no justifica una migración.
- Win rate promedio entre segmentos: no hay pesos aprobados; promediar es estimar.
- Llamado de IA para transcribir los PDF legacy (`files` en data URL): es gasto nuevo; esos no dejan entrada.
