# Escenarios — Puesta en marcha (onboarding-v2)
Revisado: 2026-12-11 · Carril: GRANDE · Total: 25 (ALTA 22 · MEDIA 3 · BAJA 0)
Persona de prueba: founder Owner de una empresa ficticia (sin datos reales, CA10). Tests existentes a extender: `src/lib/onboarding*.test.ts`, `setup-extraction.test.ts`, `setup-undo.test.ts`, `onboarding-v3.pg.test.ts`, `-onboarding.test.tsx`; nuevos: `first-number`, `onboarding-knowledge`.

## Matriz de cobertura
| Origen | Escenarios |
|---|---|
| CA1 · E1 · E2 | T1 |
| CA2 · E5 · E6 | T5, T6 |
| CA3 · E10 · E11 · E12 | T7, T8 |
| CA4 · E4 · E7 · E9 · S7 | T9, T10 |
| CA5 · E8 · E13 · S5 | T11, T12 |
| CA6 · S8 | T5, T20, T25 |
| CA7 · E15 · E16 · E17 · E18 · E19 | T16, T17, T18, T19 |
| CA8 (375 / 1440) · CA11 | T23 |
| CA9 · E3 · D4 · D5 | T2, T3, T4 |
| CA12 · E14 · S13 | T13 |
| CA13 · S11 · S12 | T14, T15 |
| S10 · D16 · salida y vuelta | T21 |
| Regresión: `/onboarding/completar`, `onboardingDone`/`guide.ts`, gasto, deshacer | T24 · navegación T22 |
CA10 la cubre la ficha de cierre (no vino en LEER ADEMÁS; ver bloque de entrega).

## Escenarios
### T1 · La lectura avanza sola · FELIZ · ALTA
Cubre: CA1 · E1 · E2 · Se verifica: AUTO (componente `reading`) + MANUAL
Dado: el founder lanzó la lectura con 4 fuentes. Cuando: la lectura corre y termina. Entonces: ve sólo avance («Paso N de M»), cada fuente con su estado y ningún botón ni pedido de confirmar hallazgos; al terminar pasa solo a Líneas de negocio con «Lectura terminada: leí 3 de 4 fuentes».
### T2 · La lectura falla entera · FALLO · ALTA
Cubre: CA9 · E3 · Se verifica: AUTO (integración del job + componente)
Dado: todas las fuentes fallan. Cuando: termina el job. Entonces: «No pude terminar la lectura» con motivo y qué hacer; principal «Volver a tus fuentes», secundaria «Seguir sin lectura»; no queda entrada en Conocimiento ni gasto sumado.
### T3 · Tope mayor que 0 ya alcanzado · FALLO · ALTA
Cubre: CA9 · E3 · D4 · Se verifica: AUTO (integración, `onboarding.server`)
Dado: la empresa tiene tope > 0 y ya lo gastó. Cuando: lanza la lectura. Entonces: no lee, no llama a ningún proveedor y la pantalla E3 dice que el tope está alcanzado.
### T4 · Tope en 0 o lectura del gasto que falla: lee igual · DOMINIO · ALTA
Cubre: CA9 · D4 · D5 · Se verifica: AUTO (integración con gasto simulado)
Dado: tope en 0 (y, aparte, una consulta de gasto que falla). Cuando: lanza la lectura. Entonces: lee igual; el costo de Firecrawl/Perplexity va como «aprox.» y el «gastado» real no cambia.
### T5 · Lectura parcial: una fuente falla · FALLO · ALTA
Cubre: CA2 · CA6 · E6 · S8 · Se verifica: AUTO (integración) + componente
Dado: 4 fuentes, `precios-2026.pdf` falla. Cuando: abre la revisión. Entonces: la cabecera dice «Leí 3 de 4 fuentes. No pude leer precios-2026.pdf.»; Conocimiento tiene 3 entradas y ninguna de la fallida.
### T6 · Hallazgos dentro de su bloque, con y sin fuente · FELIZ · ALTA
Cubre: CA2 · E4 · E5 · Se verifica: AUTO (componente `ReviewBlock`)
Dado: un bloque con un hallazgo atribuido y otro sin fuente. Cuando: abre el bloque (antes, ve el esqueleto). Entonces: cada uno en 1–2 líneas con nivel Confirmado/Deducido/Supuesto y «Fuente: …» o «Sin fuente atribuida»; nunca «0 €» durante la carga.
### T7 · Aprobar sólo lo marcado y deshacer · FELIZ · ALTA
Cubre: CA3 · E11 · Se verifica: AUTO (integración `applySetupItems`/undo + componente)
Dado: bloque Segmentos con 4 puntos, el founder desmarca 2. Cuando: pulsa «Aprobar 2 y seguir». Entonces: se guardan sólo 2 (los otros no existen en la base), la fila dice «Aprobado · 2 puntos» y el siguiente bloque se abre; el Owner deshace y vuelven a no existir; un no-Owner ve «Deshacer lo puede hacer el Owner».
### T8 · Cero marcados y saltar · BORDE · MEDIA
Cubre: CA3 · E10 · E12 · Se verifica: AUTO (componente)
Dado: el founder desmarca todos los puntos. Cuando: mira «Aprobar» y luego pulsa «Saltar por ahora». Entonces: «Aprobar y seguir» está desactivado con «Marca al menos un punto o salta el bloque»; al saltar no se escribe nada y queda «Saltado» + «Revisarlo ahora», que reabre el bloque.
### T9 · Nada de «?» ni cifras sin moneda · BORDE · ALTA
Cubre: CA4 · E7 · Se verifica: AUTO (componente + puro) + MANUAL
Dado: un segmento sin ACV y un objetivo sin moneda en la propuesta. Cuando: abre Segmentos y Objetivos. Entonces: dice «sin dato» (nunca «?», «–» ni bloque vacío) y todo monto lleva su moneda.
### T10 · Moneda propuesta distinta y «Empresa y moneda» saltado · DOMINIO · ALTA
Cubre: CA4 · E9 · S7 · Se verifica: AUTO (componente)
Dado: propuesta en USD, empresa en EUR, bloque «Empresa y moneda» saltado. Cuando: abre Objetivos o Productos. Entonces: pide confirmar la moneda arriba de los montos, «Aprobar» queda desactivado con el motivo y nada se convierte de moneda.
### T11 · Producto con precio de la fuente y sin precio · DOMINIO · ALTA
Cubre: CA5 · E8 · S5 · Se verifica: AUTO (unitario `upsert_product` + `setup-extraction`)
Dado: dos productos, uno con precio leído y otro sin. Cuando: aprueba el bloque sin completar el segundo. Entonces: se crea sólo el primero en `/products` con su precio; el segundo no se crea ni con precio 0; el campo vacío no cuenta en N ni traba al resto. Si se escribe el precio, se crea.
### T12 · Producto que ya existe · BORDE · MEDIA
Cubre: CA5 · E13 · Se verifica: AUTO (integración PGlite, único por nombre)
Dado: «Plan Pro» ya está en Productos, escrito distinto de mayúsculas o espacios. Cuando: abre Productos. Entonces: fila sin casilla «Ya está en Productos»; su precio no se pisa y deshacer no lo borra.
### T13 · Rol sin permiso de precios · PERMISOS · ALTA
Cubre: CA12 · E14 · S13 · Se verifica: AUTO (componente con rol deal-less, p. ej. AE)
Dado: un rol fuera de owner/sales_leader/deal_desk. Cuando: se renderiza el bloque Productos. Entonces: aparece cerrado, sin casilla, con «Sólo Owner, Sales Leader o Deal Desk cargan productos con precio», y no cuenta como pendiente para llegar al final; la tool rechaza el alta de ese rol.
### T14 · La cuota pedida en la revisión llega al paso final · FELIZ · ALTA
Cubre: CA13 · S11 · S12 · E16 · Se verifica: AUTO (integración: `set_quota` → `firstNumber`)
Dado: la lectura no trajo cuota y la base no tiene del trimestre. Cuando: escribe 100.000 EUR en Objetivos y aprueba. Entonces: se guarda a su nombre en el trimestre actual (sin `user_id` ni `period`) y el paso final la muestra; con el campo vacío o 0 no cuenta en N y no traba el resto; no se guarda cuota con 0.
### T15 · Win rate pedido, entre 1 y 100 · BORDE · ALTA
Cubre: CA13 · S12 · E8 · Se verifica: AUTO (unitario validación + integración `protectManual`)
Dado: un segmento nuevo y otro existente, ambos sin win rate. Cuando: escribe 0, 101, y luego 25. Entonces: 0 y 101 se rechazan; 25 se guarda; en el existente cambia sólo el win rate (el resto de sus datos intactos); el valor aparece en el paso final.
### T16 · Un segmento: el pipeline con su cuenta · FELIZ · ALTA
Cubre: CA7 · E15 · E16 · Se verifica: AUTO (unitario `first-number`) + componente
Dado: cuota 100.000 EUR y un segmento al 25 %. Cuando: llega al paso final. Entonces: tras un esqueleto dice «Necesitas 400.000 € de pipeline este trimestre» con «100.000 € ÷ 25 %» a la vista; el paso no escribe nada.
### T17 · Varios segmentos: rango sin promediar · DOMINIO · ALTA
Cubre: CA7 · E17 · Se verifica: AUTO (unitario)
Dado: cuota 100.000 EUR y segmentos al 20 %, 25 % y 40 %. Cuando: llega al paso final. Entonces: «entre 250.000 € y 500.000 €», una fila por segmento con su cuenta, extremos rotulados y ningún promedio ni reparto.
### T18 · Dos monedas · DOMINIO · ALTA
Cubre: CA7 · D6 · Se verifica: AUTO (unitario)
Dado: cuota en una moneda y un monto en otra. Cuando: se calcula el paso final. Entonces: cada cifra lleva su moneda; no se convierte ni se mezcla: si no coinciden, dice «sin dato» y qué hacer.
### T19 · Falta la cuota o el win rate de un segmento · BORDE · ALTA
Cubre: CA7 · E18 · E19 · Se verifica: AUTO (unitario + componente)
Dado: (a) sin cuota; (b) cuota y 2 segmentos, uno sin win rate. Cuando: llega al paso final. Entonces: (a) «Pipeline necesario: sin dato», principal «Completar tu cuota», secundaria «Ir a Inicio»; (b) ese segmento «sin dato · falta su win rate» y el otro calcula. Al volver de Completar ve el número.
### T20 · Conocimiento: una entrada por fuente, sin duplicar ni pisar · DOMINIO · ALTA
Cubre: CA6 · S8 · D8 · Se verifica: AUTO (integración PGlite + puro `onboarding-knowledge`)
Dado: 3 fuentes leídas bien. Cuando: lee, una persona edita una entrada, y se lee de nuevo. Entonces: hay 3 entradas con nombre y origen (sección `company`, scope `team`, nunca `rules`/`mandatory`); la re-lectura no crea duplicados y no pisa la entrada editada.
### T21 · Sesión retomada · BORDE · ALTA
Cubre: S10 · D16 · Se verifica: AUTO (`-onboarding.test.tsx`) + MANUAL
Dado: sesiones guardadas en (a) `reading` con lectura terminada, (b) revisión con 2 bloques aprobados, (c) sesión vieja sin campos nuevos. Cuando: vuelve. Entonces: (a) abre Líneas de negocio; (b) abre el primer bloque pendiente con los aprobados cerrados; (c) se lee sin error. Lectura en curso abre el avance.
### T22 · Recargar, atrás y otra pestaña tras aprobar y en el final · NAVEGACIÓN · ALTA
Cubre: D7 · CA3 · CA7 · Se verifica: MANUAL (+ AUTO integración: aprobar dos veces no duplica)
Dado: acaba de aprobar un bloque (y, aparte, está en el paso final). Cuando: F5, atrás/adelante y el mismo enlace en otra pestaña. Entonces: el bloque sigue aprobado y no se reaprueba ni se duplican productos, segmentos o cuota; el estado no vuelve atrás; el paso final recalcula igual sin escribir.
### T23 · 375 y 1440 px, botones y nombre del recorrido · REGRESIÓN · MEDIA
Cubre: CA8 · CA11 · Se verifica: MANUAL (+ AUTO: conteo de botones por paso)
Dado: cada paso de Puesta en marcha. Cuando: lo abre a 375 y a 1440 px. Entonces: máximo 1 principal y 1 secundaria, el resto en «Más acciones»; a 375 la barra pegajosa no tapa el foco y los destinos miden 44 px o más; a 1440 la fuente queda al lado; ningún texto dice «Onboarding», «Nokko lee» ni «Tu roadmap».
### T24 · Lo que ya andaba · REGRESIÓN · ALTA
Cubre: D7 · S6 · Se verifica: AUTO (tests existentes en verde) + MANUAL
Dado: el repo con la feature. Cuando: corre `onboardingDone`/`guide.ts`, `/onboarding/completar`, gasto (`monthBudget`) y deshacer por bloque. Entonces: sin cambios; el id `roadmap` se conserva y un onboarding terminado sigue marcado como terminado.
### T25 · Conocimiento: quién lo ve y de quién es · PERMISOS · ALTA
Cubre: CA6 · S8 · D13 · Se verifica: AUTO (integración PGlite con RLS)
Dado: dos empresas, y un AE y un SDR de la primera. Cuando: se lee en la primera. Entonces: AE y SDR ven las entradas; nadie de la otra empresa; cada una tiene `org_id` y `created_by` de quien lanzó; sólo el Owner las borra.

## Prueba antes del merge
1. Con una web real de prueba y un PDF, lanza la lectura y mírala sin tocar nada (CA1, CA9). Debe avanzar sola.
2. Revisa un bloque, desmarca un punto y aprueba; en `/products` y Segmentos mira que esté sólo lo marcado (CA3). Deshaz como Owner.
3. Deja un producto sin precio, aprueba y comprueba que no existe; ponle precio y apruébalo (CA5). Repite con un nombre que ya existe.
4. Escribe la cuota y un win rate en la revisión (prueba 0 y 101) y mira que aparezcan en el paso final (CA13, CA7).
5. Con 2 segmentos, mira «entre X e Y» y la cuenta de cada uno; revisa que cada cifra tenga moneda (CA7, CA4).
6. Abre `/hub`: una entrada por fuente leída bien, ninguna de la fallida; lee de nuevo y no se duplica (CA6).
7. Sal a mitad de la revisión y vuelve: abre el primer bloque pendiente; F5 y atrás tras aprobar no repiten nada (T21, T22).
8. Con tope de gasto en 0 y luego con uno ya alcanzado: lee igual y frena, respectivamente (CA9).
9. Revisa cada paso a 375 y a 1440 px: 1 botón principal, 1 secundario, nombre «Puesta en marcha» (CA8, CA11).
10. Entra con un usuario AE de la misma empresa: ve el Conocimiento leído (T25).
