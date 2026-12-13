# Plan técnico — ui-amigable (dirección B)
Revisado: 2026-12-13 · Spec: `specs/ui-amigable/spec.md` · Respeta: D3–D7 · Cita: ADR-002 (cola única)

## Cómo encaja en lo que ya existe
Todo es capa de presentación sobre lo que hay. No se tocan: `__root.tsx`, `vite.config.ts`, `src/server.ts`,
`src/start.ts`, autogenerados (`routeTree.gen.ts` no cambia: no hay rutas nuevas), `drizzle/`, `src/lib/session*.ts`.
- **Capa 1 · Tokens:** `src/styles.css` (tokens claro/oscuro, `--shadow-soft`, `display`/`lede`/`metric-s`, sale la
  regla l. 441-445 y las `@import` de Space Grotesk 500/700), `ui/{button,card,input,textarea,badge,toggle-group,switch}.tsx`,
  `page.tsx` (`Kpi`, `Panel`, y **`Empty` con prop opcional `illustration`**, para que 3 y 4 no choquen),
  `src/components/illustrations/` (nuevo: 6 piezas, un componente con `format: "vacio" | "banda"`).
- **Capa 2 · Barra:** `src/lib/nav.ts` (`NavGroup.key` → `"day" | "sell" | "strategy" | "settings"`, `defaultOpen`,
  `NAV_ICONS` para cada entrada visible), `route.tsx` **sólo `Shell`/`TopBar`/`SetupPill`**: se recomienda extraer la
  barra a `src/components/shell/sidebar.tsx`. `src/lib/tour.ts` (lugar del paso `agent`). `ui/sidebar.tsx` existe pero
  no se usa hoy y **no se adopta**. Barra inferior móvil sin cambios.
- **Capa 3 · Inicio:** `home.tsx`, `home/ask-nokko.tsx` (nuevo), `home/home-cards.tsx` (nuevo), `src/lib/home-cards.ts`
  (nuevo, puro), `home/today-inbox.tsx`, `home/queue-summary.tsx`, `hooks/screen-queries.ts` (`homeQuery`: sólo columnas
  nuevas). `guide-card.tsx` y `onboarding/home-card.tsx` dejan de montarse en Inicio (se borran sólo si nadie más los usa).
- **Capa 4 · Listas:** `accounts.index.tsx` (+ `validateSearch` opcional `filtro`), `src/lib/account-filters.ts` (nuevo,
  puro; la regla «sin completar» sale de `parallel.tsx` l. 481 y la usan los dos), vacíos de `inbox.tsx`/`queue-view.tsx`,
  `leads.index.tsx`, `deals.tsx`.
- **Capa 5 · Puesta en marcha:** `onboarding.tsx` (marco y barra de 7), `onboarding/basics-step.tsx`,
  `onboarding/question-step.tsx` y `answer-summary.tsx` (nuevos), `src/lib/onboarding-basics.ts` (`firstUnanswered`).
  `steps.tsx` sólo el marco; `goTo`/`backToSourcesNeedsConfirm` (F-007) y `openStep` no se tocan.

## Datos
Sin tablas, columnas, migraciones ni grants. Vuelta atrás = revertir el PR de la capa. Locales: `nokko-view:accounts:
<userId>` (`cards|table` vía `safe-storage`, leída en `useEffect`; desconocido = tarjetas; < md se ignora) y
`nokko-nav-groups-v2` (clave nueva: lo guardado de «Estrategia» no pliega «Tu estrategia»).

## Permisos
Sin cambios ni objetos nuevos (sin `GRANT` que dar): todo se lee con el cliente del navegador bajo la RLS de siempre.

## Conteos de las tarjetas de Inicio — existen, sin server function ni migración
| Tarjeta | Fuente existente | Regla |
| --- | --- | --- |
| Decide lo urgente · Tus sugerencias · Aprobaciones | `useDecisionQueue` (ADR-002) | sub-conteos de `queue.items` (prioridad 1 / `kind`); con `queue.failed` no hay tarjeta que diga cero |
| Rescata deals en riesgo | `homeQuery.deals` + `homeScope` | `riskDeals` (líder: empresa; resto: propios) |
| Tus deals sin actividad | `homeQuery.deals` (+`updated_at`) + `useStaleSettings` | `staleDeals()` de `src/lib/stale.ts`; nunca 14 fijo |
| Completa N cuentas | `homeQuery.accounts` (+`industry,size,country,owner_id`) | regla compartida de `account-filters.ts`; va al filtro, no lanza el job |
| Termina tu estrategia | `useOnboarding` + `showRoadmapCard` | pasos faltantes de `STEP_IDS` |
| Próxima reunión o tarea | `homeQuery.meetings` (+`created_by,deal_id`) + tareas de `today-inbox` | reunión «tuya» = `created_by` = yo o deal propio |
| Respuestas nuevas | consulta de `today-inbox.tsx` (`inbox_replies`, 7 días) | sin buzón vinculado, sin tarjeta |
| Leads por calificar | `leadsQuery(orgId)` | sin calificación (`qualificationView`); sin dato, sin tarjeta |
| IA en pausa | `orchestratorStatus` (server fn existente) | apaga el campo, no las tarjetas |
Nada de `fetchAll` nuevo en Inicio. Pipeline no gana filtro: la tarjeta va a `/deals` (o `?deal=` si es uno).

## Contratos
- `AskNokko`: ↵ → `useAgent().open({ prompt, fresh: true })` (ya envía solo); ⇧↵ salto; vacío o en pausa = apagado.
- `homeCards({ role, queue, home, stale, onboarding, replies, leads }) → Card[]` (≤ 4, conteo > 0, orden por urgencia).
- `/accounts?filtro=mias|atencion|sin-completar` opcional y aditivo; «Necesitan atención» = `health === "red"`.
- `data-tour="home-today"` sigue en `today-inbox.tsx`; `data-tour="agent"` pasa a «Pregúntale a Nokko» (barra y riel).

## Tests que se escriben primero (rojo → verde)
1. Contraste AA de los tokens nuevos en `color-palette.test.ts` (se actualiza CA-1, no se borra); SVG sin hex,
   `aria-hidden` y `focusable="false"`; `styles.css` sin la regla `.rounded-lg.border.bg-card`.
2. `nav.test.ts` reescrito: 26 entradas, 4 grupos, `leadersOnly`/`advancedOnly`, abierto/cerrado por defecto, un
   icono por destino; `tour.test.ts`: el ancla `agent` existe en la barra; `aria-current` en el ítem activo.
3. `home-cards.test.ts` por rol (Owner, Sales Leader, AE, SDR), empresa nueva, 0 tarjetas, cola fallida; `AskNokko`.
4. `account-filters.test.ts`, AE/SDR abren en «Mías», Tabla recordada tras remontar; `-accounts-states` sigue verde.
5. `firstUnanswered`, avance de madurez, Atrás, Cambiar, foco al `h1`, «reducir movimiento»; F-007 sin tocar sus tests.

## Riesgos
- **`route.tsx` es `/_authenticated` (PREGUNTÁ PRIMERO):** `beforeLoad`, `errorComponent`, `pendingComponent`, `ssr`
  quedan idénticos; el PR muestra que el diff no toca l. 62-80.
- **Preview de Lovable:** ningún archivo NUNCA; `@import` siguen arriba de `styles.css`; sin dependencias nuevas.
- **Regla global (129 usos en 74 archivos):** capa 1 suma capturas de Pipeline, Estrategia y Métricas.
- **Recorrido guiado:** sin ancla `agent` en el riel el paso se salta (`afterMissing`); se cubre con test.
- **Suite (~8000):** `nav`, `color-palette`, `-route-header`, `icon-rule` se actualizan al contrato nuevo, nunca se aflojan.

## Orden de ejecución y modelo
1. Capa 1a tokens + `Empty` (Sonnet: valores cerrados en DESIGN) **∥** 1b piezas SVG (Opus: gusto). Un PR.
2. Capa 2 barra (Opus: shell, riel, tour, a11y). Antes: Varo lista el icono de cada entrada.
3. Capa 3 Inicio (Opus: reglas de conteo + composición). `src/lib/home-cards.ts` puede adelantarse en paralelo a 2.
4. Capa 4 listas (Sonnet: P19 cerrado) **∥** capa 5 Puesta en marcha (Opus: preguntas, foco, motion); archivos
   disjuntos con `Empty` ya en capa 1. Cada capa: rama, PR, capturas, revisión visual y merge con el sí de Marcelo.

## Lo que descarté
- `ui/sidebar.tsx` de shadcn (reescribe el shell sin ganancia) · vista SQL/RPC para conteos (migración, rompe ADR-002.4).
- Vista Tabla en `profiles` (migración; D7 la quiere local) · filtro nuevo en Pipeline (fuera de alcance; llega igual).
