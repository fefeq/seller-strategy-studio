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

## Pendientes

| Qué | Quién |
|---|---|
| Las cuatro migraciones `0109` sin journal (falla `migrations-journal.test.ts`): registrarlas o renumerarlas | Marcelo decide |
| `agent_turns` y `turn_id` están en la base sin migración en el repo: falta el SQL | Fede |
| Cualquier usuario con sesión puede leer la tabla de avisos legales de la plataforma | Decidir con Fede |
| El tope de gasto está en EUR y la IA se registra en USD: la IA no tiene tope | Decidir con Fede |
| Datos ficticios de NubeOps en el Plan GTM: mostrarlos o esconderlos | Decidir con Fede |
| El enlace de invitación del proyecto de Lovable permite editar a cualquiera con el enlace | Fede |
| Lint: errores de prettier previos (no frena el build) | Nosotros, cuando haya un hueco |

## Cosas útiles

- Chequeos: `npx tsc --noEmit` · `bun run test` · `bun run build` (`bun run lint` hoy da errores previos de formato).
- La spec vigente es `specs/onboarding-v3/spec.md` (D1–D14, CA1–CA15, entrega en §6b).
