# Recorrido guiado de la plataforma

Estado: borrador (2026-12-11). Carril GRANDE (tabla nueva con RLS, reclasificado por Sergio). Pedido de Marcelo el 2026-12-11.

## 1. Problema

En poco tiempo entraron onboarding v2, la cola única («Sugerencias») y cambios en Inicio, Estrategia y el agente. Un
founder o equipo de 2 a 5 personas sin formación comercial (ver `docs/discovery/competencia/03-segmento.md`) no sabe
qué puede hacer en cada pantalla ni para qué sirve cada acción.

## 2. Objetivo

Un recorrido de pasos guiados: un cartel (coachmark) anclado sobre cada acción clave, con «Siguiente», «Atrás»,
«Saltar» y «No mostrar más». El usuario lo puede revisar a su ritmo y volver a abrirlo cuando quiera.

## 3. Lo que ya existe (paso 0)

- `src/components/demo-tour.tsx`: tour de 4 pasos en modal, sólo para el modo demo local (inerte en producción),
  recordado en `localStorage`. No sirve como base de producto: no ancla sobre acciones ni recuerda por cuenta.

## 4. Decisiones

- **D1 (Marcelo, 2026-12-11).** «No mostrar más» se recuerda **por cuenta** (sigue al usuario en cualquier
  dispositivo). Requiere una migración chica (un campo o tabla de preferencias por usuario); Marcelo la autoriza en
  esta decisión. Va por Lovable con control antes y foto después.
- **D2 (Marcelo, 2026-12-11).** Se construye **ya, en paralelo** a la UAT de cola y onboarding. Si la UAT cambia
  pantallas, se retocan los carteles.
- **D3 (técnica).** Sin dependencia nueva: carteles con los componentes que ya usa el repo (Radix/shadcn Popover),
  anclados por un atributo estable (`data-tour="…"`) en cada acción. Si el plan técnico encuentra que hace falta una
  librería, se pregunta antes.
- **D4.** Aparece solo la primera vez que el usuario entra después de terminar la Puesta en marcha; nunca encima de
  la Puesta en marcha. Se puede volver a abrir desde el menú de ayuda o de la cuenta.
- **D5.** Los pasos dependen del rol (D19 de la cola): a un AE o SDR no se le muestra cómo aceptar cambios de
  estrategia.
- **D6.** Recordar también hasta qué paso llegó, para retomar si cerró a la mitad («Saltar» ≠ «No mostrar más»).
- **D7 (Marcelo, 2026-12-11).** Plan técnico aprobado: tabla nueva `user_tour_state`, una fila por persona.
- **D8 (Marcelo, 2026-12-11).** A un invitado que nunca hizo la Puesta en marcha (AE, SDR…) el recorrido le arranca solo en su primera entrada, con los pasos de su rol.
- **D9 (Marcelo, 2026-12-11, U1 camino B).** Tras «Saltar» el recorrido nunca se reabre solo; el menú de la cuenta dice «Seguir recorrido · X de Y» y reabre donde quedó (CA4 cambia: el menú retoma, no reinicia; al terminar, «Ver recorrido» reinicia).
- **D10 (Marcelo, 2026-12-11, U3).** El cierre es un aviso («Puedes volver a verlo desde tu menú»), no un paso anclado al menú.
- **D11 (Marcelo, 2026-12-11, U2).** Un clic fuera del cartel no lo cierra; sólo Saltar, No mostrar más, Esc o Terminar.
- **D12 (Marcelo, 2026-12-11, Varo).** «No mostrar más» se queda en el cartel, discreto (como en `diseno.md` «Visual»).
- **D14 (Marcelo, 2026-12-11, Sergio).** Un Owner **invitado** (no creó la empresa) se trata como cualquier invitado
  (D8): le arranca en su primera entrada. Sólo el Owner que creó la empresa espera a terminar su Puesta en marcha (S5).
  Manda sobre el plan técnico v2, que asumía lo contrario.
- **D15 (Marcelo, 2026-12-11) · modo desatendido sólo para esta spec, hasta dejarla lista para UAT.** Autoriza sin
  preguntar: construir en worker, rondas de corrección, mergear el PR con revisión independiente + Oli aprobadas y
  chequeos en verde, aplicar 0124 por Lovable (control antes y foto después; si algo sale raro, se frena), pedirle a
  Lovable regenerar `types.ts` y publicar. Cualquier otra acción, o tocar datos existentes, espera a Marcelo.
- **D13 (Marcelo, 2026-12-11, Varo).** El aviso final dice «Puedes volver a verlo desde tu menú › Ver recorrido».

## 5. Criterios de aceptación (borrador, los completa Elisa)

- CA1. Arranca solo, en Inicio, en la primera entrada (sin fila en `user_tour_state`) si: hay empresa, no es demo, no
  está en `/onboarding*`, no tiene la Puesta en marcha a medias y, si creó la empresa (`organizations.created_by`), ya
  la terminó. Un invitado (cualquier rol, también Owner) sin Puesta en marcha arranca igual (D8, D14).
- CA1b (técnica, 2026-12-11). «Navegar por su cuenta» = cualquier cambio de ruta que no dispare el recorrido (barra,
  menú, ⌘K, atrás): pausa y guarda `last_step`.
- CA2. Cada paso apunta a una acción visible; si la acción no está en pantalla (rol, datos vacíos), el paso se salta.
- CA3. «No mostrar más» lo apaga en todos los dispositivos de esa cuenta.
- CA4. «Saltar» lo cierra y guarda el paso; nunca se reabre solo; el menú de la cuenta dice «Seguir recorrido · X de
  Y» y retoma donde quedó. Tras «Terminar» (limpia el paso guardado), «Ver recorrido» reinicia desde el principio (D9).
- CA5. Funciona a 375 y 1440 px, con teclado (Esc cierra, flechas navegan) y lector de pantalla.
- CA6. Textos en español neutro con «tú», breves (título + una o dos líneas).

## 6. Datos y seguridad

Una preferencia por usuario (visto, apagado, último paso). RLS: cada usuario lee y escribe sólo la suya. Sin datos
de clientes.

## 6b. Permisos

Tabla `user_tour_state` (plan técnico): cada persona lee y escribe sólo su fila (`user_id = auth.uid()`); sin acceso
de `anon`; ningún rol ve la fila de otro. Revisa Oli antes del merge.

## 6c. Riesgos y vuelta atrás

- Si la tabla no existe o falla la lectura, el recorrido no aparece y la pantalla sigue igual (falla cerrado).
- Vuelta atrás: quitar el montaje en `_authenticated/route.tsx`; la tabla puede quedar sin uso.
- Un ancla que no aparece (rol, datos vacíos, 375 px) salta el paso, nunca deja un cartel suelto.

## 6d. Fuera de alcance

Tours distintos por pantalla, videos, checklist de activación, analítica de pasos y textos editables por el Owner.

## 7. Siguiente

Sergio (plan técnico) → patrones (DESIGN.md §8; Mobbin si no lo cubre) → Maga (qué pasos y en qué orden) → Varo
(visual del cartel) → Elisa (escenarios) → build en worker → revisión + Oli (migración) → merge → Lovable → publicar.

## Revisión de Sergio

Sergio: LISTA CON CONDICIONES · 2026-12-11 (v2, tras D7–D13) · Plan: `specs/recorrido-guiado/plan-tecnico.md`

S1 y S2 resueltos (carril GRANDE, D7; §6c y §6d escritos). Siguen S3, S4 (ahora 0124), S6 y S7; S5 se precisa en S8.

- **S8 CONDICIÓN (arranque, D4 + D8 sin romper S5):** arranca solo si `seen_at` y `dismissed_at` son nulos, hay
  empresa, no es demo, fuera de `/onboarding*`, y: Owner sólo con `onboardingDone`; otro rol, si no tiene sesión de
  Puesta en marcha en la empresa actual o la terminó (si la empezó y no la terminó, espera). Un error al leer la
  sesión o el estado = no arranca (no se reusa `useOnboarding`, que convierte el error en «sin sesión»). Test en `tour.test.ts`.
- **S9 CONDICIÓN (salidas, D9–D13):** al arrancar se marca `seen_at`; Saltar/Esc/navegar guardan `last_step` y nada
  lo reabre solo; Terminar pone `last_step = null` sin tocar `dismissed_at`; No mostrar más pone `dismissed_at` y
  `last_step = null`; clic fuera no hace nada. El menú muestra «Seguir recorrido · X de Y» sólo con un `last_step`
  válido para el rol actual; si no, «Ver recorrido» desde el paso 1.
- **S10 CONDICIÓN:** migración `0124_user_tour_state` (la 0123 está ocupada) o la siguiente libre, al final del
  journal. Los cambios en `ui/popover.tsx` y `styles.css` se limitan a exportar `PopoverArrow` y sumar `--scrim`.
- **S11 CONDICIÓN (Elisa):** CA1 quedó desfasado respecto de D8; antes del build suma al invitado sin Puesta en
  marcha y el caso «la empezó y no la terminó → no arranca». CA4 ya refleja D9.
- **S12 NOTA:** quien ya usa Nokko no tiene fila y lo verá una vez en su próxima entrada (coherente con §1).

Historial v1:

- **S1 BLOQUEANTE (carril):** la feature crea una tabla con RLS y GRANT: va por carril GRANDE, no MEDIANO. Se
  resuelve reclasificando y con el OK de Marcelo al plan técnico; no hace falta ADR (copia el patrón de 0106).
- **S2 BLOQUEANTE:** faltan «Fuera de alcance» y «Riesgos y vuelta atrás». Vuelta atrás mínima: revert del PR +
  `DROP TABLE public.user_tour_state`, sin pérdida de datos de negocio. Fuera de alcance sugerido: tours por pantalla
  más allá de los pasos de Maga, analítica del recorrido, versionado que vuelva a mostrarlo cuando cambien los pasos.
- **S3 CONDICIÓN:** §6 suma «Permisos»: tabla `user_tour_state` con RLS por `user_id = auth.uid()` (SELECT, INSERT,
  UPDATE); `REVOKE ALL … FROM PUBLIC, anon, authenticated`; `GRANT SELECT, INSERT, UPDATE` a `authenticated`;
  `GRANT SELECT, INSERT, UPDATE, DELETE` a `service_role`; `anon` nada. Test PGlite lo prueba.
- **S4 CONDICIÓN:** migración después de la 0122 (PR #211), re-ejecutable, al final del journal; el código no rompe
  si la tabla todavía no existe en producción (no arranca solo).
- **S5 CONDICIÓN:** el recorrido nunca arranca solo en `/onboarding*`, sin empresa, en modo demo ni antes de
  `onboardingDone`; se monta en `_authenticated/route.tsx`, nunca en `__root.tsx`.
- **S6 CONDICIÓN:** el filtro por rol reusa `canApplyChange` / `canDecideApprovals` / `canUseAdvisor`; un paso sin
  ancla visible en 2 s se salta (CA2), también a 375 px.
- **S7 NOTA:** `last_step` guarda el id del paso, no el índice; «Ver recorrido» reinicia sin borrar «No mostrar más».

## Validación

Maga: flujo propuesto · 5 pasos (antes 4) · 2026-12-11
Varo: diseno.md · 14 estados · 2026-12-11
Sergio: LISTA CON CONDICIONES · 2026-12-11 · S3, S4, S6–S11 (ver «Revisión de Sergio»)
Elisa: escenarios.md · 25 escenarios (ALTA 15) · 2026-12-11

### Build (2026-12-11, rama `feat/recorrido-guiado`)

- Hecho: migración `0124_user_tour_state` (idx 122) con test PGlite; reglas en `src/lib/tour.ts`; acceso en
  `src/lib/tour-state.ts` (tabla tipada ahí hasta regenerar `types.ts`); `src/hooks/use-tour-state.ts`;
  `src/components/tour/`; anclas `data-tour`; ítem del menú de la cuenta; `PopoverArrow` y `--scrim`.
- Chequeos en verde: lint (0 errores), `tsc`, test y build.
- Automáticos cubiertos: T1–T9, T11–T17, T21–T25.
- Smoke en navegador real (modo demo local forzado sólo para la prueba, sin commitear), 1440 claro y 375 oscuro:
  arranque, 5 pasos, clic afuera inerte, aviso final, menú, cajón móvil y Esc. No reemplaza la prueba manual.
- Pendiente: manuales T10, T18–T20 y «Prueba antes del merge» de `escenarios.md`; revisión de Oli; aplicar la 0124 por
  Lovable (foto antes y después) y regenerar `types.ts`.
- Desvíos para confirmar: el cuerpo del paso 3 pasó a «Pide una revisión con IA. Lo que proponga llega a Sugerencias y
  sólo se aplica si aceptas.» (el de `diseno.md` tenía 95 caracteres y T23 pide 90 como máximo). El arranque solo
  ocurre estando en Inicio (CA1); desde otra pantalla espera a que la persona pase por Inicio.

### Ronda 2 (2026-12-11)

Revisión independiente: APROBADO CON MENORES · Oli: APROBADO. Aceptados el texto del paso 3 y el arranque sólo en
Inicio. Corregido, con test:

- O1 (dentro de la 0124, sin aplicar): `last_step` de 64 caracteres como máximo; `updated_at` lo pone la base
  (default y trigger `user_tour_state_updated_at`); el cliente ya no lo manda.
- Doble salida: con «Saltar», «Terminar» o «No mostrar más» en curso, ninguna otra salida escribe ni avisa.
- `seen_at` se escribe justo antes de la primera tarjeta; si falla, no se muestra; si la persona ya se fue, se
  deshace. Salir antes de ver una tarjeta no guarda paso ni avisa.
- El estado no se relee al recuperar el foco y una lectura en curso no pisa un guardado.
- Teclas: sólo se capturan con la tarjeta visible y nunca en un campo de texto. Cambia lo que cubría T17: entre
  pantallas (hasta 2 s) los atajos de Sugerencias vuelven a responder; toda decisión conserva su ventana de deshacer.
- El anuncio `aria-live` vive dentro de la tarjeta.

### Cierre (2026-12-11, modo desatendido D15)

- Verificación de la ronda 2: APROBADO. Nota aceptada: mientras se busca el ancla (hasta 2 s, sin tarjeta) Esc no
  hace nada, porque no hay cartel que cerrar. S9 se lee con la ronda 2: `seen_at` se marca justo antes de la primera
  tarjeta y salir antes de verla no guarda paso.
- PR #221 mergeado (`f605ef67`). Control antes: tabla inexistente, migraciones 126/125. Lovable aplicó 0124 con 0125
  de comentario y regeneró `types.ts` (`258ebf4c`). Foto después: RLS activo, 3 políticas propias
  (`user_id = auth.uid()`), `authenticated` = INSERT, SELECT, UPDATE, sin anon ni PUBLIC, CHECK de largo, pkey, fkey,
  trigger `user_tour_state_updated_at`, 0 filas, migraciones 128/127.
- PR #222: tras regenerar tipos, se catalogaron las columnas nuevas (`field-catalog.ts`) y el test del journal pasó a
  exigir «0124 justo después de 0123» en lugar de «última». Main en verde (7574 tests).
- Publicado: nokko.ai sirve `index-RYnBleFV.js` con el recorrido.
- Falta: prueba manual de Marcelo (T10, T18–T20 y «Prueba antes del merge» de `escenarios.md`).
