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

## Build

Rama `fix/tanda-hallazgos` (2026-12-11, Claude Code, Opus). Sin migraciones, sin dependencias nuevas, sin tocar
archivos protegidos (CA3). Chequeos (CA2): lint 0 errores (57 warnings previos), `tsc` limpio, 552 archivos /
7888 tests en verde, build en verde. Cada punto con su test escrito antes y visto en rojo (CA1).

- **O-002.** `isMemberOf()` (`src/lib/telegram-roles.ts:59`) consulta `org_members` vigente; el job lo exige antes
  de las urgentes (`src/routes/api/public/jobs/proactive.ts:221`) y del digest (`:288`). Un error de lectura cuenta
  como «no miembro» (falla cerrado). Test: `src/routes/api/public/jobs/-proactive-members.test.ts` (ex miembro con
  `current_org_id` y Telegram → nada; miembro → recibe).
- **O-004.** `safeFetch()` (`src/lib/safe-fetch.server.ts`): sólo http/https, sin credenciales en la URL, nombres
  internos (`localhost`, `.local`, `.internal`, `metadata`) fuera, resolución A/AAAA por DNS sobre HTTPS (sirve en
  Workers, sin dependencia) y rechazo si **alguna** IP es privada, loopback, link-local/metadata, CGNAT, multicast o
  reservada, también en IPv6 (`::1`, `fc00::/7`, `fe80::/10`, IPv4 mapeada, NAT64, 6to4, Teredo); las formas
  decimal/hex/octal llegan normalizadas por el parser WHATWG. Redirecciones a mano (`redirect: "manual"`, tope 5)
  validando cada salto. `fetchSite` lo usa (`src/lib/setup-extract.server.ts:18`). Tests:
  `src/lib/safe-fetch.server.test.ts` y `src/lib/setup-extract-ssrf.test.ts` (rojo con el código anterior en el
  nombre que resuelve a interna y la redirección a metadata).
  **Riesgo residual de DNS rebinding aceptado mientras la app corra en Cloudflare Workers (Oli, 2026-12-11); si sale
  de Workers pasa a 🟡 y hay que fijar la IP validada.** (El `fetch` del runtime vuelve a resolver el nombre.) `src/lib/web-research.ts`
  sigue con su regex, pero sólo arma URLs para Firecrawl (servicio externo): fuera de alcance.
- **M-004.** `onboardingCardFor()` (`src/lib/guide.ts:74`) con `canSeeTeam` (Owner y Sales Leader, la misma regla
  que ya cierra `/onboarding` y sus server functions); `NowCard` lo usa (`src/components/home/guide-card.tsx:53`).
  Sin empresa, cualquiera sigue viendo «Crea tu empresa». Test por rol en `src/lib/guide.test.ts`.
- **P-016.** `UploadLeadsButton` («Subir CSV», `src/components/leads/upload-leads.tsx`) en la cabecera de Leads y
  como acción del vacío; lleva a `/leads/entrada#subir-csv`, la sección existente. «Ajustes de leads» sin cambios.
  Test: `src/components/leads/upload-leads.test.tsx`.
- **P-010.** `approveAssignment()` (`src/lib/assignment-approve.ts`) lee deals y leads de las cuentas marcadas,
  cuenta con las mismas reglas que `apply_account_assignment` y pregunta con `askConfirm` («Vas a reasignar N
  cuentas, M deals y K leads, también los que hoy lleva otra persona. No se puede deshacer desde aquí.») antes de
  llamar a la RPC; si no se puede leer el recuento, no se aplica. Test: `src/lib/assignment-approve.test.ts`.

**Ronda 2 (revisión independiente + Oli, 2026-12-11)**, cada punto con test en rojo primero:

- **P-010:** `loadImpactInput` pagina con `.range` de a 1000 hasta agotar (PostgREST corta en 1000 filas); test con
  1500 deals y 1200 leads donde el recuento coincide con lo que aplica la RPC.
- **O-004 mensajes (Oli O3):** «La web no es válida» sólo para una URL mal escrita; todo rechazo por destino (interna,
  puerto, redirección, no responde, no es texto) dice «No he podido leer esa web. Prueba a pegar el texto.»; si el
  DNS sobre HTTPS falla, vence o vuelve vacío: «No he podido comprobar esa web ahora; prueba de nuevo en un rato.»
  (sigue fallando cerrado).
- **Oli O1:** bloqueados `::ffff:0:0/96` (y el resto de `::/16`), `fec0::/10`, `64:ff9b:1::/48`, `192.88.99.0/24`
  y `192.31.196.0/24`.
- **Oli O2:** `fetchSite` exige `Content-Type` `text/*` y lee el cuerpo por stream con tope de 400 KB, cortando al
  llegar.
- **Oli O3:** sólo puertos 80, 443 o sin puerto.

**Queda manual:** revisión independiente + Oli (O-002, O-004), merge y publicación en Lovable (D1); probar en la
preview con sesión AE (M-004), el vacío de Leads (P-016) y el diálogo del reparto (P-010); pasar los cinco
hallazgos a «cerrado» en `docs/audits/hallazgos.md` tras el merge.
