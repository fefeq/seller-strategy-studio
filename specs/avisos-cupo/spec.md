# Avisos de cupo: pausa diaria de conexiones y calificación de a 25

Revisado: 2026-12-14 · Carril: MEDIANO · Sin migración · Hallazgos: F-021, F-022 · Fuente: feedback de Fede (FD-10, FD-12, FD-16)
Patrones: DESIGN P21 «Tarea larga», P22 «Cupo y pausa», P3, P4, P10, P12.

## Problema
- **F-021:** una conexión de entrada de leads (webhook, CSV por API) que supera `daily_limit` se pausa en silencio
  (`reserve_intake_quota`, migración 0104: `active=false`, `paused_reason`). Sólo queda una línea roja en Entrada de
  leads (`leads.entrada.tsx:208`) y no se ve el uso del día (`day_count`/`day_date` existen en `lead_sources`).
- **F-022:** la calificación con IA toma como máximo 25 leads por corrida (`lead-qualify.functions.ts:5`, `MAX = 25`)
  y nadie lo dice al importar ni al calificar.

## Decisiones
- **D1** (Marcelo, 2026-12-14): flujo completo del carril (spec → Maga → Varo → build Sonnet → revisión → su sí).
- **D2** (Marcelo): la pausa se avisa con una tarjeta en Inicio «Una conexión se pausó» para quien gestiona conexiones
  (Owner, Sales Leader, Marketing: `canManage` de `leads.entrada.tsx:88`) y un aviso arriba de Leads y de Entrada de
  leads.
- **D3** (Marcelo): no hay reanudación automática; se reactiva a mano con «Reactivar» como hoy. Sin cambios en la base.
- **D4** (orquestador): cifras sólo desde datos o constantes (`daily_limit`, `max_per_request`, `day_count` del día,
  `MAX` exportado); nunca un número escrito en el texto. Si `day_date` no es hoy, el uso de hoy es 0.
- **D5** (Marcelo y orquestador, 2026-12-14): la tarjeta de Inicio va primera y se titula con verbo, «Reactiva tu
  conexión» / «Reactiva N conexiones» (DESIGN §10). Si se reactiva con el cupo de hoy agotado o casi, se avisa que el
  próximo envío la vuelve a pausar y se ofrece subir el límite diario ahí mismo (mismo permiso que hoy, `canManage`).
  El switch Activo/Pausado se reemplaza por los botones «Reactivar» y «Pausar». Los textos usan el nombre real del
  botón, «Calificar con IA» (ajusta CA4), y nunca sugieren que los envíos quedan en cola: se rechazan.
- **D6** (Marcelo, 2026-12-14): con el cupo agotado o casi, el aviso ofrece dos acciones: «Subir límite y reactivar»
  (principal) y «Reactivar igual» (secundaria). La línea de 25 aparece sólo si quedan más de `MAX` sin calificar.
- **D7** (orquestador, respuestas a Elisa): «casi agotado» = quedan menos filas hoy que `max_per_request`; con
  exactamente `max_per_request` hay margen (un envío entra). Al terminar una importación siempre se dice «Entraron N
  leads»; la parte de los 25 sólo con más de `MAX` pendientes (D6).

- **D8** (orquestador, 2026-12-14, tras la revisión independiente y la de Varo): el campo «Límite diario» del aviso
  viene cargado con el mínimo para que entre un envío completo (usado hoy + máximo por envío, de los datos, con tope
  en el máximo de una conexión) y «Subir límite y reactivar» está habilitada desde que carga; se deshabilita sólo si
  el valor baja de ese mínimo, con un mensaje que lo dice. El aviso no afirma que «el próximo envío» pausa: dice «un
  envío de más de {límite − usado} filas». Una escritura que no actualiza ninguna fila es un error. La cifra «Hoy N
  de M» se dice una vez. En Entrada el aviso va justo debajo del h1. La línea de 25 y la de importación hablan de
  los «leads sin calificar en tu empresa». Fuera (después): cabecera de Leads (P12).

## Criterios de aceptación
- **CA1** En Entrada de leads cada conexión muestra «Hoy: N de M filas · máximo K por envío» (P22). Test.
- **CA2** Conexión pausada por límite diario: aviso visible (P22, `ui/alert`) con el motivo y «Reactivar» (si
  `canManage`); arriba de Leads y de Entrada de leads mientras haya alguna pausada. Test.
- **CA3** Inicio: tarjeta «Reactiva tu conexión» (D5; verbo + una línea con el nombre), primera, sólo para `canManage`, sólo si hay
  alguna pausada, respetando el tope de 4 y el orden por urgencia de `src/lib/home-cards.ts`; lleva a Entrada de leads.
  Test por rol.
- **CA4** Al terminar una importación de leads y junto a «Calificar con IA», sólo si quedan más de `MAX` sin
  calificar (D6): «La IA califica hasta 25 leads por vez. Para el resto, vuelve a tocar «Calificar con IA»», con el
  número desde `MAX`. Test con 25 y con 26 pendientes.
- **CA5** lint, tsc, test, build en verde; sin migración, sin dependencias, sin tocar archivos NUNCA ni RLS.

## Fuera de alcance
Reanudación automática (D3) · avisos por mail o Telegram · cambiar los límites.

## Validación
Sergio: LISTA CON CONDICIONES · 2026-12-14
Sin migración ni cambio de RLS: la política «org read» de `lead_sources` (0010) ya deja leer a cualquier miembro de la
empresa, y Reactivar usa la política «leaders update» (Owner, Sales Leader, Marketing) que ya existe.
- **S1** Las lecturas nuevas de `lead_sources` piden columnas explícitas (`id, name, kind, active, paused_reason,
  daily_limit, max_per_request, day_count, day_date`); nunca `*` ni `token_hash`.
- **S2** «Pausada por límite» = `active = false` y `paused_reason` no nulo (el switch manual deja el motivo en nulo).
  Esa misma regla alimenta el aviso de Leads, el de Entrada y la tarjeta de Inicio; función pura con test.
- **S3** «Hoy» es la fecha UTC (`intake.server.ts:22`, `toISOString().slice(0,10)`), no `localDay`: si `day_date`
  difiere de esa fecha, el uso es 0. Test con un caso cerca de medianoche.
- **S4** Inicio: la tarjeta no depende de `HomeRole` (Marketing cae en "ae"); entra un campo nuevo en
  `HomeCardsInput` (lista de pausadas, `undefined` si no se leyó o no es `canManage`) y la tarjeta va primera en las
  tres listas de `ORDER` (los envíos se rechazan con 423 mientras dure). Se suma `{ to: "/leads/entrada" }` a
  `HomeTarget` y su `case` en `CardLink`. Query filtrada (`active=false`, motivo no nulo), sin `fetchAll`, con
  `enabled` sólo si `canManage`. `homeUpToDate` exige esa fuente leída cuando aplica.
- **S5** `MAX` sale a un módulo compartido sin imports de servidor (p. ej. `src/lib/lead-qualify.ts`); lo importan
  `lead-qualify.functions.ts` y la UI. Hoy no está exportado.
- **S6** Reactivar con el cupo de hoy agotado vuelve a pausar en el siguiente envío (`day_count` no se reinicia). Junto a
  «Reactivar» se muestra el uso de hoy y, si `day_count` de hoy ≥ `daily_limit`, el texto avisa que el próximo envío
  la vuelve a pausar salvo que suba el límite (D5–D7). Test.
- **S7** Aviso, tarjeta y Entrada comparten la query key `["lead-sources"]` (o se invalidan juntas) para que todo
  desaparezca al reactivar. Vuelta atrás: revertir el PR; no hay datos ni esquema que deshacer.

Maga: flujo propuesto · 2 pasos (antes 5) · 2026-12-14
Varo: diseno.md · 11 estados · 2026-12-14
Elisa: escenarios.md · 10 escenarios (ALTA 7) · 2026-12-14
Varo: revisión · aprobada con arreglos · 10 hallazgos · 2026-12-14

## Build
2026-12-14 · `feat/avisos-cupo` · sin migración, sin dependencias, sin tocar RLS ni archivos NUNCA.

**Qué se hizo** (un commit por CA, test antes y visto en rojo)
- **Reglas** (S1–S3, S6, D7): `src/lib/intake-pause.ts` (`isLimitPaused` :46, `usedToday` :51, `quotaTight` :62, columnas
  explícitas y `canManageSources`).
- **CA1:** fila de `leads.entrada.tsx:237` («Hoy: N de M filas · máximo K por envío»), estado punto + palabra (:325) y
  «Pausar»/«Reactivar» en lugar del switch. La lectura dejó de usar `*` (traía `token_hash`).
- **CA2:** `components/leads/pause-notice.tsx:37`; montado en `leads.entrada.tsx:125` y `leads.index.tsx:234`;
  `hooks/use-paused-sources.ts`. `ui/alert.tsx` pasa a `bg-paper-edge border-hairline role="status"`; el error de la
  cola de Sugerencias conserva `role="alert"`.
- **CA3:** `lib/home-cards.ts:333` (tarjeta primera en los tres roles, :353). `HomeCardsInput.paused`: `null` = no
  gestiona conexiones (no se lee), `undefined` = todavía no se sabe (ajuste a S4, que usaba `undefined` para las dos:
  sin separar, «Estás al día» no podía esperar la lectura).
- **CA4:** `lib/lead-qualify.ts` (`MAX`), usado por `lead-qualify.functions.ts`, por el job en segundo plano
  (`job-runner.server.ts:354`, el camino real del botón) y por la UI; línea en `lead-qualification.tsx:65`; fin de
  importación en `leads.entrada.tsx:786`.

**Decisiones menores del build**
- «máximo K por envío» y «al menos N+K» usan el valor acotado al tope del enlace, igual que el campo «Por envío».
- Con varias pausadas hay una sola índigo (la primera fila); si la fila de Entrada pide subir el límite de la cuarta o
  posterior, el aviso la trae arriba y enfoca su campo.
- Al fin de una importación, «N» es nuevos + actualizados; los errores siguen en el toast.

**Capturas:** `docs/design/capturas/avisos-cupo/` (Supabase interceptado en el navegador, datos inventados, 375 y 1440,
claro y oscuro; 08 sólo 375). Recorrido descartado.

**Queda manual:** la «Prueba antes del merge» de `escenarios.md` en la preview (pasos 1–7), incluido el rechazo por API
de un AE (T2); revisión de capturas por Varo/Maga; revisión independiente; sí de Marcelo para mergear y publicar.

### Arreglos tras la revisión (D8, 2026-12-14, mismo PR #259)
Tests primero (21 en rojo); un commit de arreglos y uno de capturas.
- **R1 / V1:** el campo viene con `limitForFullSend` (`lib/intake-pause.ts`), la primaria está viva y se apaga sólo por
  debajo de ese mínimo (o sobre el máximo), con el motivo debajo del campo. Borde `hairline-firm` en oscuro al botón
  apagado (DESIGN §7 y §12).
- **R2, R4, R5, V3:** «Llegó a su límite» sólo cuando hoy no queda ninguna fila; si no (envío que no entraba, día nuevo o
  límite ya subido), «Se pausó por su límite diario, que hoy es de M filas». El aviso dice qué envío la vuelve a pausar.
- **Desvío de la letra de R2:** con 0 filas libres dice «cualquier envío la vuelve a pausar», no «más de 0 filas».
- **R3:** las escrituras de `lead_sources` piden `.select("id")`; sin filas, toast `NOT_UPDATED` (aviso y fila).
- **R6:** `MAX_DAILY_LIMIT` en `lib/intake-pause.ts`.
- **R7:** línea de Leads y fin de importación dicen «Hay N leads sin calificar en tu empresa».
- **V2, V4–V7:** aviso bajo el h1; línea de uso a todo el ancho y cortando sólo en «·»; «Ir a Leads» alineado; campo
  `type="text" inputMode="numeric"`; línea de 25 alineada al inicio de las acciones.
- **V8:** capturas rehechas (01 y 05 cuentan la misma historia) y sumadas 09 (E3, con margen), 10 (fila en pausa),
  11 (E2, AE sin tarjeta) y 12 (E8, error).
- **Fuera:** V9 (cabecera de Leads, P12).

### Re-revisión de Varo (2026-12-14, aprobado con arreglos)
- **V11:** «N de M» y «Hoy: N de M» no se cortan en el aviso.
- **V13:** la fila dice «Límite diario», como el aviso (la ayuda contextual del campo pasó a ese nombre).
- **V14:** los campos de la fila se alinean por arriba y la ayuda cuelga debajo; los botones, abajo.
- **Tarjeta de Inicio:** decía «llegó a su límite diario», que con margen (día nuevo o límite ya subido) contradecía al
  aviso. Ahora dice «se pausó por su límite diario», cierto en todos los casos (ajusta el texto de `diseno.md`).
- **V8:** 10 a 1440 sin scroll; 13 = valor bajo el mínimo; hojas de contacto `hoja-375.png` y `hoja-1440.png`.

**Pendientes (fuera de este PR)**
- **V12:** el `Toaster` global (`__root.tsx`, archivo NUNCA) — requiere autorización de Marcelo.
- **V15:** «Tablero» en índigo en Leads convive con la acción primaria.
- **V9:** cabecera de Leads (P12).
