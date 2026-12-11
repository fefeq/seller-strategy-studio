# Escenarios — recorrido guiado
Revisado: 2026-12-11 · Carril: GRANDE · Total: 25 (ALTA 15 · MEDIA 9 · BAJA 1)
Tests: vitest (sin e2e). AUTO = `src/lib/tour.test.ts` (reglas puras: arranque, salidas, contador, filtro por rol, textos), `src/lib/tour-state-migration.pg.test.ts` (PGlite) y componente `src/components/tour/*.test.tsx`. 375/1440 px, temas, movimiento, lector y navegador: MANUAL.

## Matriz de cobertura
| Origen | Escenarios |
|---|---|
| CA1 · D8 · D14 · S8 · S11 | T1, T2, T3, T4, T5 |
| CA2 · S6 · D5 | T7, T8, T9, T10 |
| CA3 · D12 | T16 |
| CA4 · D9 · S9 | T12, T13, T14, T15, T24 |
| CA5 · D11 | T11, T17, T18, T19, T20, T21 |
| CA6 | T23 |
| S3 · S10 (permisos y migración) · S4 · 6c | T22 · T6 |
| E1 · E2 · E3 · E4 · E5 · E6 · E7 | T1 · T10, T21 · T8 · T15 · T10 · T8 · T9 |
| E8 · E9 · E10 · E11 · E12 · E13 · E14 | T18 · T19 · T20 · T15 · T12 · T16 · T14 |
| Dudas de Maga «¿se cerró?» · «¿me perdí algo?» | T8 · T9 |
| Regresión: Puesta en marcha, atajos de Sugerencias, `demo-tour`, ⌘K/cajón/agente | T5, T17, T25 |

## Escenarios
### T1 · Fundadora termina su Puesta en marcha y ve el recorrido · FELIZ · ALTA · Cubre: CA1 · S8 · E1
Dado: Owner que creó la empresa, `onboardingDone`, sin fila en `user_tour_state`. Cuando: entra a Inicio.
Entonces: arranca en `/home` con «Tu día, en una lista», «1 de 5», sin «Atrás», foco en «Siguiente»; se marca `seen_at` antes del cartel.
Se verifica: AUTO unitario (`shouldAutoStart`) + MANUAL en preview.
### T2 · Un AE invitado, que nunca hizo la Puesta en marcha, ve su recorrido · FELIZ · ALTA · Cubre: CA1 · D8 · S11
Dado: AE o SDR sin sesión de Puesta en marcha en la empresa, sin fila. Cuando: hace su primera entrada.
Entonces: arranca solo con sus 4 pasos («1 de 4»). Lo mismo para un Owner invitado que no creó la empresa (D14).
Se verifica: AUTO unitario (invitado por rol, Owner invitado vs Owner creador) + MANUAL con un invitado.
### T3 · Invitado que empezó su Puesta en marcha y no la terminó · BORDE · ALTA · Cubre: CA1 · S8 · S11
Dado: invitado con sesión de Puesta en marcha empezada sin terminar. Cuando: entra a Inicio; luego la termina y vuelve a Inicio.
Entonces: no ve cartel mientras está a medias; tras terminarla arranca una sola vez.
Se verifica: AUTO unitario (`shouldAutoStart` con sesión incompleta/completa).
### T4 · Fundador que abandonó su Puesta en marcha · BORDE · ALTA · Cubre: CA1 · D4 · D14 · S8
Dado: Owner que creó la empresa, sin sesión guardada o incompleta. Cuando: entra a una pantalla de la app.
Entonces: no aparece cartel ni sobre la Puesta en marcha ni sobre Inicio hasta que la termine.
Se verifica: AUTO unitario.
### T5 · Lugares donde nunca arranca solo · DOMINIO · ALTA · Cubre: CA1 · S5 · regresión
Dado: usuario sin fila. Cuando: está en `/onboarding*`; no tiene empresa; está en modo demo (sigue `demo-tour`); `onboardingDone` aún falso (Owner creador).
Entonces: ningún cartel en ninguno de los cuatro casos; la Puesta en marcha y el `demo-tour` se comportan como hoy.
Se verifica: AUTO unitario (cuatro entradas de `shouldAutoStart`) + MANUAL en demo.
### T6 · La tabla no existe o la lectura falla · FALLO · ALTA · Cubre: S4 · S8 · 6c
Dado: producción antes de aplicar la 0124, o error al leer el estado o la sesión de Puesta en marcha. Cuando: el usuario entra a Inicio.
Entonces: no hay cartel, no hay error visible, la pantalla sigue igual y el error no se lee como «invitado sin sesión»; el menú no ofrece «Seguir» ni rompe.
Se verifica: AUTO unitario (lectura con error = no arrancar) + componente.
### T7 · Cada rol ve sus pasos · PERMISOS · ALTA · Cubre: CA2 · S6 · D5
Dado: Owner, Sales Leader, AE, SDR y Deal Desk. Cuando: recorren de punta a punta.
Entonces: Owner y Sales Leader ven 5 pasos; AE, SDR y Deal Desk 4, y nunca `strategy-review` (ni «de 5» en el contador); el filtro usa `canUseAdvisor`.
Se verifica: AUTO unitario (pasos por rol) + MANUAL con un AE.
### T8 · Paso 4 según haya o no sugerencias, y cambio de pantalla · BORDE · MEDIA · Cubre: CA2 · E3 · E6 · duda «¿se cerró?»
Dado: usuario en el paso 3 (o 1) y en `/inbox` con ítems, otro caso sin ítems. Cuando: toca «Siguiente».
Entonces: navega a la pantalla del paso, se ve el skeleton y el cartel vuelve en ≤ 2 s; con ítems, «Aquí decides» sobre las acciones (`inbox-decide`); vacío, sobre «Buscar sugerencias ahora» (`inbox-empty`); cuenta como un solo paso.
Se verifica: AUTO unitario (excluyentes, un paso) + MANUAL.
### T9 · El ancla no aparece · FALLO · ALTA · Cubre: CA2 · E7 · duda «¿me perdí algo?»
Dado: paso cuya ancla no existe (rol, datos vacíos, `md:hidden` a 375 px). Cuando: pasan 2 s sin ancla visible.
Entonces: se salta al siguiente, el contador baja («3 de 4») y se anuncia; nunca queda un cartel suelto ni centrado; si no queda ninguno, cierra sin apagar.
Se verifica: AUTO unitario (temporizador falso, MutationObserver) + MANUAL a 375 px.
### T10 · Pestaña fuera de vista · BORDE · MEDIA · Cubre: CA2 · E5 · E2
Dado: `/strategy` angosta, «Revisión con IA» en la 9.ª pestaña fuera de la vista. Cuando: llega al paso 3 desde el 2.
Entonces: la pestaña se desplaza al centro, y recién ahí se ven el aro y el cartel; el aro viaja del paso 2 al 3.
Se verifica: MANUAL a 375 y 1440 px.
### T11 · Un toque fuera del cartel · BORDE · MEDIA · Cubre: CA5 · D11
Dado: cartel abierto. Cuando: toca el velo, o la acción resaltada, o fuera del cartel.
Entonces: no se cierra, no avanza, la acción de abajo no se activa.
Se verifica: AUTO componente (`onInteractOutside` cancelado) + MANUAL.
### T12 · «Saltar» y Esc guardan el paso, y no vuelve solo · FELIZ · ALTA · Cubre: CA4 · S9 · E12
Dado: cartel en el paso 3. Cuando: toca «Saltar» (otra vez: Esc); luego recarga, y entra desde otro dispositivo o en otra empresa.
Entonces: se cierra con el aviso «Puedes seguirlo desde tu menú › Seguir recorrido.»; `last_step` = id del paso; `dismissed_at` no cambia; nada lo reabre solo.
Se verifica: AUTO unitario (salidas) + MANUAL.
### T13 · Navega por su cuenta a mitad del recorrido · BORDE · MEDIA · Cubre: CA4 · S9
Dado: cartel abierto. Cuando: usa el menú, ⌘K o el botón atrás del navegador.
Entonces: el recorrido se pausa, guarda `last_step` y no persigue a la pantalla nueva.
Se verifica: AUTO componente + MANUAL.
### T14 · El menú: Seguir o Ver · FELIZ · ALTA · Cubre: CA4 · S9 · E14
Dado: usuario con paso guardado; otro que terminó; otro con paso que ya no aplica a su rol; en demo. Cuando: abre el menú de la cuenta.
Entonces: «Seguir recorrido · 3 de 5» y abre en ese paso; «Ver recorrido» desde el paso 1 en los otros dos; oculto en demo y sin empresa; si «No mostrar más» está activo, abrirlo no lo desactiva.
Se verifica: AUTO unitario (etiqueta y paso por rol) + MANUAL.
### T15 · «Terminar» · FELIZ · ALTA · Cubre: CA4 · S9 · E4 · E11
Dado: último paso, botón «Terminar». Cuando: lo toca.
Entonces: cierra, `last_step = null`, `dismissed_at` intacto, aviso «Puedes volver a verlo desde tu menú › Ver recorrido.» y queda en `/inbox`; después el menú dice «Ver recorrido» y reinicia en el paso 1.
Se verifica: AUTO unitario + MANUAL.
### T16 · «No mostrar más», en todos los dispositivos · FELIZ · ALTA · Cubre: CA3 · D12 · E13 · S9
Dado: usuario con recorrido en curso. Cuando: toca «No mostrar más»; luego entra desde otro dispositivo; en otro caso falla el guardado.
Entonces: se cierra con su aviso, `dismissed_at` puesto y `last_step = null`; en el otro dispositivo no arranca; con la falla, aviso con `errorText()` y el cartel sigue; «Ver recorrido» del menú sí lo abre.
Se verifica: AUTO unitario + PGlite (misma cuenta) + MANUAL con dos dispositivos.
### T17 · Atajos de Sugerencias con el cartel abierto · DOMINIO · ALTA · Cubre: CA5 · D11 · regresión
Dado: cartel del paso 4 sobre la cola, con un ítem seleccionado. Cuando: aprieta ↵, E o H.
Entonces: no se confirma, ni se envía, ni se pospone nada; al cerrar el recorrido, los atajos funcionan como antes.
Se verifica: AUTO componente + MANUAL.
### T18 · 375 px · FELIZ · MEDIA · Cubre: CA5 · E8
Dado: celular a 375 px. Cuando: recorre los pasos.
Entonces: cartel de ancho completo menos 32 px, nunca sobre la barra inferior, botones de 44 px, paso 5 sin «con ⌘J», la flecha sigue al ancla.
Se verifica: MANUAL a 375 px.
### T19 · Tema oscuro · BORDE · MEDIA · Cubre: CA5 · E9
Dado: tema oscuro. Cuando: se abre el recorrido. Entonces: se ven el velo más denso, el borde firme y el aro claro; todo legible.
Se verifica: MANUAL.
### T20 · Reducir movimiento · BORDE · BAJA · Cubre: CA5 · E10
Dado: `prefers-reduced-motion`. Cuando: avanza de paso. Entonces: sin zoom, sin deslizamiento del aro, sin scroll suave; mismo orden de aparición.
Se verifica: MANUAL.
### T21 · Teclado, foco y lector de pantalla · BORDE · MEDIA · Cubre: CA5 · E2
Dado: usuario con teclado y lector. Cuando: abre, navega con ←/→, Tab, Esc y cierra.
Entonces: foco inicial en «Siguiente», Tab en orden (Saltar, Atrás, Siguiente, No mostrar más), foco atrapado, se anuncia «Paso 2 de 5: …», al cerrar el foco vuelve a `main`.
Se verifica: AUTO componente (foco, `aria-live`) + MANUAL con lector.
### T22 · Cada persona ve sólo su fila · PERMISOS · ALTA · Cubre: S3 · S10
Dado: dos usuarios con fila y la migración 0124. Cuando: uno intenta leer, escribir o pisar la del otro; `anon` intenta cualquier cosa; se aplica dos veces.
Entonces: el otro no ve ni cambia nada; `anon` sin acceso; ni `authenticated` ni `anon` borran; doble aplicación sin error.
Se verifica: AUTO integración (PGlite, `tour-state-migration.pg.test.ts`).
### T23 · Textos · FELIZ · MEDIA · Cubre: CA6
Dado: los cinco pasos y avisos. Cuando: se revisan. Entonces: español neutro con «tú», cuerpo ≤ 90 caracteres, sin voseo.
Se verifica: AUTO unitario (`tour.test.ts`) + MANUAL.
### T24 · F5, atrás y otra pestaña · NAVEGACIÓN · ALTA · Cubre: CA4 · S9
Dado: recorrido recién terminado, saltado o con «No mostrar más», y el mismo enlace en otra pestaña. Cuando: F5, atrás y adelante.
Entonces: no se reabre solo, no hay segunda escritura ni fila fantasma, `last_step` no vuelve; con el recorrido abierto, F5 lo cierra sin reabrir y guarda el paso.
Se verifica: MANUAL; AUTO unitario (guardar es idempotente).
### T25 · Lo que ya andaba sigue andando · REGRESIÓN · MEDIA · Cubre: regresión
Dado: Inicio, Estrategia, Sugerencias, barra lateral, inferior y agente con sus `data-tour`. Cuando: se usan sin recorrido, y con ⌘K, cajón móvil o agente abiertos.
Entonces: nada cambia; el cartel no se abre sobre esos paneles; `demo-tour` igual.
Se verifica: AUTO componente + `npm test` completo.

## Prueba antes del merge
1. Entrá con una cuenta nueva que termina la Puesta en marcha: el recorrido arranca en Inicio (CA1).
2. Entrá con un AE invitado: ve 4 pasos y ninguno de revisión de estrategia (CA1, CA2).
3. Tocá «Saltar», recargá y mirá el menú: dice «Seguir recorrido · X de Y» y no se reabre solo (CA4).
4. Tocá fuera del cartel y apretá ↵, E y H en Sugerencias: no pasa nada (CA5).
5. Terminá el recorrido: aviso, quedás en Sugerencias, el menú dice «Ver recorrido» (CA4).
6. «No mostrar más» y entrá desde el celular: no arranca (CA3).
7. A 375 px, en tema oscuro y con reducir movimiento: cartel completo, sin tapar la barra (CA5).
8. Con el lector y sólo teclado: Esc, flechas y foco (CA5).
9. Con otra cuenta, mirá que no aparezca el recorrido de otro (RLS) y que `npm run lint`, `npx tsc --noEmit`, `npm test` y `npm run build` pasen.
