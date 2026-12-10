# Onboarding v2 («Puesta en marcha»): una sola revisión y «El pipeline que necesitas»

Estado: **lista para flujo UX (Maga); plan técnico aprobado por Marcelo**. Fecha: 2026-12-10. Pide: Marcelo (D7 de `specs/auditoria-ux-ui/spec.md`).
Carril: **GRANDE** (D12): cambia la entrada del producto, suma una tool de escritura de precios y un escritor privilegiado
de `knowledge_docs`, sin migración (si aparece una, es PREGUNTÁ PRIMERO). Base: los 7 pasos de `specs/onboarding-v3/`.

## 1. Problema

- **La misma revisión, dos veces.** El paso 4 confirma hallazgos sueltos y el 6 aprueba bloques que salen de ellos; al final no hay ningún número calculado (M-002).
- **«Nokko lee» mezcla log y hallazgos:** «Empiezo a leer tus fuentes» pide confirmación y en móvil el primer hallazgo queda a 2 pantallas (P-037). Cada hallazgo es sólo un título: no se ve si Nokko entendió (F-002).
- **«Aprobar» cuesta leerlo.** Hay segmentos con «ACV ?–?», bloques sin contenido visible y objetivos sin moneda (P-036). La gente pide tarjetas punto por punto, cada una con aprobar o no (F-003).
- **Lo leído se pierde:** Productos queda vacío (F-005) y Conocimiento no tiene nada de lo leído (F-006).
- **Cerrados en el PR #193, no se tocan:** F-001 (cuota vacía en Completar) y F-004 (búsqueda por ICP).

## 2. Objetivo

Que un founder nuevo revise una sola vez lo que Nokko entendió, con la fuente al lado, y termine con un número
calculado sólo con lo que aprobó («Nokko ya hizo la cuenta y te deja la decisión», `DESIGN.md` §1). Lo leído
queda en Conocimiento y en Productos.

## 3. Recorrido actual

Pasos: `src/routes/_authenticated/onboarding.tsx:39-47` (render `:137-237`); orden: `src/lib/onboarding.ts:233-271`.

| Paso | Qué pide | Qué escribe | Problemas |
|---|---|---|---|
| 1. Lo básico (`basics-step.tsx`) | Qué vendes, a quién y cómo, más la madurez. Si hay web, lo precarga con IA (`:43`, `:69-71`) | `onboarding_sessions.basics` (`onboarding.tsx:128,165`) | — |
| 2. Profundidad (`steps.tsx:42-57`) | Exprés, Estándar o A fondo | `onboarding_sessions.depth` | P-039 |
| 3. Tus fuentes (`sources.tsx`) | Web, documentos (bucket `onboarding-sources`, `:117`), Drive y texto pegado. Lanza el job (`:44`) | `sources` y `read_job_id` (`onboarding.tsx:180-182`) | P-040, P-042 |
| 4. Nokko lee (`reading.tsx:186-238`) | Confirmar, editar o descartar cada hallazgo | El job `runOnboardingRead` (`src/lib/onboarding.server.ts:52`) hace todo esto: borra la propuesta anterior (`:66-77`); escribe `findings` con su fuente (`:79-89`), `source_status` (`:150-154`), preguntas en `suggestions` (`:231-240`) y `proposal`/`opinions` (`:243-251`); registra el gasto de Firecrawl y Perplexity (`:112`, `:198-206`). El texto de los documentos sólo vive en memoria (`:127-148`): no llega a `knowledge_docs` ni a `products` | P-037, F-002, F-006, F-005, M-002 |
| 5. Líneas de negocio (`business-lines-step.tsx`) | Confirmar o editar las líneas propuestas y el diagnóstico | `business_lines` y `onboarding_sessions.diagnosis` (`:118-133`, `onboarding.tsx:220-224`) | — |
| 6. Aprobar (`blocks.tsx:114-129`) | Aprobar o saltar 6 bloques: Empresa y moneda, ICP, Segmentos, Posicionamiento, Mensajes, Objetivos y cuota | `applySetupItems` con `set_currency`, `create_icp`, `upsert_segment`, `update_positioning`, `create_pillar` y `set_quota` (`setup-extraction.ts:203-265`). En `block_status` queda cómo deshacerlo | P-036, F-003, M-002 |
| 7. Tu roadmap (`steps.tsx:173-226`) | Nada: son enlaces a «Te toca a ti» y a «Nokko hará solo» | Sólo `step` | P-041, M-002 (no muestra ningún número) |

`/onboarding/completar` (el formulario de `setup/completion.tsx`) queda aparte; M-002 lo cuenta en sus «10 pasos».

## 4. Decisiones

- **D1 (Marcelo, D7, 2026-12-10).** Los pasos 4 (hallazgos) y 6 (aprobar) se funden en **una sola revisión por bloque**. Cada bloque trae adentro sus hallazgos y su fuente.
- **D2 (Marcelo, D7).** Se suma un **paso final, «Tu primer número»**, que muestra la cuota y el pipeline.
- **D3 (Marcelo, D8 de la auditoría, P12 de `DESIGN.md`).** En cada paso hay, como máximo, 1 botón principal y 1 secundario. El resto va en «Más acciones».
- **D4 (Marcelo, D10 de `gasto-integraciones`).** Un tope en 0 o una lectura del gasto que falla no frenan el onboarding; un tope mayor que 0 ya alcanzado sí (`onboarding.server.ts:59-64`).
- **D5 (Marcelo, D3 de `gasto-integraciones`).** El costo de Firecrawl y Perplexity del onboarding es estimado: va aparte, como «aprox.», y nunca suma al gastado real.
- **D6 (CLAUDE.md y `DESIGN.md` §10).** Ningún número se estima ni se convierte de moneda. Si falta un dato, la pantalla dice «sin dato».
- **D7 (técnica).** Se reutilizan `applySetupItems`/`undoSetupItems`, `protectManual` (no pisa lo escrito), `block_status` y `onboarding_sessions.findings`.
- **D8 (técnica).** Conocimiento y Productos salen de la misma lectura, sin llamadas pagas nuevas; si hiciera falta una, se frena y se pregunta (es gasto). Leer de nuevo no duplica: una entrada por empresa y origen.
- **D9 (Marcelo, 2026-12-10).** Productos es un bloque más de la revisión y se crean al aprobarlo. Si ninguna fuente da el precio, la tarjeta lo pide y sin precio no se crea. Sin migración (descarta la opción B y S4).
- **D10 (Marcelo, 2026-12-10).** «Tu primer número» es «El pipeline que necesitas»: cuota del trimestre ÷ win rate aprobado, con la cuenta a la vista. Con varios segmentos, «entre X e Y» y la cuenta de cada uno. Si falta algo, «sin dato».
- **D11 (Marcelo, 2026-12-10).** El recorrido se llama «Puesta en marcha» (cierra M-003).
- **D12 (Marcelo, 2026-12-10).** Carril GRANDE, según S3 de Sergio.
- **D13 (Marcelo, 2026-12-10).** Lo leído en el onboarding va a Conocimiento con scope `team`: lo ve todo el equipo, AE y SDR incluidos (responde S1).
- **D14 (Marcelo, 2026-12-10): modo desatendido.** Esta spec queda autorizada para construir, mergear con la revisión independiente aprobada y publicar en Lovable. Sin migraciones: si aparece una, se frena. La dirección visual la elige Claude (la que recomiende Varo, sin cambiar `DESIGN.md`) y queda anotada para que Marcelo la revise.

## 5. Criterios de aceptación

- **CA1 (D1, M-002).** En el recorrido ya no hay un paso de hallazgos aparte. Mientras Nokko lee, la pantalla muestra sólo el avance, y el log del proceso no pide confirmación (P-037).
- **CA2 (D1, F-002).** Cada hallazgo aparece dentro de su bloque con un resumen de 1 o 2 líneas y su fuente. Si no tiene fuente, dice «Sin fuente atribuida».
- **CA3 (D1, F-003).** Cada punto del bloque se puede dejar afuera antes de aprobar. Aprobar guarda sólo lo que quedó marcado, y se puede deshacer como hoy.
- **CA4 (P-036, D6).** Ningún bloque muestra «?» ni queda vacío. Una cifra que falta dice «sin dato», y el objetivo y la cuota muestran su moneda.
- **CA5 (D9, F-005).** Productos es un bloque de la revisión. Al aprobarlo, cada producto marcado queda en `/products` de esa empresa con el precio que dio una fuente o la persona; sin precio, la tarjeta lo pide y no se crea: nunca un precio inventado ni el 0 por defecto (S5). Un nombre que ya existe dice «Ya está en Productos» y no se pisa.
- **CA6 (F-006).** Después del onboarding, Conocimiento (`/hub`) muestra lo que Nokko leyó: una entrada por cada fuente que se leyó bien (web, documento o texto pegado), con su nombre y su origen. Una fuente que falló no deja entrada. Si se lee dos veces, no se duplica (D8).
- **CA7 (D2, D6, D10).** El último paso es «El pipeline que necesitas»: cuota del trimestre ÷ win rate aprobado, leídos de la base (`quotas` y `segments.win_rate_target`, S7), con la cuenta a la vista. Con varios segmentos dice «entre X e Y» y muestra la cuenta de cada uno, sin promediar ni repartir. No estima ni convierte de moneda, y cada cifra lleva su moneda. Si falta la cuota o el win rate, dice «sin dato» y qué hacer para tenerlo. Tests: cuota vacía, dos monedas y varios segmentos.
- **CA8 (D3).** Ningún paso tiene más de 1 botón principal y 1 secundario. Se revisa a 375 y a 1440 px.
- **CA9 (D4, D5).** Con tope en 0 el onboarding lee igual; su costo va como «aprox.» y no suma al gastado.
- **CA10.** Sin datos reales de clientes en tests o fixtures; los tests actuales de onboarding y gasto, lint, typecheck, test y build en verde.
- **CA11 (D11).** Todo texto visible llama al recorrido «Puesta en marcha».
- **CA12 (D9).** Un rol sin permiso de precios (fuera de owner, sales_leader y deal_desk) ve el bloque Productos desactivado, con el motivo.

## 6. Datos y seguridad

- **Se lee:** `onboarding_sessions` (hallazgos, propuesta, `block_status`), el bucket `onboarding-sources`, `products` (nombre existente), `knowledge_docs` (re-lectura) y, en el paso final, `quotas` del trimestre de la persona y `segments.win_rate_target`. El paso final no escribe nada.
- **Job `runOnboardingRead`, cliente admin (sin RLS).** Escribe como hoy `onboarding_sessions`, las preguntas en `suggestions` y el gasto estimado; nuevo: `knowledge_docs`. Como no hay RLS, cada insert lleva `org_id` y `created_by` (quien lanzó) explícitos, sección `company`, scope `team`, nunca `rules` ni `mandatory`; la re-lectura busca por org + sección + título y no pisa una entrada que editó una persona (S8).
- **Revisión por bloque, sesión de la persona (RLS).** `applySetupItems` (`requireSupabaseAuth` → `userCtx`) aplica cada bloque con el permiso de su tool, como hoy, y rechaza tools que gastan. Nuevo: `products` vía `upsert_product`, sólo owner, sales_leader y deal_desk (los de la RLS de precios); exige `price` explícito y respeta el único `(org_id, lower(trim(name)))` (S5).
- **Por rol.** Productos: los tres roles de arriba. Conocimiento: entradas de equipo, que cualquier miembro ve y edita (RLS «org update»). Deshacer productos y borrar entradas de Conocimiento: Owner.
- **Qué se guarda y qué nunca.** En Conocimiento queda el texto extraído de cada fuente leída bien, con su nombre y origen; una fuente fallida no deja entrada. En el registro de uso, sólo contadores y costo «aprox.» (D5). Nunca van a logs prompts, respuestas de IA, texto de las fuentes ni texto de error de proveedor (CLAUDE.md §7).

## 7. Riesgos y vuelta atrás

| Riesgo | Cómo se detecta y se evita |
|---|---|
| Producto con precio 0 de relleno (default de `products.price`) | `upsert_product` exige precio; test (S5) |
| Pisar un producto o una entrada de Conocimiento que editó una persona | No escribe si el nombre existe; sólo filas creadas dan undo; la re-lectura no pisa lo editado. Tests (S5, S8) |
| El escritor admin deja entradas sin dueño o en otra empresa | `org_id` y `created_by` explícitos; test con fuente fallida y re-lectura (S8) |
| Dos miembros leen a la vez y duplican Conocimiento | Aceptado en el plan: cerrarlo pide índice único (migración) |
| Sesiones guardadas a mitad del recorrido se rompen | Campos jsonb opcionales, id `roadmap` conservado, `reading` terminado abre la revisión; `onboardingDone`, `guide.ts` y sus tests sin cambios (S6) |
| Cifras en una moneda no aprobada | Si la moneda propuesta difiere y «Empresa y moneda» no se aprobó, la tarjeta pide confirmarla (S7) |
| Gasto nuevo | Ninguno (D8): si hiciera falta una llamada paga, se frena y se pregunta |

**Vuelta atrás:** revertir el PR; no hay migración ni esquema que deshacer, y las sesiones viejas se siguen leyendo. Lo ya escrito no se borra desde código ni con scripts sobre producción: las entradas de Conocimiento las borra el Owner desde `/hub` y los productos se deshacen como hoy (Owner).

## 8. Preguntas cerradas para Marcelo

Respondidas: D13.

## 9. Fuera de alcance

- Fusionar `/onboarding/completar` con el onboarding, y los dos medidores «5/8» y «70 %» (M-003, P-041). Sólo entra el nombre (D11).
- P-038 (cabecera a 375 px), P-039 (profundidad), P-040 (Completar), P-042 y `specs/arreglos-auditoria/`.
- La carta de Inicio del AE invitado (M-004), la tarjeta de Inicio (P-006), la demo anonimizada (D9 de `onboarding-v3`), las plantillas de Conocimiento (`specs/conocimiento/`) y el tope de gasto.

## 10. Validación (revisión de Sergio)

Sergio: NO LISTA · 2026-12-10 · Plan: `specs/onboarding-v2/plan-tecnico.md`

- **S1 (BLOQUEANTE).** Falta «Datos y seguridad»: escribe en `products` (precios, RLS de owner/sales_leader/deal_desk) y en `knowledge_docs` desde un job con cliente admin. La escriben el orquestador y Marcelo: quién puede crear productos, en qué sección y alcance queda lo leído, y que nada vaya a logs.
- **S2 (BLOQUEANTE).** Falta «Riesgos y vuelta atrás» (qué queda escrito en Conocimiento y Productos si se revierte).
- **S3 (BLOQUEANTE, carril).** Pasa a GRANDE aunque no haya migración: suma una tool de escritura de precios al registro del agente y un escritor privilegiado de `knowledge_docs`. El plan técnico necesita la aprobación de Marcelo.
- **S4 (CONDICIÓN).** Si Marcelo elige B en la pregunta 1, el plan cambia: hace falta migración (origen y precio nulo) y se frena hasta su autorización.
- **S5 (CONDICIÓN).** `upsert_product` exige `price` explícito (nunca el default 0) y no pisa un producto con el mismo nombre; sólo una fila creada genera undo. Test que lo cubre.
- **S6 (CONDICIÓN).** El paso final conserva el id `roadmap`; `onboardingDone`, `guide.ts` y sus tests no cambian. Una sesión guardada en `reading` con la lectura terminada abre la revisión.
- **S7 (CONDICIÓN).** «Tu primer número» lee de la base (`quotas` del trimestre y `segments.win_rate_target`), no de la propuesta, con la regla de varios segmentos del plan. Si la moneda propuesta difiere de la de la empresa y el bloque «Empresa y moneda» no se aprobó, las cifras no se aprueban: la tarjeta pide confirmar la moneda (D6).
- **S8 (CONDICIÓN).** Las entradas de Conocimiento usan sección `company`, scope `team`, `org_id` y `created_by` explícitos; una re-lectura no pisa una entrada que editó una persona. Test con fuente fallida (sin entrada) y re-lectura (sin duplicado).
- **S9 (NOTA).** Los productos entran en el mismo esquema de extracción: también aparecen en Configuración (ai-fill). Actualizar `AGENTS.md` (líneas 11, 36 y 63) al quitar confirmar/descartar hallazgos sueltos.
