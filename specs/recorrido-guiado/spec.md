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
- **D13 (Marcelo, 2026-12-11, Varo).** El aviso final dice «Puedes volver a verlo desde tu menú › Ver recorrido».

## 5. Criterios de aceptación (borrador, los completa Elisa)

- CA1. Primera entrada tras la Puesta en marcha: arranca el recorrido en Inicio.
- CA2. Cada paso apunta a una acción visible; si la acción no está en pantalla (rol, datos vacíos), el paso se salta.
- CA3. «No mostrar más» lo apaga en todos los dispositivos de esa cuenta.
- CA4. «Saltar» lo cierra por ahora y se puede retomar; el menú de ayuda lo reabre desde el principio.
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

Sergio: NO LISTA · 2026-12-11 · Plan: `specs/recorrido-guiado/plan-tecnico.md`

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
