# Plan técnico — sugerencia-resultado (F-024)
Revisado: 2026-12-14 · Spec: `specs/sugerencia-resultado/spec.md` (rama `docs/pendientes-uat`) · Respeta: D1–D4 · Cita: ADR-001, ADR-002

## Cómo encaja en lo que ya existe
- Se toca: `src/lib/daily-queue.ts` (`OUTCOMES`, `toggleOutcome`, `parseOutcomes` quedan como lógica pura; `readOutcomes`/`saveOutcomes`
  pasan a ser sólo la fuente de la migración local), `src/components/suggestions.tsx:262` (`OutcomeCapture` lee y escribe en la base),
  `src/routes/_authenticated/metrics.tsx` (un bloque más en su `useQuery`), migración nueva + su test PGlite.
- NO se toca: `suggestions` ni sus grants (ADR-001), `decisionQueue`/`loadDecisionQueue` (ADR-002: el resultado no es un ítem de la
  cola), `DraftBox`/`readVariant` (las variantes del borrador siguen en el dispositivo; sólo viaja el booleano «editado»).
- `item.id` de un ítem `kind: "suggestion"` es `suggestions.id` (`src/lib/decision-queue.ts:233`): el vínculo es una FK real.

## Datos — migración `0130_suggestion_outcomes.sql` (journal idx 128, tras `0129_invites_require_verified_email_comment`)
Tabla `public.suggestion_outcomes`, re-ejecutable (`IF NOT EXISTS`, `DROP … IF EXISTS` antes de cada política/trigger):
- `id uuid pk default gen_random_uuid()` · `org_id uuid not null → organizations(id) on delete cascade`
- `suggestion_id uuid not null → suggestions(id) on delete cascade` (RESTRICT bloquearía borrar una empresa)
- `outcome text null CHECK (outcome IN ('replied','objection','meeting','no_reply'))` — NULL = deshecho, la fila queda
- `draft_edited boolean not null default false` · `recorded_by uuid not null default auth.uid()` · `recorded_at timestamptz not null default now()`
- `updated_by uuid` · `updated_at timestamptz not null default now()`
- Índices: `UNIQUE (suggestion_id)` (una verdad por sugerencia; ver DECISIONES_PM) · `(org_id, recorded_at desc)` para Métricas.
- Trigger BEFORE INSERT/UPDATE (`SET search_path = ''`, patrón 0124): `updated_at := now()`, `updated_by := auth.uid()`; en INSERT de
  roles de navegador, `recorded_at := least(recorded_at, now())` (lo migrado conserva su fecha, nunca una futura).
- Sin backfill: lo local entra por el cliente (ver Orden). Vuelta atrás en el encabezado del archivo, como 0122.
- Si se sigue el patrón del repo, `0131_suggestion_outcomes_comment.sql` con el `COMMENT ON TABLE`.

## Permisos (regla-permisos-supabase: GRANT en el mismo archivo)
- `ENABLE ROW LEVEL SECURITY`; `REVOKE ALL ON TABLE … FROM PUBLIC, anon, authenticated` (incluye MAINTAIN).
- `service_role`: `SELECT, INSERT, UPDATE, DELETE`. `anon`: nada.
- `authenticated`: `SELECT`; `INSERT (org_id, suggestion_id, outcome, draft_edited, recorded_at)`; `UPDATE (outcome, draft_edited)`.
  Sin DELETE: deshacer = `outcome := NULL` (D2 «nada se borra a escondidas»). Columnas por grant, precedente 0118.
- Políticas (todas `TO authenticated`):
  - read: `is_org_member(org_id)` → el equipo ve los resultados (CA1); el texto de la sugerencia sigue bajo la RLS de `suggestions`.
  - insert: `is_org_member(org_id) AND recorded_by = auth.uid() AND EXISTS (SELECT 1 FROM suggestions s WHERE s.id = suggestion_id
    AND s.org_id = org_id)` — el EXISTS corre con la RLS de quien escribe: sólo marca lo que puede ver (suyas, sin asignar o, líder, todas).
  - update: USING y WITH CHECK `is_org_member(org_id) AND (recorded_by = auth.uid() OR has_org_role(org_id,'owner') OR
    has_org_role(org_id,'sales_leader'))` → el autor lo suyo, el líder corrige.
- Función nueva `public.suggestion_outcome_counts(p_org uuid, p_from timestamptz, p_to timestamptz)` → `(outcome text, accepted boolean,
  n int)`. SECURITY DEFINER, `SET search_path = public, pg_temp`, exige `is_org_member(p_org)` (si no, 42501); sólo agregados, nunca filas.
  `REVOKE ALL … FROM PUBLIC, anon`; `GRANT EXECUTE … TO authenticated, service_role`. Motivo: un AE no ve las sugerencias asignadas a
  otros, así que no puede saber cuáles fueron aceptadas; la función da el conteo del equipo sin exponer las sugerencias.

## Contratos
- `OutcomeCapture`: `upsert` del navegador (`onConflict: suggestion_id`) con la sesión; error → `toast(errorText(e))` y el chip vuelve
  a su estado anterior. Nada de service role ni server function (no ejecuta nada; ADR-001 no aplica).
- Métricas: `supabase.rpc("suggestion_outcome_counts", …)` en el período elegido; muestra conteos por tipo de las aceptadas
  (`status = 'approved'`) y aparte las no aceptadas. Sin dato → «sin dato», nunca estimación (D4, P1).
- Sin cambios para otros proyectos, MCP ni Telegram.

## Migración de lo local (D3, CA2)
Al montar Sugerencias, una vez por org y usuario (`nokko-outcomes-migrated:<org>:<user>` en el dispositivo):
1. `parseOutcomes` del log local; 2. `select id from suggestions where id in (claves)` → descarta lo que ya no existe o no se ve;
3. `insert … on conflict (suggestion_id) do nothing` con `recorded_at = at` y `draft_edited = edited`; 4. si no hubo error, marca el
flag. El log local NO se borra en esta versión (se borra en una spec posterior). Re-correr no duplica (UNIQUE + do nothing).
Lo descartado en 2 y los conflictos de 3 se cuentan y se informan en un toast discreto, nunca en silencio.

## Tests PGlite (`src/lib/suggestion-outcomes.pg.test.ts`, con `pg-harness` + migraciones de `suggestions`)
CA1 el AE de A marca una suya y otro miembro de A la lee · insertar con `recorded_by` ajeno falla · AE no marca una asignada a otro ·
AE no corrige la de otro; Owner sí · DELETE de authenticated falla · UPDATE de `suggestion_id`/`org_id` falla (grant).
CA4 Owner de B no lee, no inserta, no actualiza nada de A; `suggestion_outcome_counts(A)` como B → 42501; `anon` sin privilegios.
CA2 doble ejecución de la migración local: mismas filas; `recorded_at` futuro queda en `now()`. Migración aplicada dos veces sin error.
CA3 conteos por tipo y `accepted`, ignorando `outcome IS NULL`. Test unitario de la migración local (función pura sobre el log).

## Orden de ejecución
1. OK de Marcelo a este plan (D1) y revisión de Oli de la sección Permisos. 2. Migración + test en el PR. 3. El agente de Lovable la
aplica en producción (con foto de permisos antes/después). 4. Recién entonces se publica el código: el código nuevo sin la tabla falla.

## Riesgos y vuelta atrás
- Código: revertir el PR; el log local sigue intacto, así que nadie pierde lo que tenía en su dispositivo.
- Base: migración nueva al final con `DROP FUNCTION suggestion_outcome_counts`, `DROP TABLE suggestion_outcomes` (pierde lo marcado
  desde la salida; requiere OK de Marcelo por ser borrar datos) o, sin pérdida, dejar la tabla y sólo revertir el código.
- Navegador compartido: el log local es por empresa, no por persona; lo migra quien abra primero. Aceptable, se documenta.
- Número 0130: verificar el journal al crear la rama; si otro PR lo tomó, siguiente libre.

## Lo que descarté
- Server function con service role: no hace falta; la RLS alcanza y ADR-001 pide eso sólo para lo que ejecuta acciones.
- Columnas en `suggestions`: obliga a ampliar sus grants y reemplazar ADR-001.
- Vista `security_invoker`: un AE vería conteos parciales del equipo.
- Copiar el estado de la sugerencia en la fila: queda desfasado al aceptar después de marcar.
- Borrar el log local al migrar: si algo falla, se pierde lo único que había.
