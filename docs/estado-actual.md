# Estado actual — Nokko

Última actualización: 2026-12-14.

## En qué estamos

**Sugerencias con contexto (F-023, 2026-12-14, `specs/sugerencias-contexto/`):** Señal, «Por decidir | Decididas» y
decisión en grupo por señal construidas en `feat/f023-sugerencias-contexto`, con PR abierto y sin migración. Falta:
revisión visual de Varo/Maga con `docs/design/capturas/sugerencias-contexto/`, revisión independiente, la prueba antes
del merge de `escenarios.md` y el sí de Marcelo (incluye aprobar P23). Notas de construcción al pie de la spec.

**F-012 · Win rate con benchmark citado (2026-12-14, `specs/benchmark-win-rate/`):** construido en
`feat/f012-win-rate-benchmark`, con PR abierto y sin migración (incluye los commits de `docs/pendientes-uat`). Falta:
revisión visual de las capturas de `docs/design/capturas/benchmark-win-rate/`, prueba manual (escenarios.md, «Prueba
antes del merge»; quién puede editar: spec «Construcción»), sí de Marcelo para mergear.

**Retoques después de B (2026-12-14, `specs/ui-amigable` «Build retoques»):** cabecera de Pipeline, píldoras en
Sugerencias, tira de venta debajo en celular, «Completar cuentas» con todas las incompletas, paso 3 de Puesta en marcha,
h1 por paso, marca en un solo índigo y `guide-soft` oscuro, en `feat/ui-b-retoques` (#261) con PR abierto y sin
migración; ya incorpora la revisión independiente y la de Varo (V1–V10).
Marcelo autorizó el merge de #261 (2026-12-14). Falta: mergear, publicar, prueba en la preview y la cabecera de Leads
(P12).

**Avisos de cupo (2026-12-14, `specs/avisos-cupo/`):** F-021 y F-022 construidos en `feat/avisos-cupo`, con PR abierto
y sin migración. Falta: prueba manual (`escenarios.md`), revisión de capturas, revisión independiente y sí de Marcelo
para mergear y publicar.

**Rediseño B completo y publicado (2026-12-14):** capas 1–5 en nokko.ai (#252 tokens, #253 barra, #255 Inicio, #256
listas, #257 Puesta en marcha) y límite de gasto MCP (#254, O-028/F-025/O-029). Pruebas manuales de Marcelo: MCP (4 pasos),
Inicio (recargar/atrás, «Completa N cuentas»), Cuentas como AE en «Mías», Puesta en marcha (atrás/adelante, recargar,
otra pestaña). Pendientes después de B en D19 de `specs/ui-amigable/spec.md`; siguen F-021, F-022, F-023, F-024, F-026.

**F-024 resultado de sugerencias (2026-12-14, `specs/sugerencia-resultado/`):** la migración 0130/0131 (+0132 comentario)
está mergeada, aplicada en producción y `types.ts` regenerado. La parte visible está construida en
`feat/f024-resultado-ui`, con PR abierto y sin migración nueva: «¿Cómo salió?» debajo de la cola en Para mí, columna
Resultado en Equipo (Hechas/Resueltas solas), panel «Resultado de las sugerencias aceptadas» en Métricas → Rendimiento,
migración una vez del registro local al abrir /inbox y sin chips en el panel de decisión. Capturas en
`docs/design/capturas/sugerencia-resultado/`. Falta: revisión visual de Varo/Maga, revisión independiente, la prueba
antes del merge de `escenarios.md` (con cuentas Owner, Sales Leader, AE-1, AE-2), aprobar P24 y el sí de Marcelo para
mergear y publicar. Notas de construcción al pie de la spec.

**Tanda de detalles de Fede (2026-12-14, `specs/tanda-detalles-fede/`):** restos de #250 (CA1–CA5) construidos en
`fix/tanda-detalles-fede`, con PR abierto y sin migración. Falta: revisión independiente, sí de Marcelo para mergear y
publicar, y la prueba manual de la spec.

**MCP: gasto de IA, herramientas por rol y errores (2026-12-14, `specs/mcp-gasto/`):** O-028, F-025 y O-029
construidos en `fix/mcp-gasto`, con PR abierto y sin migración. Falta: revisión independiente, sí de Marcelo para
mergear y publicar, y la prueba manual de la spec (gasta IA).

**UI amigable, dirección B, capa 1 (2026-12-14, `specs/ui-amigable/`):** tokens, radios 20/16/píldora,
`shadow-soft`, estado «lento» de `ScreenState` y las 6 piezas SVG construidos en `feat/ui-b-capa1`, con PR abierto
(incluye los commits de docs de `docs/ui-amigable`). Falta: revisión visual de Varo/Maga con las capturas de
`docs/design/capturas/ui-b-capa1/`, revisión independiente, sí de Marcelo para mergear y publicar.

**UI amigable, capa 2 · barra (2026-12-14, `specs/ui-amigable/`):** barra B (Tu día · Vender · Tu estrategia ·
Ajustes, «Pregúntale a Nokko ⌘J», riel, tarjeta de Puesta en marcha, esqueleto y error) en `feat/ui-b-capa2`, con PR
abierto. Falta: revisión visual de Varo/Maga con `docs/design/capturas/ui-b-capa2/`, revisión independiente, sí de
Marcelo para mergear y publicar.

**UI amigable, capa 3 · Inicio (2026-12-14, `specs/ui-amigable/`):** «¿Qué movemos hoy?» con AskNokko, hasta 4
tarjetas por rol (regla pura `src/lib/home-cards.ts`) y «Mientras tanto» en `feat/ui-b-capa3`, con PR abierto; los
arreglos de la revisión independiente y de Varo (D15: lecturas propias filtradas, día local, columnas, `al-dia` de dos
cartas, «Hoy» quieto) ya están en el mismo PR. Falta:
revisión visual de Varo/Maga con `docs/design/capturas/ui-b-capa3/`, revisión independiente, prueba manual de capa 3
(escenarios.md 1–4), sí de Marcelo para mergear y publicar; el filtro «Sin completar» de Cuentas llega con la capa 4.

**UI amigable, capa 5 · Puesta en marcha (2026-12-14, `specs/ui-amigable/`):** «Lo básico» de a una pregunta (P20:
madurez que avanza sola, ¿Qué vendes? · ¿A quién? · ¿Cómo?, ✓ + Cambiar, «Leer mi web» → «¿Está bien así?») y marco
nuevo de 7 segmentos con la pieza `guia` en los 7 pasos, en `feat/ui-b-capa5` con PR #257 abierto. Sin migración ni
IA nueva (S8); F-007 intacto. Arreglos de la revisión independiente y de Varo hechos en el mismo PR (autoguardado
800 ms, una sola lectura automática por empresa, guardados en fila, pregunta en la URL, formas alternativas al pie,
mismo eje en los 7 pasos) y D18: vuelve el campo de web (se guarda en la empresa sólo si es Owner). Falta: prueba
manual de capa 5 (escenarios.md 8–10, atrás/adelante en la preview) y el sí de Marcelo para mergear y publicar;
V8–V10 quedan para después de B.

**Tanda feedback de Fede (2026-12-14, `specs/tanda-feedback-fede/`):** F-013..F-019 construidos en
`fix/tanda-feedback-fede`, con PR abierto; falta revisión independiente, merge, publicar y la prueba manual de la spec.

nokko.ai ya corre la versión nueva (bundle `index-K0ZpjfMX.js`; deploy de Lovable `2f4741d1`): onboarding-v3 con
«Lo básico», «Paso N de M» en la lectura «A fondo» y el aviso de empresa gemela («No crear: ir a…»). Falta probarlo a
mano en producción.

## Recorrido guiado (2026-12-11, `specs/recorrido-guiado/`)

Construido en `feat/recorrido-guiado`, con PR abierto. Falta: prueba manual, revisión de Oli, merge, aplicar la 0124
por Lovable (foto antes y después), regenerar `types.ts` y publicar. Sin la tabla, el recorrido no aparece.

## Permisos de `strategy_changes` (2026-12-11, D26 de `specs/cola-unica/spec.md`)

Hecho: PR #211 mergeado, 0122 aplicada por Lovable (0123 de comentario), tipos regenerados, control y foto OK,
publicado.

## En curso (2026-12-10, tarde)

- **Adopción hecha.** Con el #186 entró `CLAUDE.md`, con los límites NUNCA, PREGUNTÁ PRIMERO y SIEMPRE.
  Construye sólo Claude Code; Lovable publica y aplica migraciones.
- **Primera auditoría hecha** (#187): `docs/audits/hallazgos.md` tiene 28 hallazgos (🔴 3 · 🟡 18 · 🔵 7).
  Marcelo priorizó los críticos en este orden: O-001, G-001 y G-002.
- **O-001 cerrado** (2026-12-10). El #189 se publicó y después Lovable aplicó 0118, con 0119 como migración de
  comentario. La foto de permisos quedó igual al SQL. En la prueba rápida, el informe semanal se generó sin errores.
- **Auditoría de flujos, UX y diseño visual** (`specs/auditoria-ux-ui/`):
  - Se están sacando las capturas de 5 flujos, desde el navegador de Orca con la sesión de Marcelo.
  - Varo está armando `DESIGN.md`.
  - Después vienen Paul (los 5 flujos) y, más tarde, Maga y Varo en modo revisión.
- **Confirmación de mail** (2026-12-11): prendida («Auto-confirm» apagado), así que O-005 sigue 🟡. Nuevo O-011:
  contraseña mínima de 6 caracteres.
- **O-005** (2026-12-11): migración `0128_invites_require_verified_email` construida en `fix/o-005-invitaciones` (PR abierto); falta revisión + Oli, control previo Q1–Q5, sí de Marcelo y que Lovable la aplique (`specs/o-005-invitaciones/`).

## Tanda desatendida (desde 2026-12-10, D8 de `specs/gasto-integraciones/spec.md`)

- **Autorizado sin preguntar:** mergear PRs en verde con la revisión independiente aprobada, publicar en Lovable,
  aplicar migraciones por Lovable (con control antes y foto después; si algo sale raro, se frena) y escribir las
  specs D6 y D7 hasta el diseño.
- **Sesiones de build en curso** (workers de Orca):
  - `gasto-build`: **hecho**. PR #195 mergeado (`093fb749`) tras tres rondas (revisión independiente + George); sin
    migración. N1 decidido por Marcelo (opción A, D3): los estimados en EUR cuentan para el aviso y la pausa, no para
    el «gastado». Quedan abiertos R-010 a R-014 (menores de la última revisión) y la RPC de agregado de `monthBudget`.
  - `arreglos-build`: **hecho**. PR #193 mergeado (`2005ac8c`) tras dos rondas de revisión; sin migración. Quedan
    abiertos R-008 (CSV UTF-16) y R-009, y P-021 y P-042 parciales.
- **Al volver cada PR:**
  1. Revisión independiente con `/code-review` en Sonnet; en gasto, además, George.
  2. Merge.
  3. Publicar.
  4. Si hay migración: control → aplicar → foto.
  5. Marcar los hallazgos como cerrados.
- **Specs D6 y D7** (`specs/cola-unica/`, `specs/onboarding-v2/`): spec, plan técnico, flujo (Maga), visual (Varo) y
  escenarios (Elisa) hechos; Sergio: LISTA CON CONDICIONES en las dos. Direcciones elegidas por Claude (delegado):
  cola A · Libro, onboarding B · Tarjeta con la cuenta (`docs/design/direcciones-*.html`, para que Marcelo las mire).
  **Mergeados** (2026-12-11) tras dos rondas de revisión independiente (+ Oli en la cola): onboarding v2 = PR #204
  (`26935c1e`) y cola única = PR #205 (`12f94213`), sin migración. O2 y O4 de Oli cerrados; O-012 a O-015 y R-021/R-022
  en hallazgos. #208 (`a466028d`) endureció `strategy_changes` sin migración (O-015 cerrado, O-014 acotado; O-016/O-017). Publicado; sigue la UAT con Fede.
- **Discovery de competencia** (2026-12-11, `docs/discovery/competencia/`): **decidido por Marcelo (2026-12-11)**:
  1. Lo próximo es el **bucle visible** («esto pasó → proponemos cambiar tu estrategia», 05 «Siguiente» 1 y 06 «El
     recorrido del bucle visible»). «Envías tú con un clic» queda para después de las entrevistas (H1).
  2. La **revisión estratégica con IA corre sola cada lunes** con el informe semanal (M12), dentro del tope de gasto.
  3. La **Puesta en marcha pide un tope de IA**: el Owner elige el número (Nokko no lo sugiere) o lo salta con aviso
     (cambia D10 de `tope-ia-usd`).
  4. **Conector HubSpot: escribir ya la spec** en sólo lectura + notas (GRANDE), en paralelo a las entrevistas.
     **Decisión de Marcelo (2026-12-11, más tarde) · «versión completa» para la UAT de Fede = tope en la Puesta en
     marcha + bucle visible (con la revisión de IA de los lunes).** HubSpot sólo spec. **Modo desatendido** para esas dos
     specs (`specs/tope-puesta-en-marcha/`, `specs/bucle-visible/`): construir, revisión independiente (+ Oli si hay
     permisos), mergear, migrar por Lovable con control y foto, regenerar tipos y publicar. Frena sólo para decisiones de
     producto o gasto y para que Marcelo elija la dirección visual del bucle. Recién con las dos publicadas se le avisa a Fede.
     Orden propuesto: tope en la Puesta en marcha (CHICO/MEDIANO) y spec del bucle visible (GRANDE) en paralelo; la spec
     de HubSpot después. Cada uno entra por su spec.
- `onboarding-build` (PR #204): para que lo mire Marcelo, un punto que espera un dato (por ejemplo un segmento nuevo
  sin win rate) no se guarda hasta que se escribe. Falta la «Prueba antes del merge» de
  `specs/onboarding-v2/escenarios.md`.
- `tope-usd-build`: **hecho y publicado** (2026-12-11). PR #198 mergeado (`3923ea5a`) tras tres rondas. Control
  previo OK, Lovable aplicó 0120 (con 0121 de comentario), foto OK (columna opcional, CHECK ≥ 0, permisos sin cambio,
  0 empresas con tope), tipos regenerados (`ada9cf13`), nokko.ai ya sirve el bloque «IA este mes». Menores en
  R-015 a R-020.
- **Migración de permisos aplicada** (2026-12-11): PR #211 (0122, con 0123 de comentario y tipos regenerados por Lovable), control antes y foto después OK, publicado (`index-C1EUrg57.js`). Deal Desk ya no acepta sugerencias de precio sin valor (las decide un líder).
- **Recorrido guiado** (`specs/recorrido-guiado/`): **hecho y publicado** (2026-12-11, desatendido D15). PR #221 + #222, migración 0124 aplicada por Lovable (0125 de comentario, tipos regenerados), control y foto OK, nokko.ai con `index-RYnBleFV.js`. Falta la prueba manual de Marcelo (`specs/recorrido-guiado/escenarios.md`, «Prueba antes del merge» y T10, T18–T20).
- **Decisión de Marcelo (2026-12-11):** aplicar la migración de permisos de `strategy_changes` (D26 de `specs/cola-unica/spec.md`; cierra O-012, O-013 y el resto de O-014). Autoriza construirla, mergearla con revisión independiente + Oli y aplicarla por Lovable con control y foto.
- **Decisiones de Marcelo (2026-12-10, tarde):**
  1. El modo desatendido se amplía a `cola-unica` y `onboarding-v2`: construir, mergear con revisión independiente
     aprobada y publicar en Lovable. Ninguna de las dos puede llevar migración; si aparece una, se frena.
  2. Planes técnicos de las dos specs aprobados; ADR-002 aceptado.
  3. La dirección visual la elige Claude: la que recomiende Varo, sin cambiar `DESIGN.md`, anotada en la spec para que
     Marcelo la revise después.

## UAT de Fede · ronda 1 (2026-12-11, `specs/uat-fede-1/`)

- Bugs F-007 a F-011 de la Puesta en marcha en **modo desatendido** (D1, sin migración); F-012 (win rate por
  benchmark con fuente, D2) va después en su spec. Clay sin cupo: gasto de tercero, decide Marcelo.
- **Construido (2026-12-11)** en `fix/uat-fede-1`, con PR abierto: F-007 a F-011, chequeos en verde (detalle y prueba
  manual en la sección «Build» de la spec). Las causas de F-007 y F-008 no están confirmadas: quedan defensas. Falta
  la revisión independiente, el merge y publicar.
- **Pedido de Fede (2026-12-11): UI más amigable**, con referencias Clay (home con pregunta central «¿Qué construimos?»,
  tarjetas de sugerencias con icono de color, barra lateral clara por secciones, ilustraciones) y Vercel (panel con
  tarjetas de estado, uso con barra, listas limpias). Choca con el mandato de `DESIGN.md` §1 (aprobado 2026-12-10):
  pide MODO DIRECCIÓN de Varo con 2 direcciones y que Marcelo (con Fede) elija; spec propia, después de los bugs.

## Tanda de hallazgos medianos (2026-12-11)

- Verificados los 33 🟡 contra el código: 12 ya estaban resueltos (cola única, Puesta en marcha) y quedan cerrados en
  el registro; O-001 también figuraba abierto por error.
- **Decisión de Marcelo (2026-12-11):** `specs/tanda-hallazgos/` (O-002, O-004, M-004, P-016, P-010) en **modo
  desatendido** (construir, revisión independiente + Oli, mergear, publicar; sin migración). `specs/o-005-invitaciones/`
  antes de la UAT: construir y PR autorizados; **aplicar la migración, con su sí**.
- **Hecho (2026-12-11):** tanda en PR #236 (dos rondas; revisión independiente + Oli aprobados), **publicada**
  (nokko.ai `index-B-Uui14A.js`). O-005 en PR #235, 0128 aplicada por Lovable con el sí de Marcelo (control y foto OK:
  7 membresías, 0 invitaciones, sin cambios); Lovable registró su comentario como `0127_…` y #237 lo renombró a 0129.
  Nuevos 🔵: O-023 a O-026; O-027 aceptado (rebinding, mientras corra en Workers). Falta la prueba manual de Marcelo:
  invitación con mail y con Google; Inicio como AE; vacío de Leads; diálogo del reparto.
- **Build tanda de hallazgos (2026-12-11):** rama `fix/tanda-hallazgos`, los cinco con test (rojo primero), sin
  migración ni dependencias; checks en verde (7888 tests). Pendiente: revisión independiente + Oli (O-002, O-004),
  merge, publicar y cerrar en el registro. Detalle en la sección «Build» de la spec.

## Tanda de flujos (2026-12-12)

- **Build** `specs/tanda-flujos/` (P-043..P-050, los 8 🟡 de la auditoría de flujos): rama `fix/tanda-flujos`, un
  commit por hallazgo con test en rojo primero, sin migración; 7994 tests en verde. Pendiente: revisión independiente,
  merge, publicar y la prueba manual de la sección «Build» de la spec (`emailRedirectTo` sigue como P-046).
- **Build** `specs/tanda-flujos-menores/` (P-051, P-053..P-061; P-052 fuera por D2): rama `fix/tanda-flujos-menores`,
  un commit por hallazgo con test en rojo primero, sin migración; 8025 tests en verde. Pendiente: revisión
  independiente, merge, publicar y la prueba manual de la sección «Build» de la spec.

## Versión completa para Fede (2026-12-11, en curso, desatendido)

- **Tope en la Puesta en marcha** (`specs/tope-puesta-en-marcha/`): spec mergeada (#226); build mergeado en PR #227
  (`ed49a523`) tras dos rondas de revisión independiente, sin migración. **Publicado** (2026-12-11, segundo deploy;
  nokko.ai con `index-ycdhmdgp.js`, «Seguir sin tope» en `onboarding-Vci9Zhot.js`). Quedan para Marcelo los escenarios manuales T1 (375/1440), T5 (invitado, demo), T8–T10.
- **Bucle visible** (`specs/bucle-visible/`): dirección A (D16), escenarios de Elisa (25). PR #230 mergeado
  (`5b28865d`) tras revisión independiente + Oli y cuatro rondas. Marcelo pidió cerrar S3 también en la base (D18):
  migración 0126 (políticas RESTRICTIVE en `suggestions` + rol en `decide_strategy_suggestion`), aplicada por Lovable
  con control antes y foto después OK (conteos iguales); Lovable registró su comentario como `0125_…` y #231 lo
  renombró a 0127. **Publicado** (2026-12-11, nokko.ai con `index-DeWqDfbL.js`, «No es prioridad» en `inbox-CdSBup1T.js`). Hallazgos O-019 a O-022 cerrados. Queda la lista manual de §9 de la spec.
- **Sigue:** avisar a Fede con las dos publicadas.
- **Conector HubSpot** (`specs/conector-hubspot/`, 2026-12-11): spec + plan técnico; Sergio: LISTA CON CONDICIONES
  (S1: verificar si la pasarela de Lovable ofrece HubSpot antes de codear; si no, se espera a Lovable, D13). Flujo de
  Maga, dirección A de Varo (D15, elegida por Marcelo) y 24 escenarios de Elisa hechos. **Spec completa.** Build sólo
  con entrevistas (H4) y el sí de Marcelo (D12).

## Cola única (2026-12-11)

PR #205 mergeado (`12f94213`), sin migración. Endurecimiento de `strategy_changes` (O-014, O-015; D25 de la spec) en
la rama `fix/strategy-changes-hardening`, con PR contra `main`; también sin migración. **Queda abierto (pide
migración, O-012):** cualquier miembro puede insertar filas que ya dicen «aplicada»; el código acota qué logra, no lo
impide. La mirada visual a 375, 768 y 1440 no se hizo en el build. La lista de prueba manual está al final de
`specs/cola-unica/escenarios.md`.

## Cómo se trabaja

- Una sola sesión de control (worktree `control-main`) trabaja directo en `fefeq/seller-strategy-studio`; el fork ya
  no se usa.
- Antes de cada rama se trae el `main` de Fede (Lovable también escribe ahí). Cada cambio va en su propia rama y en un
  PR contra `main`; se mergea sólo con el OK de Marcelo, con typecheck, test y build en verde. Nunca push directo a
  `main` ni force push.
- Marcelo es Administrador del proyecto de Lovable (workspace «Fefeq», proyecto `284b5305-…`): se puede publicar por
  MCP, siempre con el OK de Marcelo. Las migraciones en la base las aplica Fede.

## Merges recientes

| PR                | Qué trajo                                                                                         |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| #174              | Rediseño, prototipos V2 y onboarding-v3 sin BYOK                                                  |
| #175              | Aviso de empresa gemela                                                                           |
| `c57d7b01` (Fede) | Migraciones 0110–0112 aplicadas, 0108 re-ejecutable, 0113 (comentario), tipos `NonNullable<Json>` |
| #176              | `field-coverage` lee `NonNullable<Json>`; catálogo de `products.business_line_id` y `turn_id`     |

## Decisiones vigentes

- **Sin BYOK.** Fede asume el costo de los tokens y se lo cobra al usuario (2026-12-09).
- Postin (de Fede) es el caso real para medir el onboarding: «Postin v4» en nokko.ai
  (`specs/onboarding-v3/informe-postin.md`).

## Último tramo (2026-12-10)

- **Mergeados:** #177–#184.
- **Publicado:** nokko.ai con `index-BvMHWZxw.js` (deploy `7b0e7d6d`): NubeOps ya no se le muestra a una empresa real.
- **Migraciones 0114–0117 aplicadas en producción** por el agente de Lovable y registradas en `drizzle.__drizzle_migrations`:
  - 0114 es `agent_turns`.
  - 0115 y 0116: los avisos legales quedan sin permisos de tabla; `authenticated` sólo lee `key, paused, reason, updated_at`.
  - 0117 es sólo un comentario: Lovable necesita una migración nueva para aplicar las pendientes.
- **Lovable cambió solo la URL de Supabase** en `.env` (commit `ec5914fb`) a un dominio `*.lovable.cloud`. Responde bien y
  entra en la próxima publicación.
- **Cómo se aplican migraciones:** el agente de Lovable (`send_message`) sólo aplica las pendientes creando una migración
  nueva de comentario. Hay que autorizarle ese archivo y pedirle que no toque nada más.

## Pendientes

| Qué                                                                                    | Quién            |
| -------------------------------------------------------------------------------------- | ---------------- |
| UAT de cola única y onboarding v2 con Fede (publicados en nokko.ai)                    | Marcelo con Fede |
| Probar el recorrido guiado (`specs/recorrido-guiado/escenarios.md`)                    | Marcelo          |
| Mirar `docs/design/direcciones-*.html` (D19 de la cola ratificada el 2026-12-11)       | Marcelo          |
| Subir la contraseña mínima a 8 (O-011) en Lovable → Cloud → Auth                       | Marcelo          |
| ¿Activar alguna de las cuatro migraciones de `drizzle/pending/`?                       | Marcelo con Fede |
| Escáner de Lovable: la lectura global de avisos legales es intencionada (marcarla así) | Nosotros, con OK |
| El enlace de invitación del proyecto de Lovable deja editar a cualquiera               | Marcelo (Admin)  |

## Cosas útiles

- Chequeos: `npx tsc --noEmit` · `bun run test` · `bun run build` · `bun run lint`.
- La spec vigente es `specs/onboarding-v3/spec.md` (D1–D14, CA1–CA15, entrega en §6b).

## Rediseño B, capa 4 (2026-12-14)

Listas (Cuentas en tarjetas/tabla, píldoras, vacíos ilustrados) en el PR #256 (`feat/ui-b-capa4`), con los arreglos de
la revisión independiente y de Varo ya aplicados; falta el sí de Marcelo para mergear y publicar
(`specs/ui-amigable/spec.md`, «Build capa 4»). Borrado en lote de cuentas: descartado por D17 (sería feature aparte).

## Cierre de tanda UAT — 2026-12-14 (en curso)
- PR listos esperando el sí de Marcelo (merge y publicar): #259 avisos de cupo (F-021/F-022), #260 detalles de Fede, #261 retoques D19 (falta su decisión del logo chico del riel: baldosa blanca en oscuro). #262 migración 0130 de F-024 (Oli dio LISTO, O1–O13; Marcelo autorizó mergear; aplicarla en producción por el agente de Lovable con foto de permisos antes/después y regenerar types.ts = OK aparte; el código de UI sólo después).
- Pendientes anotados: V12 toast en oscuro (toca __root.tsx, NUNCA), V15 «Tablero» índigo en Leads, N8 separador de miles en useCurrency, cabecera de Leads P12 (segunda pasada tras #259), re-entrada tras «Salir» en leads/entrada.
- F-024 UI construida (`feat/f024-resultado-ui`): falta revisión visual, revisión independiente, prueba manual y sí de Marcelo.
- Cada build se muestra a Marcelo antes de lanzar; cada merge con su sí.

## Autorización de Marcelo — 2026-12-14 (sólo esta tanda)
- Mergear y publicar solo los PR que faltan (F-012 #263, F-023, F-024 parte visible, cabecera de Leads) cuando pasen revisión independiente, Varo y chequeos verdes. Si una revisión encuentra algo que no se puede cerrar, frenar y preguntar.
- Aplicar la migración 0130 en producción por el agente de Lovable tras mergear #262, con foto de permisos antes y después; si no coincide, frenar, no publicar el código de F-024 y avisar.
- Avisar a Marcelo cuando esté listo para UAT.

- Cabecera de Leads (P12), h2 de Entrada de leads y singulares de Equipo: PR desde `feat/leads-header-p12` (`specs/ui-amigable/spec.md`, «Build cabecera de Leads»); falta revisión, sí de Marcelo para mergear y publicar. Pendiente menor: los h2 del cuerpo de Leads.

## Listo para UAT — 2026-12-14
Publicado en nokko.ai: #259 (avisos de cupo), #260 (detalles de Fede), #261 (retoques D19), #263 (F-012), #264 (F-023), #266 (F-024, sobre 0130 ya aplicada), #267 (cabecera de Leads). #262 y #265 (migración y arreglo de main). Falta la prueba manual de Marcelo.
Pendientes menores: V12 toast claro en oscuro (__root.tsx, NUNCA), «Tablero» índigo en Leads, N8 miles en useCurrency, F-023 V4/V6/V8/V10 (contador de grupo), F-012 P1–P3, F-024 V11/V13, Entrada de leads (selector de archivo en inglés, «+ Nueva conexión»), botón del onboarding cortado a 375, «Para mí» sin las sugerencias ajenas para líderes (E5).
