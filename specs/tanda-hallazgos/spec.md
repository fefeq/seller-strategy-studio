# Tanda de hallazgos medianos (O-002, O-004, M-004, P-016, P-010)

Estado: **spec** (2026-12-11). Carril: **CHICO** por hallazgo, en una rama y un PR (cinco arreglos acotados, sin
migración). Origen: verificación de los 🟡 abiertos contra el código (2026-12-11) y prioridad de Marcelo.

## Decisiones

- **D1 — Modo desatendido** (Marcelo, 2026-12-11): construir, revisión independiente + Oli (O-002 y O-004 son de
  seguridad), mergear y publicar en Lovable. **Sin migración:** si aparece una, se frena. Vale sólo para esta spec.
- **D2 — Sin cambios de producto fuera de lo que dice cada punto.** Textos de UI en español neutro con «tú».

## Qué cambia (mini-spec por hallazgo)

- **O-002 · Telegram de ex miembros.** QUÉ: las sugerencias urgentes y el digest por Telegram sólo van a quien hoy es
  miembro de esa empresa (`org_members`), no a quien la tiene como `current_org_id`. DÓNDE:
  `src/routes/api/public/jobs/proactive.ts:205-290`. BIEN: test con un ex miembro que tiene `current_org_id` y
  Telegram vinculado → no recibe nada; un miembro sigue recibiendo.
- **O-004 · Lectura de webs internas (SSRF).** QUÉ: el plan B de lectura de webs no lee hosts internos ni sigue
  redirecciones a ellos: resolver el host y rechazar direcciones privadas, loopback, link-local y metadata (IPv4 e
  IPv6), seguir redirecciones a mano con tope y validar cada salto; sólo http/https. DÓNDE:
  `src/lib/setup-extract.server.ts:7-55`. BIEN: tests con `localhost`, `127.0.0.1`, `169.254.169.254`, `10.x`,
  `[::1]`, un host público que redirige a uno interno y uno decimal/hex (`2130706433`) → rechazados; una web pública
  sigue funcionando. Sin dependencias nuevas.
- **M-004 · Onboarding del Owner a un AE.** QUÉ: la tarjeta «Primeros pasos» de Inicio (onboarding del Owner) no se
  muestra a quien no puede hacer esos pasos (AE, SDR y demás roles sin permiso de estrategia); ellos ven su Inicio
  normal. DÓNDE: `src/components/home/guide-card.tsx:52-61`, `src/lib/guide.ts`. BIEN: test por rol (Owner la ve,
  AE no).
- **P-016 · Carga de leads escondida.** QUÉ: en Leads, «Importar CSV» (o «Subir leads») visible en la cabecera y en el
  estado vacío, que lleva a la entrada de leads que ya existe; «Ajustes de leads» queda como está. DÓNDE:
  `src/routes/_authenticated/leads.index.tsx:182-191,294-301`. BIEN: el vacío ofrece subir CSV en un clic.
- **P-010 · Reparto sin confirmar.** QUÉ: antes de aprobar el reparto, `askConfirm` con el recuento de lo que se
  mueve («Vas a reasignar N cuentas, M deals y K leads de otras personas») con los números calculados antes, no
  después. El deshacer queda fuera (sería una RPC). DÓNDE: `src/routes/_authenticated/accounts.assignment.tsx:275-310`.
  BIEN: test de que sin confirmar no se mueve nada y el recuento coincide con lo que se aplica.

## Criterios de aceptación

- **CA1.** Cada punto tiene su test (el de O-004 primero en rojo).
- **CA2.** `npm run lint` (0 errores), `npx tsc --noEmit`, `npm test` y `npm run build` en verde.
- **CA3.** Sin migraciones, sin dependencias nuevas, sin tocar archivos protegidos (CLAUDE.md §6).

## Fuera de alcance

Deshacer el reparto (P-010), O-005 (spec aparte: `specs/o-005-invitaciones/`), el resto de los 🟡.
