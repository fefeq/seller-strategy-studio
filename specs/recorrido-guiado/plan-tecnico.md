# Plan técnico — recorrido-guiado
Revisado: 2026-12-11 (v2) · Spec: specs/recorrido-guiado/spec.md · Respeta: D1–D13, diseno.md (Maga + Varo) · ADR: no aplica (copia el patrón de 0106)

## Cómo encaja en lo que ya existe
- Nuevos: `src/lib/tour.ts` (pasos y reglas puras) + `src/lib/tour.test.ts` · `src/hooks/use-tour-state.ts` · `src/components/tour/tour-host.tsx` (velo, aro, navegación) y `tour-card.tsx` (cartel) · `drizzle/migrations/0124_user_tour_state.sql` + entrada al final del journal · `src/lib/tour-state-migration.pg.test.ts`.
- Se tocan: `src/routes/_authenticated/route.tsx` (host en `Shell` junto a `DemoTour`; ítem del `UserMenu`; `data-tour="agent"` en `TopBar` y `BottomBar`) · `src/components/ui/popover.tsx` (sólo exportar `PopoverArrow`, Varo) · `src/styles.css` (token `--scrim` claro/oscuro, Varo) · `data-tour` en `src/components/home/today-inbox.tsx`, `src/routes/_authenticated/strategy.tsx` (TabsList y pestaña review), `src/components/queue/queue-book.tsx`, `queue-deck.tsx`, `queue-view.tsx`.
- NO se tocan: `__root.tsx`, `routeTree.gen.ts`, `src/integrations/supabase/*` (types.ts se pide regenerar), `demo-tour.tsx`, `use-onboarding.ts`, `lib/onboarding.ts` (se importa `onboardingDone`, no se redefine).

## Datos
- Tabla `public.user_tour_state`, una fila por persona (D1/D7): `user_id uuid PK → profiles(id) ON DELETE CASCADE` · `seen_at timestamptz null` (ya arrancó solo una vez) · `dismissed_at timestamptz null` (No mostrar más) · `last_step text null` (id del paso, no índice) · `updated_at`.
- Migración **0124** (la 0123 la ocupa `strategy_changes_permissions_comment`); si al construir hay otra, la siguiente libre, siempre al final del journal sin tocar entradas previas. `CREATE TABLE IF NOT EXISTS`, `DROP POLICY IF EXISTS`: re-ejecutable. Sin fila = nunca visto; no hay backfill.
- Consecuencia: quien ya usa Nokko no tiene fila, así que lo ve una vez en su próxima entrada si cumple la regla de arranque.
- Vuelta atrás: revert del PR + `DROP TABLE public.user_tour_state` por Lovable. Sólo se pierden preferencias del recorrido.

## Permisos
- RLS activada; SELECT/INSERT/UPDATE `TO authenticated` con `user_id = auth.uid()` (USING y WITH CHECK). Sin DELETE.
- `REVOKE ALL … FROM PUBLIC, anon, authenticated` · `GRANT SELECT, INSERT, UPDATE … TO authenticated` · `GRANT SELECT, INSERT, UPDATE, DELETE … TO service_role` · `anon`: nada. Sin funciones, vistas ni secuencias.
- Test PGlite: otro usuario no lee ni escribe la fila; anon sin acceso; doble aplicación sin error.

## Contratos
- Sin server functions: lectura y upsert con el cliente del navegador y RLS (`onConflict: "user_id"`); cast angosto hasta regenerar types.ts (precedente `use-onboarding.ts`).
- `use-tour-state` expone `{ state, status }` y distingue «sin fila» de «error»: error o tabla ausente = no arranca solo y el menú oculta el ítem (falla cerrado, spec §6c).
- Guardados: «No mostrar más» con `errorText()` y el cartel sigue abierto si falla (E13); el resto en silencio.

## Reglas del recorrido (`src/lib/tour.ts`, puras y testeadas)
**Arranque solo — `shouldAutoStart(input)`.** Siempre: hay empresa, no es demo, ruta fuera de `/onboarding*`, estado del recorrido leído sin error, `seen_at` y `dismissed_at` nulos («primera entrada» = la persona no tiene fila o nunca arrancó; es por cuenta, no por empresa). Además, según la Puesta en marcha de la persona en la empresa actual (`onboarding_sessions` de `org_id + user_id`, leída sin error):
- **D14 manda (Marcelo, 2026-12-11):** la regla de abajo vale sólo para el Owner que creó la empresa
  (`organizations.created_by = auth.uid()`); un Owner invitado sigue la regla de «otro rol». Error al leer = no arranca.
- Owner (`roles` incluye `owner`): sólo con `onboardingDone(session)`. Es quien crea la empresa; si la abandonó antes de guardar, no tiene sesión y el recorrido NO arranca encima de su Puesta en marcha pendiente (S5, D4).
- Cualquier otro rol (Sales Leader, AE, SDR, Deal Desk…): arranca si no tiene sesión (invitado que nunca la hizo, D8) o si la terminó; si la empezó y no la terminó, espera a que la termine (S5).
- La lectura de la sesión no reusa `useOnboarding` tal cual: ese hook devuelve `null` también cuando falla, y un error no puede leerse como «invitado sin Puesta en marcha». La lectura propia (en `use-tour-state`) trata el error como «no arrancar».
- Al arrancar marca `seen_at` (antes del primer cartel): nunca vuelve a abrirse solo, ni en otro dispositivo ni en otra empresa. Arranca en `/home`.

**Pasos.** `{ id, path, anchor, roles? }` según la tabla de Maga (5 pasos; 4a/4b cuentan como uno). Filtro con `canUseAdvisor` y las funciones de rol existentes (D5), nunca listas nuevas. Y = pasos tras el filtro de rol; baja si un ancla no aparece en 2 s (U5, CA2).

**Salidas (D9–D13).**
- Siguiente/Atrás: guardan `last_step` del paso que se muestra.
- Saltar / Esc / navegar por su cuenta: guardan `last_step`, cierran, aviso de Saltar. Nada lo reabre solo (`seen_at` ya está).
- Terminar: `last_step = null`, `seen_at` queda; no toca `dismissed_at`. Aviso final de D13. Queda en `/inbox`.
- No mostrar más: `dismissed_at = now()`, `last_step = null`; aviso de Varo.
- Clic fuera: nada (D11). Popover con `modal` y `onInteractOutside` / `onPointerDownOutside` cancelados; capa del velo que come los clics.

**Menú de la cuenta (E14).** Con `last_step` válido para el rol actual: «Seguir recorrido · X de Y», abre en ese paso. Si no (terminó, apagó, nunca arrancó o el paso ya no aplica al rol): «Ver recorrido», paso 1. Abrir desde el menú no borra `dismissed_at` (S7). Oculto en demo y sin empresa.

**Cartel y ancla.** `Popover` + `PopoverAnchor` + `PopoverArrow` (D3). Ancla visible = `getClientRects().length > 0`, espera hasta 2 s con MutationObserver, `scrollIntoView` centrado antes de abrir. No se abre con el cajón móvil, ⌘K o el agente abiertos. Teclado, foco y `aria-live` según «Accesibilidad» de Varo.

## Orden de ejecución
1. Migración 0124 + journal + test PGlite (revisa Oli). 2. `tour.ts` + tests (arranque por rol y sesión, salidas, contador). 3. Token `--scrim` y `PopoverArrow`. 4. Hook, host y cartel. 5. `data-tour` en pantallas y menú. 6. Chequeos del repo. 7. Lovable aplica la 0124 (foto antes/después) y regenera types.ts; recién ahí se publica.

## Lo que descarté
- «Primera entrada» por fecha de alta en `org_members`: no existe una señal fiable y sumaría lectura de otra tabla. · `profiles.created_at`: marca la cuenta, no la entrada. · Exigir `onboardingDone` a todos: deja a los invitados sin recorrido (rompe D8). · No exigirlo a nadie: el Owner que abandonó la Puesta en marcha lo vería encima (rompe S5). · localStorage, `user_agent_prefs`, librerías de tours, server function: igual que v1.
