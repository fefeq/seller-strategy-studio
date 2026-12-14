# Escenarios — Sugerencias con contexto (F-023)
Revisado: 2026-12-14 · Carril: MEDIANO · Total: 10 (ALTA 9 · MEDIA 1 · BAJA 0)

Nota de IDs: se usan E1..E10 por pedido. Los estados de Varo se nombran por su título (no tienen número en `diseno.md`).
Las condiciones de Sergio no están numeradas en la spec: se mapean por contenido (señal=detector+body+enlace, grupo por
detector sin frenar al resto, Decididas bajo RLS).

## Matriz de cobertura
| Origen | Escenarios |
| CA1 (señal, «sin dato», test por detector) | E1 |
| CA2 (Decididas, RLS, `canViewStrategy`, fecha «sin dato») | E8, E9 |
| CA3 (grupo, un rechazo no frena, 5 s, exclusiones, rol) | E2, E3, E4, E5, E6 |
| CA4 (lint, tsc, test, build, sin migración) | Ficha de cierre (no se repite). Sin migración: se mira en E10 |
| D3 (nada inventado) | E1, E4 |
| D4 (operativas sin quién ni motivo) | E8 |
| D5 (grupo = detector) | E2, E4 |
| P5 (sin confirmar, deshacer) | E2, E6, E7 |
| Maga: duda «¿cuáles entran?» | E3, E4 |
| Maga: duda «¿ya lo decidí?» | E8 |
| Varo: bloque cerrado | E2 |
| Varo: «Ver cuáles» con una desmarcada | E3 |
| Varo: aviso único | E2 |
| Varo: resultado completo / parcial | E2 / E6 |
| Varo: Decididas con estratégica | E8 |
| Varo: Decididas vacía · carga · error · sin permiso | E9 |
| Regresión: ↵ H E Z individuales, ventana 5 s, chips de rechazo, «Estás al día», decisión de otros tipos de ítem | E10 |

## Escenarios

### E1 · La señal se ve en cada sugerencia · FELIZ/BORDE · ALTA
Cubre: CA1 · D3 · Varo (Señal, etiquetas, detector desconocido)
Dado: una líder comercial con sugerencias operativas de varios detectores (deal sin movimiento, reunión sin notas, cuenta sin datos clave), una con `body` vacío y una con un detector que no está en la lista de 25 etiquetas.
Cuando: abre la cola y elige cada una.
Entonces: la primera línea de «Por qué ahora» dice «Señal: {etiqueta} · {dato del body}» con «Abrir el registro» debajo; la fila de la lista muestra la etiqueta en vez de «Sugerencia». Sin dato: «Señal: {etiqueta} · sin dato». Detector desconocido: «Sugerencia», nunca la clave cruda (`stale_deal`). Ninguna cifra que no esté en el `body`. En móvil la etiqueta queda antes del corte de 3 líneas.
Se verifica: AUTO (unitario) — un test por cada detector operativo y por el desconocido sobre la fuente única de etiquetas en `src/lib`; AUTO (componente) en `queue-view.test.tsx`; MANUAL la vista en 1440 y 375.

### E2 · Descartar un grupo de 6 de una vez · FELIZ · ALTA
Cubre: CA3 · D5 · P5 · Varo (bloque cerrado, aviso único, resultado completo)
Dado: 6 sugerencias con el mismo detector, todas elegibles y decidibles por el usuario; abre una.
Cuando: ve el bloque «Esta señal se repite en 6 sugerencias» y pulsa «Descartar las 6».
Entonces: las 6 salen de la lista juntas, sin confirmación previa, con UN solo aviso «Descartadas 6 · Se aplica en 5 s · Deshacer» (no seis). Z o «Deshacer» devuelve las 6. Si no deshace, a los 5 s el servidor decide cada una (`decideSuggestionCore` por ítem) y sale «Descartaste 6 sugerencias.». ↵ no decide el grupo: sólo la sugerencia sola.
Se verifica: AUTO (integración sobre el hook con timers falsos: un aviso, 6 llamadas al servidor sólo a los 5 s, Z deshace todo); MANUAL la vista.

### E3 · «Ver cuáles» con una desmarcada · BORDE · ALTA
Cubre: CA3 · Maga (¿cuáles entran?) · Varo (Ver cuáles, cifra y botones, aria-live)
Dado: el bloque de un grupo de 6.
Cuando: abre «Ver cuáles», desmarca una; luego desmarca todas.
Entonces: la cifra y los botones pasan a 5 («Descartar las 5»); con 0 marcadas la frase dice «Ninguna marcada» y los botones están deshabilitados. Al descartar, la desmarcada se queda en la cola y las otras 5 salen. El cambio de cifra se anuncia (`aria-live`); «Ver cuáles» tiene `aria-expanded`.
Se verifica: AUTO (componente) para cifra, botones y casillas; MANUAL accesibilidad con teclado.

### E4 · Quién queda fuera del grupo, y el grupo de 1 · DOMINIO · ALTA
Cubre: CA3 · D3 · D5 · Varo (línea «{K} quedan fuera»)
Dado: 8 sugerencias con el mismo detector: 5 simples, 1 propuesta con cambio, 1 estratégica con formulario, 1 que gasta saldo.
Cuando: abre una simple.
Entonces: el bloque dice 5 (no 8) y la línea «3 quedan fuera: tienen un cambio propuesto, un formulario, gastan saldo o están asignadas a otra persona.» siempre visible. Aprobar o descartar el grupo no toca ni aplica nunca a las 3 de afuera ni gasta saldo. Si quedan 0 o 1 elegibles (grupo de 1), no aparece el bloque ni «Esta señal se repite en 1». Abrir una de las excluidas tampoco muestra bloque de grupo. El conteo sale de la cola real, no de un cálculo propio.
Se verifica: AUTO (unitario sobre la función que arma el grupo: exclusiones, grupo de 1, grupo vacío); MANUAL con datos de prueba.

### E5 · Un AE no decide lo que es de otro · PERMISOS · ALTA
Cubre: CA3 · Rol (AE vs líder/Owner)
Dado: un detector con 4 sugerencias asignadas al AE y 3 asignadas a otro AE.
Cuando: el AE abre una suya y descarta el grupo; después lo mismo con un Owner o líder.
Entonces: al AE el grupo le suma 4 y las 3 ajenas cuentan en «quedan fuera»; las ajenas no se tocan. Si se fuerza la llamada al servidor con ids ajenos, el servidor las rechaza (no sólo la pantalla) y se informa como falla. El líder ve y decide las 7. Ningún dato de otra empresa aparece en ningún caso.
Se verifica: AUTO (integración sobre `decideSuggestionCore` con rol AE y líder; test pedido por CA3); MANUAL con dos usuarios en preview.

### E6 · Resultado parcial: una falla no frena al resto · FALLO · ALTA
Cubre: CA3 · P4 · Varo (resultado parcial)
Dado: un grupo de 6 donde 2 ya fueron decididas por otra persona (o el servidor rechaza 2) y hay un corte de red en una más.
Cuando: descarta el grupo y pasan los 5 s.
Entonces: las demás se decidieron igual; aviso neutro (no error) «Descartaste 4 de 6. 2 no se pudieron: ya estaban decididas o no tienes permiso.»; las que fallaron vuelven a la cola y se ven. Si falla todo, el mensaje es claro y las 6 vuelven. No se reintenta solo ni se duplica ninguna decisión.
Se verifica: AUTO (integración: mezcla de éxitos, rechazos y excepciones; conteo M de N; ítems devueltos).

### E7 · Recargar, volver y abrir en otra pestaña · NAVEGACIÓN · ALTA
Cubre: CA3 · P5 · riesgo «decisión de grupo equivocada»
Dado: el usuario acaba de pulsar «Descartar las 6».
Cuando: (a) recarga o sale de la pantalla dentro de los 5 s; (b) pasados los 5 s recarga, vuelve atrás y adelante; (c) abre la misma cola en otra pestaña.
Entonces: (a) no se decide nada y las 6 siguen en la cola; (b) ninguna se descarta dos veces, no reaparece el aviso, no se resucita el grupo ni queda un registro fantasma; (c) la otra pestaña muestra las 6 ya decididas o, dentro de la ventana, aún pendientes, y decidir ahí da «ya estaban decididas» sin duplicar. La vista (`?vista=decididas`) sobrevive a F5.
Se verifica: MANUAL (obligatorio, preview); AUTO (unitario) para «salir de la pantalla dentro de 5 s no decide nada».

### E8 · Decididas: estratégica y operativa · DOMINIO · ALTA
Cubre: CA2 · D4 · Maga (¿ya lo decidí?) · Varo (Decididas con estratégica)
Dado: una estratégica descartada con motivo por una persona, una sin motivo, una operativa aprobada y una operativa decidida cuyo `updated_at` tocó el sync.
Cuando: cambia a «Decididas» y elige cada fila.
Entonces: la estratégica muestra «Decidió {nombre}», fecha y «Motivo: …» (sin motivo: «Sin motivo escrito»); la operativa sólo estado y fecha, sin quién ni motivo; la tocada por el sync muestra fecha «sin dato». Orden: la más reciente arriba. Sin botones ni bloque de grupo. Un usuario sin `canViewStrategy` no ve las estratégicas y lee «Tu rol no ve las decisiones de estrategia.»; sin permiso de precios no hay columna Gasta. Un usuario no ve decididas de otra empresa (RLS). Pie D4 una sola vez.
Se verifica: AUTO (integración con sesión/RLS y por rol; test pedido por CA2); MANUAL la vista.

### E9 · Decididas: vacía, carga y error · BORDE/FALLO · MEDIA
Cubre: CA2 · Varo (Decididas vacía, carga, error)
Dado: una empresa nueva sin decisiones; luego una conexión lenta; luego sin señal.
Cuando: abre «Decididas».
Entonces: vacía: «Todavía no decidiste nada. Lo que apruebes o descartes aparecerá aquí.» sin ilustración; carga: esqueleto de 8 filas; error: «No pudimos cargar lo que decidiste. Revisa tu conexión y reintenta.» con Reintentar que recupera al volver la red, sin perder «Por decidir».
Se verifica: AUTO (componente) para los tres estados; MANUAL con la red cortada.

### E10 · Lo de siempre sigue andando · REGRESIÓN · ALTA
Cubre: CA4 · flujos existentes de `use-queue-decisions.ts`, `queue-view.tsx`
Dado: la cola con ítems de todos los tipos (sugerencia, acción, piloto, aprobación, cambio).
Cuando: decide una sola con ↵ H E y Z; rechaza una propuesta con cambio y chips; vacía la cola.
Entonces: cada decisión individual sigue con su ventana de 5 s y su aviso propio; los chips de «No aplica…» y el «Motivo (opcional)» siguen; acciones, pilotos, aprobaciones y cambios no cambian ni entran a ningún grupo; «Estás al día» aparece al vaciar; el conteo «Por decidir N» coincide con la cola; no hay migración ni dependencia nueva.
Se verifica: AUTO (e2e/componente) ampliando `src/components/queue/queue-view.test.tsx`; el resto va en la ficha de cierre.

## Prueba antes del merge
1. (CA1, E1) En la cola, abre 5 sugerencias de detectores distintos: todas dicen «Señal: …» y el enlace abre el registro. En 375 px la etiqueta se ve antes del corte.
2. (CA3, E2) Con un grupo de 3 o más, pulsa «Descartar las N», mira que haya UN aviso, pulsa Deshacer y comprueba que vuelven todas. Repite y deja pasar los 5 s.
3. (CA3, E3) «Ver cuáles»: desmarca una, mira la cifra y los botones; desmarca todas; recórrelo sólo con teclado (Tab, Espacio).
4. (CA3, E4) Busca un detector con ítems de cambio, formulario o gasto: la línea «quedan fuera» aparece y esos ítems siguen en la cola tras decidir el grupo.
5. (CA3, E5) Entra como AE y como líder con el mismo grupo: el AE no decide lo del otro AE.
6. (CA3, E6) Corta la red justo al terminar los 5 s: aviso «Descartaste M de N» y las fallidas vuelven.
7. (CA3, E7) Dentro de los 5 s recarga: no se decide nada. Después de decidir, F5, atrás/adelante y otra pestaña: nada se repite.
8. (CA2, E8) «Decididas»: abre una estratégica (quién, cuándo, motivo) y una operativa (sólo estado y fecha). Con un rol sin estrategia, comprueba el aviso.
9. (CA2, E9) Decididas con empresa vacía, con red lenta y sin red.
10. (E1-E4, E8, 375 px y teclado) Repite 2, 3 y 8 en 375 px: botones de 44 px, hoja inferior de casillas, aviso arriba; y en 1440 con Tab, flechas y Z, claro y oscuro.
