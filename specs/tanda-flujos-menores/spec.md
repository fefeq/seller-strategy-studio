# Tanda de flujos menores — los 🔵 de la auditoría de flujos

Estado: **build hecho, pendiente de revisión y merge** (2026-12-12). Carril: **MEDIANO** (cambios de UI y texto en flujos existentes; sin migración, sin
RLS, sin dependencias). Origen: `docs/audits/flujos-2026-12.md` §4 = `docs/audits/hallazgos.md` P-051..P-061.

## Decisiones

- **D1 — Desatendido** (Marcelo, 2026-12-12: «armá la tanda de los 11 menores»): construir, revisión
  independiente, mergear y publicar en Lovable, igual que `specs/tanda-flujos/`. Vale sólo para esta spec.
- **D2 — P-052 queda fuera.** «Ir al inicio» del 404 y del error raíz vive en `__root.tsx`
  (`notFoundComponent`/`errorComponent`) y `src/lib/error-page.ts`: archivos protegidos (NUNCA). Sigue abierto hasta
  que Marcelo decida.
- **D3 — Patrones existentes** (como `tanda-flujos` D2): `IconText`, `askConfirm`, `errorText`, `ScreenState`/skeleton,
  `ASK_OWNER`; textos en español neutro con «tú», verbo + objeto (DESIGN §10).
- **D4 — Sin tocar sesión ni auth.** P-053 sólo agrega una acción al toast; si `/auth` ya acepta un `next` se usa,
  si no, va a `/auth` a secas (no se agrega lógica de redirección). P-059 sólo avisa y lee el `error` del RPC; no
  cambia `accept_invites` ni la empresa actual por su cuenta. P-060 cambia sólo la lista del menú, no el guard de
  `/_authenticated`.

## Criterios de aceptación

- **CA1 (P-051).** Los CTAs a `/setup` apuntan directo a `/onboarding/completar`; `/setup` sigue redirigiendo.
- **CA2 (P-053).** El toast de sesión vencida tiene la acción «Entrar».
- **CA3 (P-054).** Los errores de Drive y Apify dicen «en Conexiones».
- **CA4 (P-055).** Una tarea sin cuenta ni enlace en «Hoy» se puede abrir (o mandar al agente) y marcar como hecha.
- **CA5 (P-056).** Reparto sin rol: enlace «Volver a Cuentas» y «Pídeselo al Owner o al Sales Leader».
- **CA6 (P-057).** Las acciones de Sugerencias › Equipo llevan texto: «Hecha», «Descartar», «+3 días», «Abrir».
- **CA7 (P-058).** La acción del agente o MCP usa verbo + objeto en vez de «Confirmar» / «Cancelar».
- **CA8 (P-059).** Al aceptar una invitación se avisa «Te uniste a X como Rol» con «Ir a X»; un error del RPC se
  muestra con `errorText`.
- **CA9 (P-060).** `/connect` aparece en el menú «Más».
- **CA10 (P-061).** La puesta en marcha muestra skeleton mientras carga, sin dibujar el paso 1 antes del guardado.
- **CA11.** Lint, tsc, test y build en verde; test por CA automatizable, visto en rojo primero.

## Fuera de alcance

P-052 (D2); los ya registrados que la auditoría confirmó (M-005, M-006, V-002, R-001, R-003, M-003); `emailRedirectTo`.

## Build

Rama `fix/tanda-flujos-menores` desde `fefeq/main`; un commit por hallazgo, test escrito antes y visto en rojo.
Sin migración, sin dependencias, sin tocar archivos protegidos ni sesión/auth (D4). Lint (0 errores), `tsc`, test
(8025 en verde, 25 nuevos) y build en verde.

| CA   | Hallazgo | Qué se hizo                                                                                                                                                                                                                           | Dónde                                                                                                                |
| ---- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| CA1  | P-051    | Los tres CTAs van a `/onboarding/completar`; la píldora del menú se llama «Completar tu estrategia x/y». `/setup` sigue redirigiendo.                                                                                                 | `home-card.tsx:67`, `pipeline.tsx:333`, `_authenticated/route.tsx:510` · test `src/lib/flujos-menores-links.test.ts` |
| CA2  | P-053    | `toast.error` se envuelve una vez en el host del Toaster: el mensaje de sesión vencida (`SESSION_EXPIRED_TEXT`) lleva la acción «Entrar» → `/auth?next=<ruta actual>` (`/auth` ya valida `next`). Cubre los ~213 sitios sin tocarlos. | `src/lib/session-toast.ts`, `components/ui/sonner.tsx:8`, `errors.ts` · test `session-toast.test.ts`                 |
| CA3  | P-054    | «en Conexiones» en los cuatro textos de Drive y Apify.                                                                                                                                                                                | `drive.ts`, `google-drive.ts`, `apify.ts`, `apify-gateway.ts`                                                        |
| CA4  | P-055    | Una tarea sin cuenta ni enlace en «Hoy» ofrece «Pedir al agente» (abre el agente con la tarea) y «Marcar como hecha» (`tasks.done = true`, con RLS de miembro).                                                                       | `home/today-inbox.tsx:162-195` · test `today-inbox-task.test.tsx`                                                    |
| CA5  | P-056    | Reparto sin rol: «Volver a Cuentas» y «Pídeselo al Owner o al Sales Leader».                                                                                                                                                          | `accounts.assignment.tsx:344-356`                                                                                    |
| CA6  | P-057    | Acciones de Sugerencias › Equipo con `IconText`: «Hecha» (o «Aprobar y hacer»), «Descartar», «+3 días», «Abrir».                                                                                                                      | `suggestion-board.tsx:150-225`                                                                                       |
| CA7  | P-058    | La acción del agente o MCP dice «Confirmar acción» / «Descartar acción». «Cancelar todo» del piloto no cambia (fuera de alcance).                                                                                                     | `queue/queue-actions.ts:102-103`                                                                                     |
| CA8  | P-059    | `accept_invites` se lee: error → `errorText` (toast con id fijo); recuento > 0 → «Te uniste a X como Rol» con «Ir a X» (cambia la empresa sólo al pulsar, como el selector). Las n membresías más nuevas son las aceptadas.           | `hooks/use-me.ts:56-110`, `lib/invite-notice.ts` · tests `invite-notice.test.ts`, `use-me-invites.test.ts`           |
| CA9  | P-060    | `/connect` («Conectar asistentes») en el grupo «Más»; `ASSISTANTS_NAV` desaparece y ⌘K no la duplica.                                                                                                                                 | `lib/nav.ts:79-83`, `lib/palette.ts`                                                                                 |
| CA10 | P-061    | Skeleton hasta que responde la sesión guardada; no se dibuja el paso 1.                                                                                                                                                               | `routes/_authenticated/onboarding.tsx:92`                                                                            |

Decisiones menores: el aviso de CA2 no mira formularios con cambios sin guardar (la acción es un clic deliberado y
la sesión ya no sirve); en CA6 el `aria-label` viejo se sustituyó por el texto visible y se actualizaron los dos
nombres en `strategy-screens.test.tsx`; en CA7 se eligió el par «Confirmar acción» / «Descartar acción».

### Prueba manual que queda (Marcelo)

1. Con sesión: pulsar «Completar con IA» (Inicio), «Completar tu estrategia x/y» (menú) y el CTA de Pipeline: abren
   `/onboarding/completar` sin salto.
2. Dejar caducar la sesión (o borrar el token) y provocar un guardado: el toast ofrece «Entrar» y vuelve a la ruta.
3. En Inicio › Hoy, una tarea suelta: «Marcar como hecha» la quita de la lista; «Pedir al agente» abre el agente.
4. Entrar a `/accounts/assignment` como AE/SDR: texto, enlace «Volver a Cuentas».
5. Sugerencias › Equipo (escritorio y móvil): las acciones muestran palabras; una acción del agente muestra
   «Confirmar acción» / «Descartar acción».
6. Aceptar una invitación con una cuenta que ya tiene empresa: aviso «Te uniste a X…» con «Ir a X».
7. Menú › Más: aparece «Conectar asistentes». Recargar `/onboarding` con un paso guardado: skeleton, sin parpadeo del paso 1.

## Validación

Pendiente: revisión independiente, merge, publicar y la prueba manual de arriba.
