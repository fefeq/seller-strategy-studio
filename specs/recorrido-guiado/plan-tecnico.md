# Plan técnico — recorrido-guiado
Revisado: 2026-12-11 · Spec: specs/recorrido-guiado/spec.md · Respeta: D1–D6 · ADR: no aplica (copia el patrón de 0106)

## Cómo encaja en lo que ya existe
- Nuevo: `src/lib/tour.ts` (pasos y reglas puras, con test), `src/hooks/use-tour-state.ts`, `src/components/tour/` (cartel y host).
- Se tocan: `src/routes/_authenticated/route.tsx` (montar el host en `Shell` junto a `DemoTour`; ítem «Ver recorrido» en `UserMenu`) y las pantallas con un `data-tour="<id>"` en cada acción ancla (Inicio, Sugerencias, Estrategia, barra lateral e inferior).
- NO se tocan: `__root.tsx`, `routeTree.gen.ts`, `src/integrations/supabase/*` (types.ts se pide regenerar), `demo-tour.tsx` (sigue sólo para demo; en modo demo el recorrido de producto no se monta).

## Datos
- Tabla nueva `public.user_tour_state`, una fila por persona (D1 «por cuenta», no por empresa), copiando 0106:
  `user_id uuid PK → profiles(id) ON DELETE CASCADE` · `dismissed_at timestamptz null` (apagado) ·
  `seen_at timestamptz null` (ya arrancó solo una vez) · `last_step text null` (id del paso, no índice: los pasos cambian por rol) · `updated_at`.
- No se reusa `user_agent_prefs`: es del agente y lo leen el agente y Telegram; mezclarlo acopla dos features.
- Migración `0123_user_tour_state.sql` (después de la 0122 del PR #211), al final del journal, `CREATE TABLE IF NOT EXISTS` y políticas con `DROP POLICY IF EXISTS` (re-ejecutable). Datos existentes: ninguno; sin fila = nunca visto.
- Vuelta atrás: el código tolera tabla ausente (error de lectura = no arrancar solo, nunca romper la pantalla); revertir = revert del PR + `DROP TABLE public.user_tour_state` por Lovable. Sólo pierde preferencias de recorrido.

## Permisos
- RLS activada; políticas SELECT/INSERT/UPDATE `TO authenticated` con `user_id = auth.uid()` (USING y WITH CHECK). Sin DELETE.
- `REVOKE ALL ON public.user_tour_state FROM PUBLIC, anon, authenticated` · `GRANT SELECT, INSERT, UPDATE … TO authenticated` · `GRANT SELECT, INSERT, UPDATE, DELETE … TO service_role` · `anon`: nada. Sin funciones nuevas.
- Test PGlite `src/lib/tour-state-migration.pg.test.ts`: otro usuario no lee ni escribe la fila; anon sin acceso; doble aplicación sin error.

## Contratos
- Sin server functions: lectura y upsert directos con el cliente del navegador y RLS (AGENTS.md). `onConflict: "user_id"`; hasta regenerar types.ts, cast angosto con motivo (precedente `use-onboarding.ts`).
- Falla al guardar: `errorText()` sólo en «No mostrar más»; «Siguiente/Saltar» guardan `last_step` en silencio (si falla, retoma desde antes).

## Reglas del recorrido (`src/lib/tour.ts`, puras y testeadas)
- Arranque solo: hay empresa, no es demo, `onboardingDone` de la persona en la empresa actual, ruta fuera de `/onboarding*`, `dismissed_at` y `seen_at` nulos. Marca `seen_at` al arrancar. Arranca en `/home` (CA1).
- Retomar: si `seen_at` sin `dismissed_at` y hay `last_step`, se ofrece seguir desde ahí (lo define Maga); «Ver recorrido» del menú reinicia desde el paso 1 aunque esté apagado y no borra `dismissed_at`.
- Cada paso: `{ id, path, anchor, roles? }`. Filtro por rol con las funciones que ya existen (`canApplyChange`, `canDecideApprovals`, `canUseAdvisor`), nunca con listas de roles nuevas (D5).
- Ancla: navega a `path`, espera `[data-tour=…]` visible (`getClientRects().length > 0`, cubre `md:hidden` a 375 px) hasta 2 s con MutationObserver; si no aparece, salta al siguiente (CA2). Si no queda ninguno, cierra sin marcar apagado.
- Cartel: `Popover` + `PopoverAnchor` de `src/components/ui/popover.tsx` (D3); Esc cierra (= Saltar), ←/→ navegan, foco en el cartel, `aria-live` con «Paso X de Y». No se abre con el cajón móvil, la paleta ⌘K o el agente abiertos.

## Orden de ejecución
1. Migración + test PGlite (Oli la revisa). 2. `tour.ts` + tests. 3. Hook y cartel. 4. `data-tour` en pantallas (después de Maga). 5. Lovable aplica la migración con foto antes/después y regenera types.ts; recién ahí se publica.

## Lo que descarté
- localStorage: no cumple D1. · Columnas en `user_agent_prefs` o `profiles`: acopla o abre un objeto sensible. · Librería de tours (react-joyride, driver.js): D3, dependencia nueva. · Server function: nada que proteger que la RLS no cubra.
