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

## 5. Validación

Pendiente: Sergio (mecanismo y plan técnico), build, revisión independiente + Oli, control previo, sí de Marcelo,
aplicación por Lovable y foto.
