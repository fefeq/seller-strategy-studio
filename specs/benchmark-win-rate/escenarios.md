# Escenarios — Win rate inicial con benchmark citado (F-012)
Revisado: 2026-12-14 · Carril: MEDIANO · Total: 10 (ALTA 9 · MEDIA 1 · BAJA 0)

Los pasos P1.. son los de Maga (onboarding «Onb.» y editor «Ed.»). Ficha de cierre: no vino en LEER ADEMÁS; sus checks no se asumen cubiertos.

## Matriz de cobertura
| Origen | Escenarios |
|---|---|
| CA1 | T1, T2 |
| CA2 | T3 |
| CA3 | T4 |
| CA4 | T1, T2, T5, T6 |
| CA5 | T9 |
| CA6 | T9, T10 |
| S1 (el tipo lo elige la persona) | T3, T4 |
| S2 (umbral closedSample ≥ 1, 365 días) | T4 |
| S3 (sin cifras literales en componentes) | T9 |
| S4 (permisos sin cambio) | T7 |
| S5 (sin comparación con el real) | T4 |
| E1 / E2 / E3 / E4 / E5 / E6 / E7 | T3 / T2 / T1 / T5 / T4 / T4 / T6 |
| Duda crítica «¿se guardó?» (Ed. P3) | T2, T6 |
| Duda crítica «¿esto aplica si no soy SaaS?» | T1 |
| Regresión: guardado al salir del editor y orígenes existentes | T10 |
| Regresión: bloque «Win rate real» y `/metrics` | T4, T10 |
| Navegación (pantalla que guarda, Guardar del onboarding) | T8 |

## Escenarios

### T1 · Una founder sin deals elige 19 % en el onboarding · FELIZ · ALTA
Cubre: CA1 · CA4 · E3 · Onb. P1–P2
Dado: empresa nueva, segmento sin deals cerrados, bloque de pipeline del onboarding con «Win rate (%)» vacío.
Cuando: toca «19 % · nuevo logo» y luego «Guardar» del bloque.
Entonces: el campo muestra 19; el botón queda con ✓ y `aria-pressed="true"`; se lee «Referencia elegida: 19 % · nuevo logo. Puedes cambiarla.»; a la vista (sin pasar el mouse) están la definición, «Ebsta + Pavilion, GTM Benchmarks Report 2025 · datos 2024, tech/SaaS global», el año y «Ver estudio» (nueva pestaña). Al guardar, `field_sources.win_rate_target` es de tipo fuente y el origen dice «Referencia · Ebsta + Pavilion 2025 · elegida por ti». Repetir con 45 % · expansión.
Se verifica: AUTO (integración de componente) — `src/components/onboarding/pipeline.test.tsx` y `blocks-review.test.tsx`; origen en `src/lib/provenance.test.ts`.

### T2 · Un Sales Leader completa una celda vacía del editor desde «Ver referencia» · FELIZ · ALTA
Cubre: CA1 · CA4 · E2 · E3 · Ed. P1–P2 · D6
Dado: editor de segmentos con una celda «Win rate obj. %» vacía y otra ya cargada a mano.
Cuando: toca «Ver referencia» en la celda vacía, ve el Popover y elige «45 % · expansión».
Entonces: el Popover abre con clic (no hover), con foco en el primer botón y Esc lo cierra devolviendo el foco; elegir guarda al instante, cierra y la celda muestra 45 con origen «Referencia · … · elegida por ti»; «Ver referencia» ya no está en esa celda. En la celda ya cargada nunca hubo «Ver referencia» (D6). En 375 px (tarjeta móvil) el botón mide ≥ 44 px, el Popover ocupa 100 % − 32 px y no hay scroll lateral.
Se verifica: AUTO (componente) en `src/components/strategy/motions.test.tsx`; 375 px MANUAL.

### T3 · Nadie elige nada: el campo sigue en «sin dato» · BORDE · ALTA
Cubre: CA2 · E1 · S1
Dado: segmento sin win rate, en onboarding y en editor.
Cuando: la persona ve la pantalla, y en onboarding pulsa «Guardar» sin tocar nada.
Entonces: el campo está vacío y se lee «sin dato»; ningún botón viene marcado; no hay otra cifra (industria, tamaño, modelo de venta, mercado) ni tipo inferido desde `acquisition_motion`, `motion` o cuentas ganadas; `win_rate_target` queda nulo y sin marca de fuente.
Se verifica: AUTO (componente) — `pipeline.test.tsx`, `motions.test.tsx`.

### T4 · Con deals cerrados propios la referencia deja de ser punto de partida · DOMINIO · ALTA
Cubre: CA3 · E5 · E6 · S2 · S5
Dado: cuatro segmentos: 0 deals cerrados; 1 deal cerrado dentro de 365 días; 1 deal cerrado hace 366 días; y otro con el win rate real aún cargando.
Cuando: se abren el onboarding y el editor para cada uno.
Entonces: con 0 (y con el de 366 días) hay botones/«Ver referencia». Con 1 en ventana: sin botones ni Popover; se ve el win rate real con su ventana y, debajo del campo (fuera del bloque «Win rate real»), la línea «Referencia de mercado: 19 % nuevo logo · 45 % expansión (Ebsta + Pavilion, 2025) · Ver estudio», sin «por encima/debajo», sin color de estado ni orden que sugiera comparar. Mientras carga, no aparece nada que luego desaparezca. Mismo umbral que `/metrics` y `pipeline-board-panel`.
Se verifica: AUTO (componente + unitario con 0 y 1 deal) — `motions.test.tsx`, `pipeline.test.tsx`; texto sin comparación MANUAL.

### T5 · La persona cambia la cifra que había elegido de la referencia · DOMINIO · ALTA
Cubre: CA4 · E4
Dado: win rate 19 elegido de la referencia (guardado o no).
Cuando: cambia el valor a 22 y guarda.
Entonces: se desmarca el ✓, desaparece «Referencia elegida…», y el origen pasa a «Escrito por ti · Confirmado» (`stampPerson`); volver a tocar el botón restablece la cifra y la marca de fuente.
Se verifica: AUTO (unitario) `src/lib/provenance.test.ts` + componente.

### T6 · Falla el guardado desde el Popover · FALLO · ALTA
Cubre: CA4 · E7 · Ed. P3
Dado: celda vacía, la persona sin señal o con el servidor devolviendo error.
Cuando: elige «19 % · nuevo logo» en el Popover.
Entonces: toast con el texto de `errorText()`; la celda vuelve vacía, sin ✓, y sin marca de fuente guardada; «Ver referencia» sigue disponible y se puede reintentar; no queda un valor a medias.
Se verifica: AUTO (componente con mutación fallida) — `motions.test.tsx`; offline real MANUAL.

### T7 · Quien no puede editar no puede usar la referencia · PERMISOS · ALTA
Cubre: S4 · CA6
Dado: un miembro cuyo rol hoy no edita el win rate del segmento, y un usuario de otra empresa.
Cuando: el miembro abre el segmento; el de otra empresa intenta escribir `win_rate_target`/`field_sources` de ese segmento.
Entonces: el miembro no ve botones ni «Ver referencia» (o ve lo mismo que hoy para ese campo) y no puede guardar; el de otra empresa es rechazado por RLS (`is_org_member`). Sin GRANT ni objetos nuevos.
Se verifica: MANUAL (dos usuarios en la preview) + AUTO (integración PGlite) si ya existe cobertura de RLS de `segments`; no se agrega migración.

### T8 · Recargar, volver y abrir en otra pestaña después de «Guardar» · NAVEGACIÓN · ALTA
Cubre: CA1 · CA4 · E3 · Onb. P2
Dado: la persona eligió 19 % y pulsó «Guardar» del bloque en el onboarding.
Cuando: (a) recarga con F5; (b) va atrás y adelante; (c) abre el mismo enlace en otra pestaña.
Entonces: en los tres casos se ve 19 con su origen «Referencia · … · elegida por ti», sin segunda escritura, sin segmento duplicado y sin que vuelva «sin dato». Variante: elegir 45 sin guardar y recargar: el campo vuelve a «sin dato» (nada se precarga).
Se verifica: MANUAL en la preview (contando filas/escrituras en Supabase o en la red).

### T9 · Las dos únicas cifras, citadas, en un solo módulo · REGRESIÓN · MEDIA
Cubre: CA5 · CA6 · S3
Dado: `src/lib/win-rate-benchmark.ts` y las dos pantallas.
Cuando: corren lint, tsc, test y build.
Entonces: el módulo exporta exactamente dos constantes (19 nuevo logo, 45 expansión), cada una con cifra, definición, fuente, año y URL; ninguna cifra literal (19/45) en componentes; `SOURCE_LABEL` incluye el rótulo nuevo; sin dependencias, migración ni cambios de RLS/grants (diff del PR).
Se verifica: AUTO (unitario) `src/lib/win-rate-benchmark.test.ts`; diff y los cuatro chequeos MANUAL en el PR.

### T10 · Lo que ya andaba en el editor sigue igual · REGRESIÓN · ALTA
Cubre: CA6 · Regresión (guardado al salir, orígenes, «Win rate real»)
Dado: segmentos con win rate cargado a mano, con origen «Automático», y otro con win rate real.
Cuando: edita otras celdas, escribe un win rate a mano en una celda vacía y sale del campo, y mira `/metrics`.
Entonces: se guarda al salir como siempre; un valor tipeado en celda vacía queda «Escrito por ti»; los orígenes antiguos se leen igual; el bloque «Win rate real» y `/metrics` no cambian.
Se verifica: AUTO (componente + `provenance.test.ts`, `segment-fields.test.ts`) y MANUAL.

## Prueba antes del merge
Marcelo, en la preview, con una empresa de prueba (datos inventados):
1. Onboarding, segmento sin deals: toca «19 % · nuevo logo», mira que se vean fuente, año, definición y «Ver estudio», y pulsa «Guardar». Comprueba CA1, CA4 (T1).
2. Mismo bloque sin tocar nada: «sin dato», ningún botón marcado y ninguna otra cifra. Comprueba CA2 (T3).
3. Recarga (F5), atrás/adelante y abre el enlace en otra pestaña: el 19 sigue con su origen, nada se duplica. Comprueba CA4 (T8).
4. Cambia el 19 por 22 y guarda: el origen pasa a «Escrito por ti · Confirmado». Comprueba CA4 (T5).
5. Editor de segmentos: en una celda vacía abre «Ver referencia», elige 45 % · expansión; en una celda con valor confirma que no hay botón. Comprueba CA1, D6 (T2).
6. Corta la conexión y repite el paso 5 en otra celda vacía: toast de error, celda vacía, se puede reintentar. Comprueba CA4 (T6).
7. Segmento con 1 deal cerrado en los últimos 365 días: sin botones, línea «Referencia de mercado…» sin comparación; con 0 deals, vuelven los botones. Comprueba CA3 (T4).
8. Pantalla a 375 px (DevTools): botones del onboarding de ≥ 44 px, «Ver referencia» en la tarjeta móvil, Popover sin scroll lateral, línea de referencia legible en pocos renglones. Comprueba CA1, CA3 (T2, T4).
9. Con un usuario sin permiso de edición y con uno de otra empresa: no pueden usar ni guardar la referencia. Comprueba S4 (T7).
10. En el PR: lint, tsc, test, build en verde y diff sin migración, dependencias ni RLS. Comprueba CA5, CA6 (T9, T10).
