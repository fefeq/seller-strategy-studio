# Plan técnico — sugerencia-resultado (F-024)
Revisado: 2026-12-14 (corregido con O1–O7 de Oli) · Spec: `specs/sugerencia-resultado/spec.md` · Respeta: D1–D7 · Cita: ADR-001, ADR-002

## Cómo encaja en lo que ya existe
- Se toca: `src/lib/daily-queue.ts` (`OUTCOMES`/`toggleOutcome`/`parseOutcomes` quedan puras; `readOutcomes` pasa a ser sólo fuente de la
  migración local), `OutcomeCapture` (`src/components/suggestions.tsx:262`, montado también en `src/components/queue/queue-book.tsx:138`),
  `src/routes/_authenticated/metrics.tsx`, migración nueva + test PGlite.
- NO se toca: `suggestions` ni sus grants/políticas (ADR-001, 0013, 0118), `decisionQueue` (ADR-002), `DraftBox` (sólo viaja «editado»).
- «Aceptada» = `suggestions.status IN ('approved','resolved')` (decisión 2). Un solo criterio en INSERT, UPDATE y conteo.

## Datos — `0130_suggestion_outcomes.sql` (journal idx 128, tras `0129_…_comment`; re-verificar), re-ejecutable (`IF NOT EXISTS`, `DROP … IF EXISTS`)
- `id uuid pk` · `org_id uuid not null → organizations on delete cascade` · `suggestion_id uuid not null → suggestions on delete cascade`
- `outcome text null CHECK (outcome IN ('replied','objection','meeting','no_reply'))` — NULL = deshecho, la fila queda
- `draft_edited bool not null default false` · `recorded_by uuid not null` · `recorded_at timestamptz not null default now()`
  · `updated_by uuid` · `updated_at timestamptz not null default now()` · `UNIQUE (suggestion_id)` · índice `(org_id, recorded_at desc)`
- Trigger `suggestion_outcomes_guard` BEFORE INSERT OR UPDATE, función `SECURITY INVOKER`, `SET search_path = ''` (patrón 0124):
  - INSERT: lee `org_id, created_at` de `public.suggestions` por `NEW.suggestion_id` (con la RLS de quien escribe); si no la encuentra,
    `RAISE … USING ERRCODE = '42501'`. Fuerza `NEW.org_id := s.org_id` (O1). Si `auth.uid()` no es NULL: `NEW.recorded_by := auth.uid()`
    y `NEW.recorded_at := greatest(s.created_at, least(coalesce(NEW.recorded_at, now()), now()))` (O6).
  - UPDATE: `updated_at := now()`, `updated_by := auth.uid()`; si `outcome` cambia a no NULL, `recorded_by := auth.uid()` y
    `recorded_at := now()` («gana el último que marca», D6).
  - `REVOKE ALL ON FUNCTION … FROM PUBLIC, anon, authenticated` (O6; el trigger dispara igual, precedente 0124). Sin backfill;
  vuelta atrás en el encabezado (como 0124); `0131_suggestion_outcomes_comment.sql` con el `COMMENT ON TABLE`.

## Permisos (regla-permisos-supabase: todo en el mismo archivo)
- `ENABLE ROW LEVEL SECURITY`; `REVOKE ALL … FROM PUBLIC, anon, authenticated` (con MAINTAIN). `anon`: nada. `service_role`:
  `SELECT, INSERT, UPDATE, DELETE`. `authenticated`: `SELECT`; `INSERT (suggestion_id, outcome, draft_edited,
  recorded_at)`; `UPDATE (outcome, draft_edited)`. Sin DELETE (deshacer = `outcome := NULL`, D2). `org_id` no se escribe: lo pone el trigger.
- `V(x)` = `EXISTS (SELECT 1 FROM public.suggestions s WHERE s.id = x.suggestion_id AND s.org_id = x.org_id)`, con columnas calificadas
  por tabla (O1: nunca `s.org_id = org_id` suelto). Corre con la RLS de `suggestions` (0013): suyas, sin asignar o, líder, todas.
- Políticas `TO authenticated`, todas con `org_id = public.current_org() AND public.is_org_member(org_id)` (O5, como 0013):
  - read: `AND (recorded_by = auth.uid() OR has_org_role(org_id,'owner') OR has_org_role(org_id,'sales_leader') OR V)` (decisión 3).
  - insert (WITH CHECK, se evalúa después del trigger): `AND V AND s.status IN ('approved','resolved')` (O2, D5).
  - update USING: `AND V` · WITH CHECK: `AND V AND (outcome IS NULL OR s.status IN ('approved','resolved'))` → quien ve la
    sugerencia la corrige (sin asignar: cualquiera del equipo; asignada: el dueño y el líder); deshacer vale aunque se haya des-aceptado.
- `record_suggestion_outcome(p_suggestion uuid, p_outcome text, p_edited boolean) RETURNS suggestion_outcomes` — `SECURITY INVOKER`,
  `SET search_path = ''` (O3). Si `p_outcome` no es NULL: `INSERT (suggestion_id, outcome, draft_edited) … ON CONFLICT (suggestion_id)
  DO NOTHING`; luego `UPDATE SET outcome, draft_edited WHERE suggestion_id = p_suggestion`; 0 filas → 42501. Toda la RLS y los grants
  por columna aplican. `REVOKE ALL … FROM PUBLIC, anon`; `GRANT EXECUTE … TO authenticated, service_role`.
- `suggestion_outcome_counts(p_org uuid, p_from timestamptz, p_to timestamptz)` → `(outcome text, accepted boolean, n int)`.
  `SECURITY DEFINER`, `SET search_path = ''`, exige `is_org_member(p_org)` (si no, 42501); JOIN con `o.org_id = p_org AND s.org_id = p_org`
  (O1), `accepted = s.status IN ('approved','resolved')` (O2), ignora `outcome IS NULL`; sólo agregados. `REVOKE ALL … FROM PUBLIC, anon`;
  `GRANT EXECUTE … TO authenticated, service_role`. Motivo: Métricas del equipo sin exponer sugerencias ajenas (decisión 3).

## Contratos
- `OutcomeCapture`: `supabase.rpc("record_suggestion_outcome", …)` con la sesión (nada de upsert: choca con los grants por columna, O3).
  Chip deshabilitado si la sugerencia no está aceptada. Error → `toast(errorText(e))` y el chip vuelve a su estado anterior.
- Métricas: `rpc("suggestion_outcome_counts")` del período; aceptadas por tipo y aparte las des-aceptadas. Sin dato → «sin dato» (D4).
  Sin cambios para otros proyectos, MCP ni Telegram.

## Migración de lo local (D3, CA2, O4, O7)
En las dos superficies que montan `OutcomeCapture`, una vez por sesión y org+usuario. Marca `nokko-outcomes-migrated:<org>:<user>` =
fecha ISO de la última corrida (no booleano). 1. `parseOutcomes`; toma sólo entradas con `at` > marca (o todas si no hay marca: así
entran las de pestañas viejas). 2. `select id from suggestions where id in (…) and status in ('approved','resolved')`. 3. Por cada
una, un `insert` de UNA fila (`suggestion_id, outcome, draft_edited, recorded_at = at`) con `ignoreDuplicates`; un error no frena las
demás. 4. Marca = inicio de la corrida si no hubo errores. 5. Toast discreto: «N migrados · M fuera (no aceptadas, no visibles o ya
registradas)». El log local NO se borra. Re-correr no duplica (UNIQUE).

## Tests PGlite (`src/lib/suggestion-outcomes.pg.test.ts`, `pg-harness` + migraciones de `suggestions`)
- O1: miembro de A y B (en A) pasa `org_id` de B → queda A; sugerencia de B → 42501; el conteo de A no suma nada de B.
- O2: insertar sobre `pending`/`snoozed`/`dismissed` falla; `approved` y `resolved` pasan; des-aceptar conserva la fila, el conteo la
  pasa a `accepted = false` y el deshacer (`outcome NULL`) sigue andando; marcar no NULL sobre des-aceptada falla.
- O3/D6: `record_suggestion_outcome` dos veces sobre la misma (AE1 y AE2, sin asignar) → una fila, gana AE2; AE no corrige una asignada
  a otro; Owner y Sales Leader sí; UPDATE de `suggestion_id`/`org_id`/`recorded_by` falla (grant); DELETE de authenticated falla.
- O5: AE lee lo suyo y lo de sugerencias que ve; no lee el resultado de una asignada a otro; Owner/Sales Leader leen todo; B no lee A.
- O6: `recorded_by` ajeno → `auth.uid()`; `recorded_at` futuro → `now()`, previo → `created_at`; sin `EXECUTE` de la del trigger.
- CA4: B no inserta, no actualiza, `suggestion_outcome_counts(A)` como B → 42501; `anon` sin privilegios. Migración aplicada dos
  veces sin error. Unitario (puro) de la selección local: filtra por marca y por aceptadas, cuenta lo de afuera.

## Orden de ejecución
1. Oli re-verifica Permisos; OK de Marcelo al plan corregido (D7). 2. Migración + tests en el PR. 3. Lovable la aplica con foto de
permisos antes/después: tabla, `record_suggestion_outcome`, `suggestion_outcome_counts`, función del trigger (O7). 4. Recién ahí, código.

## Riesgos y vuelta atrás
- Código: revertir el PR (el log local sigue intacto). Base: dejar la tabla sin uso, o migración nueva con `DROP FUNCTION` ×3 y
  `DROP TABLE` (borra lo marcado: OK de Marcelo). Navegador compartido: cada usuario migra con su marca; lo registrado no se pisa.

## Lo que descarté
- `upsert` de supabase-js: choca con los grants por columna (O3). Server function con service role: la RLS alcanza.
- Columnas en `suggestions`: amplía grants (ADR-001). Vista `security_invoker`: conteos parciales. Trigger DEFINER: ve lo invisible.

## Ajustes tras la 2.ª revisión de Oli (O8–O11) — 2026-12-14, aprobado por Marcelo
- **O8:** el chequeo de «aceptada» va DENTRO del EXISTS: `V_acc = EXISTS(SELECT 1 FROM suggestions s WHERE s.id = suggestion_outcomes.suggestion_id AND s.org_id = suggestion_outcomes.org_id AND s.status IN ('approved','resolved'))`, usado en INSERT y en el WITH CHECK de UPDATE.
- **O9:** en UPDATE, si `auth.uid()` no es NULL y `NEW.outcome` no es NULL → `recorded_by := auth.uid()`, `recorded_at := now()` aunque el outcome no cambie (el último que marca figura como autor). Sin sesión (service_role/SQL editor) se conservan los OLD. Test: «mismo outcome, otra persona».
- **O10:** aceptado y documentado: el log local es por empresa; en un navegador compartido, quien entra primero sube las marcas locales a su nombre.
- **O11:** migración local con `upsert(..., { onConflict: 'suggestion_id', ignoreDuplicates: true })` (ON CONFLICT DO NOTHING, alcanza con el grant de INSERT); única excepción a «sin upsert» (S10). Test PGlite de `INSERT ... ON CONFLICT (suggestion_id) DO NOTHING` como authenticated.
