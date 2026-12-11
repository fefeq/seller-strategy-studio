# O-005 — Una invitación se acepta sólo con el mail verificado

Estado: **spec** (2026-12-11). Carril: **GRANDE** (auth, alta de usuarios, migración de una función `SECURITY
DEFINER`). Hallazgo: `docs/audits/hallazgos.md` O-005 (Oli, 2026-12-10; verificado en código 2026-12-11).

## 1. Problema

`handle_new_user()` (trigger sobre `auth.users`, última definición en
`drizzle/migrations/0002_multitenant_organizations.sql:256-271`) inserta en `org_members` todas las invitaciones
pendientes del mail **en el momento de crear el usuario**, antes de que verifique el mail, y las marca aceptadas.
Con la confirmación de mail prendida (2026-12-11), quien se registra con un mail ajeno no puede entrar sin confirmar,
pero igual:

- queda una fila de `org_members` para una cuenta no verificada (aparece como miembro, cuenta para roles);
- la invitación queda `accepted_at` y se pierde para la persona real;
- si algún día se apaga la confirmación o entra un proveedor que no la exige, el agujero vuelve entero.

`accept_invites()` (mismo archivo, ~:235-252) ya existe para aceptar con sesión; no chequea `email_confirmed_at`.

## 2. Objetivo

Que una invitación sólo se convierta en membresía cuando el mail invitado está verificado, sin que la persona
invitada tenga que hacer nada distinto a hoy (registrarse, confirmar el mail y entrar).

## 3. Decisiones

- **D1 — Autorización** (Marcelo, 2026-12-11): arreglarlo antes de la UAT, con migración aplicada por Lovable con
  control antes y foto después, revisión independiente + Oli. **Claude avisa a Marcelo antes de aplicar la
  migración** (no se aplica sin su sí). Construir y abrir PR sí están autorizados.
- **D2 — Aceptar al verificar** (Claude, propuesta; Sergio decide el mecanismo). `handle_new_user` deja de crear
  membresías y de marcar invitaciones; sólo crea el perfil. La aceptación pasa a ocurrir cuando `email_confirmed_at`
  deja de ser nulo (trigger de UPDATE en `auth.users`, o `accept_invites()` llamado al entrar, que exige mail
  verificado). Usuarios ya creados y confirmados: sin cambio.
- **D3 — Sin tocar datos existentes** (CLAUDE.md). La migración no borra membresías ni invitaciones de producción.
  Si el control previo encuentra membresías de usuarios sin verificar, se reporta a Marcelo; no se borran.
- **D4 — Re-ejecutable, al final del journal, con test en PGlite**, incluyendo: alta sin confirmar → no es miembro y
  la invitación sigue pendiente; confirmar → miembro con el rol invitado y `current_org_id`; usuario confirmado que
  llama a `accept_invites()` → igual que hoy; sin confirmar → nada.

## 4. Criterios de aceptación

- **CA1.** Registrarse con un mail invitado sin confirmarlo no crea `org_members` ni marca la invitación.
- **CA2.** Al confirmar el mail, la persona entra a la empresa con el rol de la invitación, sin pasos nuevos.
- **CA3.** Invitaciones a usuarios que ya existen y están confirmados siguen funcionando como hoy.
- **CA4.** La migración no cambia filas existentes (conteos de `org_members` y `org_invites` iguales antes y después).
- **CA5.** Lint, typecheck, test y build en verde.

## 4b. Datos y seguridad

- Sin tablas ni columnas nuevas: dos `create or replace function` con la misma firma, dueño, `security definer` y
  `search_path`. No modifica ni borra filas (D3, CA4). Detalle en `plan-tecnico.md` (Datos, Permisos [OLI]).
- **Control S4 en producción (2026-12-11, sólo lectura):** `accept_invites` y `handle_new_user` idénticas a 0002
  (md5 `df139d61…` y `12ea7d18…`), dueño `postgres` con lectura de `auth.users`; un solo trigger en `auth.users`
  (`on_auth_user_created`, AFTER INSERT). Q1: 7 membresías, 0 invitaciones (0 pendientes). Q2 = 0 membresías de
  cuentas sin verificar; Q3 = 0. Nada que reportar por D3. Nota para Oli: `handle_new_user` tiene EXECUTE para
  `public`/`anon` (función de trigger; no se toca en esta spec).

## 4c. Fuera de alcance

Cuentas sin verificar creadas con un mail ajeno que bloquean el alta de la persona real (S7); cambiar la
configuración de Auth de Lovable; borrar membresías o invitaciones existentes.

## 4d. Riesgos y vuelta atrás

- Si `accept_invites` deja de aceptar a alguien que debería entrar (por ejemplo, un proveedor que no marca
  `email_confirmed_at`), esa persona no ve la empresa hasta verificar: se detecta en la prueba manual (alta invitada,
  confirmar, entrar).
- Vuelta atrás: migración nueva que repone los cuerpos de 0002 (reabre el agujero; sólo si se rompe el alta).

## 5. Validación

Pendiente: Sergio (mecanismo y plan técnico), build, revisión independiente + Oli, control previo, sí de Marcelo,
aplicación por Lovable y foto.

## Revisión de Sergio

Sergio: LISTA CON CONDICIONES · 2026-12-11 · Plan: `specs/o-005-invitaciones/plan-tecnico.md` · D2 decidido: `accept_invites()` exige mail verificado, sin trigger nuevo.
- **S1 (CONDICIÓN).** `handle_new_user()` sólo inserta el perfil. `accept_invites()` lee email y `email_confirmed_at` de `auth.users` por `auth.uid()` (no del JWT) y devuelve 0 sin escribir si falta alguno. Sin triggers nuevos en `auth.users`.
- **S2 (CONDICIÓN).** Migración 0128 (o la siguiente libre) al final del journal, sólo `create or replace` con la misma firma, `security definer`, `search_path = public` y dueño; repite `revoke all ... from public, anon` + `grant execute ... to authenticated` de `accept_invites`; no toca grants de `handle_new_user` ni el trigger.
- **S3 (CONDICIÓN).** Test PGlite con los casos del plan (CA1-CA3, idempotencia, mayúsculas, sin sesión, `anon` sin `EXECUTE`) y la migración aplicada dos veces; `auth.users`/`auth.jwt()` se simulan sin cambiar `build()` del harness.
- **S4 (CONDICIÓN, previa al build; cumplida 2026-12-11, ver §4b).** Antes de escribir la migración, Q4 y Q5 en producción (sólo lectura): si `prosrc` difiere de 0002, si el dueño no lee `auth.users` o hay otro trigger en `auth.users`, se frena y se re-planifica.
- **S5 (CONDICIÓN).** Control previo Q1-Q5 → aviso y sí de Marcelo → foto con Q1-Q3 idénticos (CA4), Q4 con mismo dueño/acl y md5 nuevo, versión registrada. Q2/Q3 > 0 se reporta (D3), no se borra.
- **S6 (CONDICIÓN de la spec, cumplida en §4b–4d).** Faltan «Datos y seguridad», «Fuera de alcance» y «Riesgos y vuelta atrás»; las escribe el orquestador con Marcelo antes del build (insumos en el plan: Datos, Permisos, vuelta atrás).
- **S7 (NOTA, para Oli).** Una cuenta sin verificar creada con un mail ajeno sigue bloqueando el alta de la persona real; queda fuera de alcance.
- Docs: actualizar `docs/BASE-DE-DATOS.md:134-135`. ADR: no hace falta.

## Build

Construido 2026-12-11 en `fix/o-005-invitaciones` (Sonnet). Cumple S1–S3; S4 ya estaba hecha (§4b); S5 queda para después del PR.
- **Migración** `drizzle/migrations/0128_invites_require_verified_email.sql` (idx 126 del journal, al final): `handle_new_user()` sólo crea el perfil; `accept_invites()` lee email y `email_confirmed_at` de `auth.users` por `auth.uid()` (líneas 24-27 del SQL) y devuelve 0 sin escribir si falta alguno; repite `revoke … from public, anon` + `grant execute … to authenticated`. Sin trigger, tabla, columna ni fila nueva.
- **Tests** `src/test/o-005-invites.test.ts` (13, PGlite; `auth.users` y `auth.jwt()` simulados en el test, `build()` intacto): CA1, CA2, CA3, CA4 (migración aplicada dos veces sin cambiar filas), idempotencia, Google ya verificado, varias invitaciones (la más vieja = empresa actual), mayúsculas, sin sesión / sin invitación / sesión sin fila en `auth.users`, JWT con mail falsificado, `anon` sin `EXECUTE`, `security definer` + `search_path`. Primero en rojo (9 de 13) con la migración vacía.
- **Docs** `docs/BASE-DE-DATOS.md` (tabla de funciones). Código de la app sin cambios.
- **Chequeos:** lint 0 errores (57 warnings previos), `tsc --noEmit`, `npm test` (548 archivos, 7815 tests) y `npm run build` en verde.
- **Pendiente (S5, D1):** control previo Q1–Q5, aviso y sí de Marcelo, aplicación por Lovable, foto posterior, prueba manual (alta invitada, confirmar, entrar).
