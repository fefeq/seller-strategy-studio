# Plan técnico — o-005-invitaciones
Revisado: 2026-12-11 · Spec: `specs/o-005-invitaciones/spec.md` · Respeta: D1, D3, D4 · Decide: D2 · Condiciones: S1..S6 (spec, «Revisión de Sergio»)

## Mecanismo (D2): `accept_invites()` exige mail verificado; sin trigger nuevo
- `handle_new_user()` sólo crea el perfil (como 0000 sin `user_roles`): ni `org_members`, ni `accepted_at`, ni `current_org_id`.
- `accept_invites()` toma email y `email_confirmed_at` de `auth.users` por `auth.uid()` (no del JWT); si no hay usuario,
  email o confirmación → devuelve 0 sin tocar nada. Con mail verificado, hace exactamente lo de hoy.
- Por qué alcanza: `meQuery` (`src/hooks/use-me.ts:56`) llama `accept_invites` antes de leer membresías y el layout de
  `/_authenticated` usa `useMe`: al confirmar y entrar, la persona queda miembro sin pasos nuevos (CA2). Google llega
  confirmado → entra igual. Usuario existente confirmado → igual que hoy (CA3). Idempotente: aceptadas no se repiten y
  `on conflict do nothing`.

## Cómo encaja en lo que ya existe
- Migración nueva `0128_invites_require_verified_email.sql` (siguiente libre; si se sigue la marca `_comment`, la 0129).
- Código de la app: sin cambios (mismo nombre, sin argumentos, devuelve `int`; `types.ts` no cambia). Docs:
  `docs/BASE-DE-DATOS.md:134-135`.
- NO se toca: el trigger `on_auth_user_created`, `use-me.ts`, `demo-mode.ts`, RLS de `org_invites`/`org_members`, grants
  existentes, nada de la lista NUNCA.

## Datos
- Sin tablas ni columnas. Dos `create or replace function` (re-ejecutable). No modifica ni borra filas (D3, CA4).
- Efecto: una invitación pendiente de una cuenta sin verificar queda pendiente hasta que verifique y entre.
- Vuelta atrás: migración nueva que repone los cuerpos de 0002 (reabre el agujero; sólo si se rompe el alta).

## Permisos [OLI]
- Ambas siguen `security definer set search_path = public`, mismo dueño. `accept_invites`: repetir `revoke all ... from
  public, anon` + `grant execute ... to authenticated` (igual a 0002). `handle_new_user`: no se tocan sus grants.
- El dueño (normalmente `postgres`) debe leer `auth.users` (Q4). Ningún objeto nuevo → ningún `GRANT` nuevo; `anon`: nada.

## Tests PGlite — `src/test/o-005-invites.test.ts`
- El harness no tiene `auth.users` ni `auth.jwt()`: el test (o un `buildAuth(db)` aditivo en `pg-harness.ts`, sin tocar
  `build()`) crea `auth.users(id, email, email_confirmed_at, raw_user_meta_data)`, `auth.jwt()` desde
  `request.jwt.claims`, `profiles.email`, `org_invites` + índice de 0002, el trigger y aplica 0002§8-9 y luego 0128 dos veces.
- Casos: alta sin confirmar → perfil sí, miembro no, invitación pendiente (CA1); `accept_invites` sin confirmar → 0;
  confirmar + `accept_invites` → rol de la invitación, `current_org_id` = invitación más vieja, `accepted_at` (CA2);
  alta ya confirmada (Google) → idem tras `accept_invites`; existente confirmado con empresa → se suma sin cambiar su
  `current_org_id` (CA3); segunda llamada → 0 sin duplicados; mail en mayúsculas; sin sesión → 0; `anon` sin `EXECUTE`.

## Control previo y foto posterior (sólo lectura, sin mails ni ids)
- Q1 `select (select count(*) from org_members) m, (select count(*) from org_invites) i, (select count(*) from
  org_invites where accepted_at is null) p;`
- Q2 `select count(*) memberships, count(distinct m.user_id) users, count(distinct m.org_id) orgs from org_members m
  join auth.users u on u.id = m.user_id where u.email_confirmed_at is null;`
- Q3 `select count(*) from org_invites i join auth.users u on lower(u.email) = lower(i.email) where i.accepted_at is not
  null and u.email_confirmed_at is null;`
- Q4 `select proname, pg_get_userbyid(proowner) owner, prosecdef, proconfig, proacl::text, md5(prosrc),
  has_table_privilege(proowner, 'auth.users', 'select') from pg_proc where pronamespace = 'public'::regnamespace and
  proname in ('accept_invites','handle_new_user');`
- Q5 `select tgname, tgenabled, pg_get_triggerdef(oid) from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal;`
- Previo: Q2/Q3 > 0 → se reporta a Marcelo (D3), no frena. Q4 con `prosrc` distinto de 0002 o sin lectura de
  `auth.users`, o Q5 con otro trigger → frena. Foto: Q1-Q3 idénticos, Q4 mismo dueño/secdef/config/acl con md5 nuevo,
  Q5 idéntico, versión registrada en `supabase_migrations.schema_migrations`.

## Orden de ejecución
1. Q4 + Q5 de lectura antes de escribir la migración (detecta drift de prod contra 0002).
2. Migración + test PGlite + docs; lint/typecheck/test/build.  3. PR → revisión independiente + Oli.
4. Q1-Q5 previo → aviso y sí de Marcelo (D1) → Lovable aplica → foto. 5. Prueba manual: alta invitada, confirmar, entrar.

## Lo que descarté
- Trigger `AFTER UPDATE OF email_confirmed_at` en `auth.users` (o ambos): si falla rompe la confirmación de todos y la
  app ya acepta al entrar; «ambos» duplica la lógica.
- Seguir usando el email del JWT en `accept_invites`: la fuente verificada es `auth.users`.
- Borrar o desmarcar membresías de cuentas sin verificar: lo prohíbe D3.
