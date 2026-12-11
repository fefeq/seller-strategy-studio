# Escenarios — Tope de IA en la Puesta en marcha
Revisado: 2026-12-11 · Carril: MEDIANO · Total: 10 (ALTA 8 · MEDIA 2 · BAJA 0)

Tests automáticos: `src/components/onboarding/pipeline.test.tsx` (nuevos, S6) y `src/components/orchestrator/budget-panel.test.tsx` (sin tocar). Moneda siempre US$.

## Matriz de cobertura
| Origen | Escenarios |
|---|---|
| CA1 | T1 |
| CA2 | T1, T8 |
| CA3 | T2, T3 |
| CA4 | T4, T10 |
| CA5 | T5 |
| CA6 | T6, T7 |
| CA7 | T8 |
| CA8 | T1, T2, T9 |
| S2 (misma query, sin select nuevo, enabled sólo Owner) | T5, T6, T8 |
| S3 (helper compartido, AiMonth acepta vacío) | T3, T8 |
| S4 (P12, 375/1440 px, barra fija) | T1 |
| S5 (enlace a /integrations#tope-ia) | T4, T9 |
| S6 (tests CA1–CA6, budget-panel intacto) | T1–T8 |
| E1 | T5, T6 |
| E2 | T1 |
| E3 | T2 |
| E4 | T3 |
| E5 | T1 |
| E6 | T7 |
| E7 | T1, T2, T9 |
| E8 | T4 |
| Regresión: paso «El pipeline que necesitas» (T16, T19a, T19b existentes) | T8 |
| Regresión: panel «IA este mes» de Gasto | T8 |
| Navegación (paso final con estado en memoria) | T10 |

S1 (documentación) y S7 (nota de texto) no son probables como escenario. No hay flujo de Maga (decisión del orquestador, ver `diseno.md`), por eso no hay origen P.

## Escenarios

### T1 · El Owner pone su tope por primera vez · FELIZ · ALTA
Cubre: CA1 · CA2 · CA8 · S4 · E2 · E5 · E7
Dado: el Owner de una empresa sin tope llega a «El pipeline que necesitas».
Cuando: ve el bloque, escribe 20 y toca «Guardar tope».
Entonces: antes de escribir, el campo está vacío, sin cifra sugerida ni «recomendado», y «Guardar tope» está deshabilitado (E2). Durante el guardado ve «Guardando…» con el campo de sólo lectura (E5). Después `ai_monthly_limit_usd` = 20, sale el toast «Tope mensual de IA: US$ 20.» y el bloque pasa a «Tope mensual de IA: US$ 20 · Cambiarlo en Conexiones», con el foco en esa línea (E7). Ningún texto menciona EUR ni convierte. La principal del paso sigue siendo una sola. A 375 px la barra fija no tapa el campo al enfocarlo.
Se verifica: AUTO (integración) pipeline.test.tsx para CA1, CA2, E2, E5, E7 · MANUAL para S4 a 375 y 1440 px.

### T2 · El Owner escribe 0 · BORDE · ALTA
Cubre: CA3 · CA8 · E3 · E7
Dado: el Owner en el bloque, campo vacío.
Cuando: escribe 0 y guarda.
Entonces: mientras escribe, «Con 0 se pausa toda la IA automática.» se destaca (E3). 0 se guarda como válido. La línea final dice «US$ 0 · la IA automática queda en pausa · Cambiarlo en Conexiones».
Se verifica: AUTO (integración) pipeline.test.tsx.

### T3 · Monto inválido o vacío · BORDE · ALTA
Cubre: CA3 · S3 · E4
Dado: el Owner en el bloque.
Cuando: guarda «abc», luego «-5», y por último deja el campo vacío.
Entonces: con «abc» y «-5» no se escribe nada y aparece en línea «Escribe un importe en US$, por ejemplo 20.» (`role="alert"`) con el valor intacto (E4). Con el campo vacío el botón está deshabilitado y no hay escritura. Una coma («12,5») se acepta igual que un punto.
Se verifica: AUTO (integración) pipeline.test.tsx; la expectativa de «sin escritura» es sobre el mock de `org_budgets`.

### T4 · El Owner decide seguir sin tope · FELIZ · ALTA
Cubre: CA4 · S5 · E8
Dado: el Owner en el bloque, sin tope.
Cuando: toca «Seguir sin tope».
Entonces: no se escribe nada en `org_budgets`. El bloque se reemplaza por «Sin tope, la IA automática no tiene freno. Puedes ponerlo cuando quieras en Conexiones.» con el enlace a `/integrations`, anunciado como estado (E8). Los botones de salida del paso siguen activos.
Se verifica: AUTO (integración) pipeline.test.tsx.

### T5 · Quien no es Owner no ve el bloque · PERMISOS · ALTA
Cubre: CA5 · S2 · E1
Dado: un Sales Leader haciendo la Puesta en marcha; luego un invitado (`guest.tsx`); luego el modo demo.
Cuando: cada uno llega al paso del pipeline.
Entonces: ninguno ve el bloque, ni skeleton ni hueco. Para el Sales Leader no se dispara la lectura de `orchestratorStatus` (`enabled` sólo con Owner). El paso y sus botones funcionan igual.
Se verifica: AUTO (integración) pipeline.test.tsx para Sales Leader · MANUAL para invitado y demo en la preview (las server functions se rechazan).

### T6 · No se puede leer el tope · FALLO · ALTA
Cubre: CA6 · S2 · E1
Dado: el Owner con el servicio caído, o con `ai.readFailed`.
Cuando: llega al paso.
Entonces: mientras carga y si falla no se renderiza el bloque. El resto del paso y la salida funcionan, sin error visible que frene el cierre.
Se verifica: AUTO (integración) pipeline.test.tsx.

### T7 · El guardado falla · FALLO · ALTA
Cubre: CA6 · E6
Dado: el Owner con un monto válido (20) y la escritura rechazada (sin conexión o RLS).
Cuando: toca «Guardar tope».
Entonces: toast con `errorText()` (nunca «[object Object]»), el 20 sigue en el campo, el botón vuelve a estar activo, el bloque no pasa a la línea de guardado. Puede cerrar la Puesta en marcha igual.
Se verifica: AUTO (integración) pipeline.test.tsx.

### T8 · Gasto y el paso del pipeline siguen igual · REGRESIÓN · ALTA
Cubre: CA7 · CA2 · S2 · S3 · S6
Dado: los tests actuales de `budget-panel.test.tsx` y de `pipeline.test.tsx` (T16, T19a, T19b), y un Owner con Conexiones/Gasto abierto.
Cuando: se corre la suite completa con el helper compartido, y el Owner guarda el tope desde la Puesta en marcha.
Entonces: todos los tests previos pasan sin editarse (en particular «the Owner saves the cap in US$ without touching the EUR limit»; AiMonth sigue aceptando vacío = sin tope). El panel de Gasto muestra el valor nuevo sin recargar (misma queryKey `["orchestrator-status"]`, invalidada). La cuenta del pipeline y las dos acciones del paso se ven como antes.
Se verifica: AUTO (integración) los dos archivos, `npm test` · MANUAL para la actualización de Gasto en la preview.

### T9 · Un Owner que ya tiene tope · BORDE · MEDIA
Cubre: CA8 · S5 · E7 (D5)
Dado: el Owner de una empresa con tope de US$ 50 ya guardado, que vuelve a este paso.
Cuando: carga el paso.
Entonces: no se le pide nada: ve «Tope mensual de IA: US$ 50 · Cambiarlo en Conexiones», con el enlace a `/integrations#tope-ia`, que lleva al campo en Conexiones. No hay campo ni botones.
Se verifica: AUTO (integración) pipeline.test.tsx para la línea · MANUAL para el ancla.

### T10 · Recargar, atrás y otra pestaña tras decidir · NAVEGACIÓN · MEDIA
Cubre: CA4 · CA2 · D6
Dado: el Owner que acaba de guardar un tope (caso A) o de tocar «Seguir sin tope» (caso B).
Cuando: recarga con F5, va atrás y adelante del navegador, y abre el mismo enlace en otra pestaña.
Entonces: caso A: se ve la línea con el tope guardado, sin campo, sin segundo toast, sin segunda escritura y sin volver al estado vacío. Caso B: no se guardó nada, así que la pregunta vuelve a aparecer vacía (D6); no queda ningún tope fantasma ni un 0 escrito. En ambos casos, el estado de la Puesta en marcha no se revierte ni se reabre.
Se verifica: MANUAL (el salto vive sólo en memoria, no hay test de navegador en el repo).

## Prueba antes del merge
Como Owner de una empresa de prueba (sin tope), en la preview:
1. Llega a «El pipeline que necesitas»: ¿ves el bloque con el campo vacío, sin ninguna cifra sugerida? (CA1)
2. Escribe «abc» y guarda: ¿aparece «Escribe un importe en US$, por ejemplo 20.» y no se guarda? Prueba también -5. (CA3)
3. Escribe 0: ¿avisa que pausa toda la IA automática? No lo guardes todavía. (CA3)
4. Escribe 20 y guarda: ¿toast, y el bloque queda en «US$ 20 · Cambiarlo en Conexiones»? (CA2)
5. Abre Gasto en otra pestaña o ve a Gasto: ¿muestra US$ 20 sin recargar? Edita el tope ahí y confirma que sigue funcionando igual. (CA2, CA7)
6. Recarga con F5, ve atrás y adelante: ¿la línea sigue, sin pedir de nuevo ni guardar dos veces? (CA2, T10)
7. Con otra empresa sin tope: toca «Seguir sin tope»: ¿aparece el aviso con enlace a Conexiones y no se guarda nada? Recarga: ¿vuelve la pregunta? (CA4)
8. Entra con un Sales Leader, con un invitado y en modo demo: ¿ninguno ve el bloque? (CA5)
9. Corta la conexión y guarda: ¿hay un error legible, el valor sigue en el campo y puedes cerrar la Puesta en marcha? (CA6)
10. En 375 px y 1440 px: ¿la barra fija no tapa el campo y no hay ningún texto en EUR ni conversiones? (CA8, S4)
