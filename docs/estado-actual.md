# Estado actual — Nokko

Última actualización: 2026-12-10.

## En qué estamos

nokko.ai ya corre la versión nueva (bundle `index-K0ZpjfMX.js`; deploy de Lovable `2f4741d1`): onboarding-v3 con
«Lo básico», «Paso N de M» en la lectura «A fondo» y el aviso de empresa gemela («No crear: ir a…»). Falta probarlo a
mano en producción.

## Cómo se trabaja

- Una sola sesión de control (worktree `control-main`) trabaja directo en `fefeq/seller-strategy-studio`; el fork ya
  no se usa.
- Antes de cada rama se trae el `main` de Fede (Lovable también escribe ahí). Cada cambio va en su propia rama y en un
  PR contra `main`; se mergea sólo con el OK de Marcelo, con typecheck, test y build en verde. Nunca push directo a
  `main` ni force push.
- Marcelo es Administrador del proyecto de Lovable (workspace «Fefeq», proyecto `284b5305-…`): se puede publicar por
  MCP, siempre con el OK de Marcelo. Las migraciones en la base las aplica Fede.

## Merges recientes

| PR | Qué trajo |
|---|---|
| #174 | Rediseño, prototipos V2 y onboarding-v3 sin BYOK |
| #175 | Aviso de empresa gemela |
| `c57d7b01` (Fede) | Migraciones 0110–0112 aplicadas, 0108 re-ejecutable, 0113 (comentario), tipos `NonNullable<Json>` |
| #176 | `field-coverage` lee `NonNullable<Json>`; catálogo de `products.business_line_id` y `turn_id` |

## Decisiones vigentes

- **Sin BYOK.** Fede asume el costo de los tokens y se lo cobra al usuario (2026-12-09).
- Postin (de Fede) es el caso real para medir el onboarding: «Postin v4» en nokko.ai
  (`specs/onboarding-v3/informe-postin.md`).

## PRs abiertos (2026-12-10, esperando OK de Marcelo)

| PR | Qué | Orden |
|---|---|---|
| #178 | Migración 0114: `agent_turns` y `turn_id` en el repo (re-ejecutable, no cambia la base) | Antes del #181 |
| #179 | Las cuatro `0109` nunca aplicadas pasan a `drizzle/pending/`: deja en verde `migrations-journal` | Cualquiera |
| #180 | Prettier: lint con 0 errores | Cualquiera |
| #181 | Migración 0115: los miembros ya no leen `updated_by` de los avisos legales | Después del #178 |
| #182 | Plan GTM: NubeOps sólo en modo demo; las empresas reales ven un estado vacío | Cualquiera |
| #183 | Spec del tope mensual de IA en USD (`specs/tope-ia-usd/spec.md`) | Cualquiera |

Fede tiene que aplicar en la base las migraciones 0114 y 0115 después del merge.

## Pendientes

| Qué | Quién |
|---|---|
| Construir el tope de IA en USD según la spec del #183 | Nosotros, después del merge de la spec |
| Confirmar el proveedor de IA de producción (sólo OpenRouter informa el costo) | Fede |
| ¿Activar alguna de las migraciones en `drizzle/pending/`? | Fede |
| El enlace de invitación del proyecto de Lovable permite editar a cualquiera con el enlace | Fede |

## Cosas útiles

- Chequeos: `npx tsc --noEmit` · `bun run test` · `bun run build` · `bun run lint`.
- La spec vigente es `specs/onboarding-v3/spec.md` (D1–D14, CA1–CA15, entrega en §6b).
