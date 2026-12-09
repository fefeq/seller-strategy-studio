# Estado actual (fork de Marcelo)

Última actualización: 2026-12-09.

## En qué estamos

Le llevamos a Fede todo el trabajo del fork para que nokko.ai corra nuestra versión. Todo va por PR, sin reescribir la
historia de su `main`.

| PR | Rama | Qué trae | Falta |
|---|---|---|---|
| [fefeq#174](https://github.com/fefeq/seller-strategy-studio/pull/174) | `release/nokko-v2` | Rediseño, prototipos V2, onboarding-v3 sin BYOK y el arreglo del build roto de `main` | Fede: aplicar `0110`→`0111`→`0112`, mergear y regenerar `types.ts` |
| [fefeq#175](https://github.com/fefeq/seller-strategy-studio/pull/175) | `fix/aviso-empresa-gemela` | Aviso de empresa gemela (bug «creo una empresa y no aparece») | Fede: mergear (no tiene migraciones) |

## Decisiones vigentes

- **Sin BYOK.** Fede asume el costo de los tokens y después se lo cobra al usuario (2026-12-09). La implementación del
  BYOK queda sólo en la rama `feat/onboarding-v3`.
- **Se lleva todo el fork**, incluidos los prototipos V2 con datos ficticios de «NubeOps». Elegido por Marcelo y avisado
  a Fede.
- Postin (de Fede) es el caso real para medir el onboarding: «Postin v4» en nokko.ai. El informe está en
  `specs/onboarding-v3/informe-postin.md`.

## Pendientes de Fede

- Datos ficticios de NubeOps en el Plan GTM: mostrarlos o esconderlos.
- Cuatro migraciones suyas con el número `0109` y sin entrada en el journal: hacen fallar `migrations-journal.test.ts`.
- El tope de gasto por empresa está en EUR y el costo de IA se registra en USD, así que la IA no tiene un tope efectivo.

## Cosas útiles

- Railway (`demo/railway`) sirve para recorrer pantallas. No corre IA ni procesos en segundo plano porque le falta
  `SUPABASE_SERVICE_ROLE_KEY`.
- La spec vigente es `specs/onboarding-v3/spec.md`: decisiones D1–D14, criterios CA1–CA15, hallazgos y entrega (§6b).
