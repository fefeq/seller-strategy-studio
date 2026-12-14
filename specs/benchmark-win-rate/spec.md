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

## Criterios de aceptación (borrador; Sergio, Maga y Varo los ajustan)
- **CA1** Donde hoy se carga el win rate inicial, se ofrece «Usar referencia del sector: 19 % (nuevo logo)» o «45 %
  (expansión)» con fuente, año y enlace visibles, editable, nunca precargado sin que la persona lo elija. Test.
- **CA2** Sin tipo de oportunidad claro o fuera de lo cubierto: «sin dato», sin cifra. Test.
- **CA3** Con deals cerrados propios, se usa el win rate propio (regla de D4). Test.
- **CA4** Las constantes tienen test que exige fuente, año y URL, y que no haya otra cifra sin fuente.
- **CA5** lint, tsc, test, build en verde; sin dependencias ni migración.

## Fuera de alcance
Benchmarks por industria o tamaño (sin dato verificable) · el informe Ebsta 2026 y el interactivo de Benchmarkit
(pendientes de revisar si alguien tiene acceso) · conversión de monedas.
