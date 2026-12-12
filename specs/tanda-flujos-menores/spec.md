# Tanda de flujos menores — los 🔵 de la auditoría de flujos

Estado: **spec** (2026-12-12). Carril: **MEDIANO** (cambios de UI y texto en flujos existentes; sin migración, sin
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

## Validación

Pendiente: build, revisión independiente, merge, publicar, prueba manual.
