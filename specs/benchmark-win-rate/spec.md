# Win rate inicial con benchmark citado (F-012)

Revisado: 2026-12-14 · Carril: MEDIANO · Sin migración (por confirmar con Sergio) · Origen: UAT de Fede (`specs/uat-fede-1`, F-012, D2)

## Problema
Una empresa nueva no tiene deals cerrados, así que el win rate de partida de la estrategia empieza vacío. Fede pidió un valor
inicial por benchmark. La regla del repo es «sin fuente verificable, sin dato»: nunca estimar.

## Decisiones
- **D1** (Marcelo, 2026-12-11, D2 de `uat-fede-1`): sólo de un estudio publicado, citado al lado; sin fuente, «sin dato»;
  luego se ajusta con los deals de cada empresa.
- **D2** (Marcelo, 2026-12-14): se muestra sólo lo verificable: **19 %** de cierre en nuevo logo y **45 %** en expansión
  (venta a clientes existentes), tech/SaaS global, de *GTM Benchmarks Report 2025*, Ebsta + Pavilion (datos 2024,
  muestra de 655 mil oportunidades y USD 48 mil M). Todo lo demás (industria, tamaño de cliente, modelo de venta,
  mercados hispanos): «sin dato». No se usan las cifras de industria de 2021.
- **D3** (orquestador): las cifras viven como constantes citadas en código, con fuente, año, URL y la definición
  («oportunidades ganadas sobre abiertas, sin denominador definido por la fuente»); no se mezclan con otras definiciones
  (p. ej. 47 % de propuestas enviadas, RAIN Group).
- **D4** (orquestador): el dato propio de la empresa manda: cuando existan deals cerrados propios, el benchmark deja de
  mostrarse como valor de partida y queda sólo como referencia; el umbral lo define Sergio con lo que ya existe en el
  código, nunca un número nuevo inventado.

## Criterios de aceptación (ajustados por Sergio 2026-12-14; Maga y Varo ajustan textos y forma)
- **CA1** En los dos lugares donde hoy se carga `segments.win_rate_target` (onboarding, `missing-field.tsx` con
  `needs: "win_rate"`; estrategia, editor de segmento en `components/strategy/motions.tsx`) se ofrecen dos opciones
  explícitas, «19 % · nuevo logo» y «45 % · expansión», con fuente, año y enlace visibles. Elegir una sólo completa
  el campo; queda editable y se guarda con el botón de siempre. Test por cada lugar.
- **CA2** Nada viene elegido ni se infiere el tipo: si la persona no elige ni escribe, el campo sigue vacío y se lee
  «sin dato» como hoy. Ninguna otra cifra aparece (industria, tamaño, modelo de venta, mercado). Test.
- **CA3** Si el segmento ya tiene win rate real (`segmentActuals` de `pipeline-real.ts`: `closedSample ≥ 1` en
  `WIN_RATE_WINDOWS.ultimos365`), no se ofrecen las opciones como valor de partida: se muestra el real con su ventana
  y el benchmark sólo como referencia en texto, sin botón. Test con 0 y con 1 deal cerrado en la ventana.
- **CA4** Guardar un valor elegido de la referencia deja en `segments.field_sources.win_rate_target` una marca de
  tipo «fuente» con la cita; si la persona cambia la cifra, la marca pasa a «persona» (`provenance.ts`). Test.
- **CA5** Las constantes viven en un único módulo puro de `src/lib/` con cifra, definición, fuente, año y URL;
  un test exige esos campos y que sean sólo las dos de D2.
- **CA6** lint, tsc, test, build en verde; sin dependencias, sin migración, sin cambios de RLS ni grants.

## Validación
Sergio: LISTA CON CONDICIONES · 2026-12-14
- **S1** (CONDICIÓN) Sin migración: no existe columna de tipo de oportunidad en `deals` ni en `segments`
  (`acquisition_motion` es plg/slg/marketing/partner, no expansión). El tipo lo elige la persona; no se deduce de
  `acquisition_motion`, `motion` ni de cuentas con deals ganados. Si hiciera falta una columna, vuelve a PREGUNTÁ PRIMERO.
- **S2** (CONDICIÓN) Umbral de D4 = el ya existente: hay win rate real cuando `actuals().closedSample ≥ 1` en los
  últimos 365 días, el mismo que usan `/metrics`, `pipeline-board-panel` y el MCP. No se agrega otro número.
- **S3** (CONDICIÓN) Constantes en `src/lib/win-rate-benchmark.ts` (puro, sin I/O), leídas por las dos pantallas;
  ninguna cifra literal en componentes. El rótulo de la fuente se suma a `SOURCE_LABEL` de `provenance.ts`.
- **S4** (CONDICIÓN) Permisos sin cambio: ve y usa la referencia quien hoy puede editar el win rate del segmento,
  con la misma escritura y la RLS actual (`is_org_member`). Sin objetos nuevos, sin GRANT. Datos públicos del estudio.
- **S5** (NOTA) El win rate real propio mezcla nuevo logo y expansión (no hay cómo separarlos); el texto no debe
  sugerir que se compara contra una de las dos cifras.
- Vuelta atrás: revertir el PR; los valores ya guardados son de la persona y quedan, con su marca de origen.

Maga: flujo propuesto · 4 pasos (antes 4) · 2026-12-14
Varo: diseno.md · 7 estados · 2026-12-14
Elisa: escenarios.md · 10 escenarios (ALTA 9) · 2026-12-14

## Construcción — 2026-12-14
**Quién puede editar hoy el win rate (S4, sin cambio; para la prueba manual, T7):**
- **Editor de segmentos** (`/strategy`): la celda no tiene candado por rol y la política RLS `org update` de `segments`
  (migración 0002) deja escribir a **cualquier miembro de la empresa** (`is_org_member`). «Ver referencia» lo ve cualquier
  miembro. Otra empresa: rechazado por RLS. Borrar el segmento sigue siendo del Owner.
- **Onboarding** (`missing-field.tsx`): los botones los ve quien llega a la revisión, pero aprobar guarda con la
  herramienta `upsert_segment`, que sólo admite **Owner y Sales Leader** (otro rol: «Tu rol no permite esta acción»).

**Marca de origen:** `source: ebsta_pavilion_2025`, `kind: fuente`, confirmada por quien eligió, con la cita en `quote`.
En el editor va en la misma escritura que la cifra. En el onboarding se escribe justo después de guardar el punto
(el agente no debe poder declarar un origen): si esa segunda escritura falla, la cifra queda, se avisa, y el origen
queda como «persona» (segmento que ya existía) o sin marca (segmento nuevo).

**URL citada:** https://benchmarks.ebsta.com/2025-gtm-benchmarks. 19 % y 45 % verificadas en la p. 6 del informe
(Ebsta y Pavilion); la cita lleva «p. 6». (Páginas de marketing de Ebsta dicen 18 %: manda el informe.)

**Revisión del PR #263:** un win rate escrito a mano en el onboarding (también tras elegir y cambiar) queda «Escrito por
ti»; «Ver referencia» sólo completa una celda que siga vacía en la base.

## Fuera de alcance
Benchmarks por industria o tamaño (sin dato verificable) · el informe Ebsta 2026 y el interactivo de Benchmarkit
(pendientes de revisar si alguien tiene acceso) · conversión de monedas.

## Datos y seguridad
Se escribe sólo `segments.win_rate_target` y `segments.field_sources` (campos que ya existen) con las políticas de siempre;
sin tablas, columnas, grants ni migración. Las cifras viven como constantes de código con su fuente.

## Riesgos y vuelta atrás
Riesgo: que una persona lea el benchmark como promesa. Mitigación: se ofrece sin precargar, con fuente, año y definición a
la vista, y pasa a «sólo referencia» cuando hay win rate propio. Vuelta atrás: revertir el PR; los valores ya elegidos
quedan como cualquier win rate cargado a mano, con su origen registrado.

## Decisiones de Marcelo — 2026-12-14 (flujo)
- D5: al elegir la referencia el origen dice «Referencia · Ebsta + Pavilion 2025 · elegida por ti» (se toca sourceText y SOURCE_LABEL en provenance.ts).
- D6: en el editor, «Ver referencia» sólo en celdas vacías.
