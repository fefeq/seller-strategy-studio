# Onboarding v3: entrada clara para cualquier nivel

**Carril:** Mediano (toca la entrada del producto, secretos de IA y datos de una empresa real).
**Pide:** Marcelo (PM) · **Aprueba:** Marcelo; Fede en lo que cambia el producto (ver «Abierto»).
**Fecha:** 2026-12-05 · **Estado:** borrador para iterar.
**Origen:** feedback de testers del 2026-12-05 (7 puntos) y el relevamiento del código de esa misma fecha.

## 1. Problema

Los testers entran y no entienden qué tienen que contestar ni por qué tarda tanto. Además se topan con conceptos
que la app da por sabidos. El código lo confirma:

- **No pregunta lo básico.** Ninguna pantalla pregunta «qué vendes, a quién y cómo». El diagnóstico pide modelo,
  ticket, adopción y etapa (`src/components/onboarding/steps.tsx:88-170`), y el resto lo infiere la IA leyendo
  la web o los documentos. Sin fuentes, no propone ICP (`sources.tsx`, cerca de la línea 322).
- **Hay dos onboardings que se pisan.** El de 6 pasos (`routes/_authenticated/onboarding.tsx`) y la ruta rápida
  de 15 minutos (`fast-path.tsx`, `onboarding-fast.ts`).
- **La espera es opaca.** La pantalla muestra «Estoy leyendo · {paso}», pero sin «paso N de M» ni tiempo
  restante. La barra de subida de archivos es falsa: queda fija al 50% (`sources.tsx:281`).
- **Tres conceptos se confunden.** *Línea de negocio* (`business_lines`) es la forma de ganar plata, con su
  propio motor de venta. *Producto* (`products`) es el catálogo de precios para los deals. Y el producto del
  posicionamiento es un texto libre. Productos e ICP no están vinculados, y la IA de estrategia no ve los
  productos (`ai.functions.ts:75-100`).
- **La ayuda está escondida.** Hay unas 151 entradas de ayuda por campo (`field-help-data.ts`) y un popover de
  jerga (`jargon-term.tsx`), pero no hay glosario ni plantillas. Las battlecards sólo salen de reseñas de G2.
- **La demo con datos de ejemplo sólo existe en desarrollo** (`demo-mode.ts:27`, `import.meta.env.DEV`).
- **La IA la paga la plataforma.** Las claves son globales, guardadas en Lovable Cloud (`gemini.ts:44-58`).

## 2. Usuarios y madurez

Una misma persona puede tener cualquier nivel de conocimiento de GTM:

| Nivel | Cómo se reconoce | Qué necesita |
|---|---|---|
| **Empiezo** | «No sé qué es un ICP» | Explicación con un ejemplo y una propuesta que sólo tenga que validar |
| **Intuyo** | Sabe a quién vende, pero no lo tiene escrito | Una propuesta que pueda corregir |
| **Documentado** | Tiene deck, ICP y precios | Subir o pegar el material y que Nokko lo lea |

## 3. Decisiones

- **D1. Una sola entrada.** El onboarding de 6 pasos y la ruta rápida se unifican en un único flujo. La
  profundidad (Exprés, Estándar o A fondo) se convierte en una opción dentro de ese flujo, no en otro camino.
- **D2. Tres preguntas núcleo, siempre y primero:** «¿Qué vendes?», «¿A quién se lo vendes?» y «¿Cómo lo vendes
  hoy?». Van en lenguaje llano y cada una trae un ejemplo. Si el usuario da su web, vienen precargadas por la IA
  y él las confirma o las corrige. Las respuestas alimentan las líneas de negocio y el ICP.
- **D3. Madurez declarada.** Una pregunta («¿Cuánto tienes definido de tu estrategia comercial?») elige el
  nivel de la tabla de la sección 2. El nivel cambia sólo el tono, las explicaciones y si se piden documentos.
  No cambia el guardado ni las reglas de aprobación: la aprobación por bloques se reutiliza.
- **D4. Avance real.** La lectura muestra «Paso N de M», el nombre del paso y el tiempo estimado restante. Los
  pasos salen de los que ya existen en `onboarding.server.ts` según la profundidad. El estimado sale de las
  duraciones medidas; mientras no haya datos, se muestran rangos fijos por paso. Se mantiene «Puedes salir, te
  avisamos». La barra de subida muestra el porcentaje real o desaparece.
- **D5. BYOK obligatorio.** La IA corre sólo con la clave del usuario (OpenRouter: una clave cubre todos los
  modelos). La clave se pide en el onboarding, antes de la lectura, en un paso que explica qué es, dónde se
  saca (con enlace), cuánto cuesta aproximadamente una lectura y que la guardamos cifrada. Se guarda por empresa
  con el patrón cifrado que ya usan Stripe y PostHog (`connection-key-crypto.server.ts`). Sólo la leen las
  funciones de servidor y los trabajos en segundo plano. Se valida al guardarla. Sin clave válida no hay
  respaldo de la plataforma.
- **D6. Errores de IA dirigidos al usuario.** Los mensajes dejan de mencionar «el secreto OPENROUTER_API_KEY» y
  pasan a decir cosas como «Tu clave no tiene saldo: recárgala en OpenRouter» (`ai-gateway.ts:205-216`).
- **D7. Línea de negocio, producto e ICP.** La línea de negocio es «qué vendes y a quién». El producto es «con
  qué precio lo cobras». Cada producto se vincula con una línea de negocio y cada línea con sus segmentos o
  ICP. La pantalla de Productos dice para qué sirve. Los productos entran al contexto de la IA de estrategia.
- **D8. Empresa sembrada con Postin.** Para medir de punta a punta cómo rinde Nokko, la documentación real de
  Postin se carga **por el onboarding real**, no con un script. Así se mide qué lee, qué infiere, qué ICP propone
  y cuánto tarda. Sólo tienen acceso Fede y Marcelo.
- **D9. Demo para usuarios nuevos.** Sale de D8, pero **anonimizada**: ningún dato real de Postin queda visible
  para terceros sin su consentimiento.
- **D10. Plantillas de conocimiento** (en otra spec, `specs/conocimiento/`, después de esta). Cada término de
  GTM (battlecard, ICP, ABM, Tier) tiene qué es, un ejemplo ya completo y un botón «armar la mía»,
  reutilizando `field-help-data.ts`. Desde el onboarding se enlaza el término cuando aparece.

- **D11. Tiempos honestos (prioridad 1, sale del informe de Postin).** La lectura «A fondo» tarda unos 78 s, no
  «30 min o más». La pantalla de profundidad deja de prometer minutos de máquina y habla del tiempo de revisión de la
  persona. Los estimados de `reading-progress.ts` se ajustan a los tiempos medidos (`informe-postin.md`).
- **D12. La lectura propone líneas de negocio (prioridad 1, P2).** Con las fuentes, la IA propone hasta cuatro líneas
  (nombre, modelo, ticket anual, adopción y etapa), marcadas como propuestas y con su fuente. El paso 4 las muestra
  precargadas para confirmar, editar o descartar, en lugar de empezar vacío. El ticket nunca viene precargado con un
  número por defecto: o sale de la fuente o queda vacío (P7).
- **D13. Cada segmento cae en su línea (prioridad 1, P3).** La propuesta de segmentos asigna cada segmento a la línea de
  negocio que le corresponde por modelo y ticket. Si no hay a cuál asignarlo, queda «sin línea» y se ve así; no se
  asigna en silencio a la principal.
- **D14. Las cuentas de ejemplo son ejemplos (prioridad 1, P4 y P5).** Los perfiles de cuenta que propone el bloque ICP
  se guardan como ejemplos del ICP, no como cuentas en Cuentas, y nunca se vinculan a un dominio real. Pasan a ser
  cuentas sólo con una búsqueda real o un alta explícita de la persona. La guía de Inicio marca «Lanza tu primera
  búsqueda» sólo cuando hubo una búsqueda.

### Respuestas del PM (2026-12-05) que cierran el alcance de este lote

- **Entrega:** ramas y un PR abierto en el fork (`marceloburgueno/seller-strategy-studio`), sin merge a `main`. Las
  migraciones se escriben y se prueban en local (PGlite), nunca se aplican a producción. Nada va al repo de Fede.
- **BYOK (D5) cubre sólo la IA** (clave OpenRouter de la empresa). Apify, Apollo, Parallel, Clay y Perplexity siguen
  como hoy; van en otra spec.
- **BYOK aplica a todas las empresas**, también las que ya existen y las de superadmin: sin clave propia no hay IA, con
  un aviso que explica cómo cargarla.
- **Sin clave, el onboarding sigue sin IA:** se pueden contestar las 3 preguntas, la madurez y las líneas a mano; sólo
  la lectura queda bloqueada, mostrando el paso para cargar la clave.
- **D1 entra:** un solo flujo; la ruta rápida de 15 min pasa a ser la opción Exprés dentro de él.
- **D7 entra completo:** producto → línea (migración), selector en Productos, texto de para qué sirve y productos en el
  contexto de la IA de estrategia.
- **D9 (demo anonimizada) queda para después.** D10 sigue en su propia spec.
- **P1 y P6 entran:** filtro de relevancia en la búsqueda de mercado y regla en el debate de los C-Levels de nombrar
  sólo empresas presentes en las fuentes.

## 4. Criterios de aceptación

- **CA1.** Un usuario nuevo ve las tres preguntas núcleo antes que cualquier otra pregunta de estrategia.
- **CA2.** Con web, las tres respuestas aparecen precargadas y editables. Sin web, el usuario puede
  contestarlas a mano y seguir.
- **CA3.** Con el nivel «Empiezo», cada pregunta muestra un ejemplo y una explicación de una línea. Con
  «Documentado», se ofrece subir documentos antes de preguntar.
- **CA4.** Desde la ruta rápida y desde el onboarding completo se llega al mismo flujo. No quedan dos pantallas
  de entrada distintas.
- **CA5.** Durante la lectura siempre se ve «Paso N de M», el nombre del paso y un tiempo restante (o rango). Al
  fallar, se ve el error y qué hacer.
- **CA6.** Sin clave de IA válida, la lectura no arranca y el usuario ve cómo conseguirla. Ninguna llamada de IA
  de esa empresa usa claves de la plataforma.
- **CA7.** La clave nunca llega al navegador después de guardada, ni aparece en logs, en el historial de Inngest
  ni en respuestas MCP. Sólo el Owner la cambia o la borra.
- **CA8.** Una clave sin saldo o inválida muestra un mensaje en español con la acción a seguir, nunca un error
  crudo.
- **CA9.** Un producto se puede vincular con una línea de negocio, y la IA de estrategia lo recibe.
- **CA10.** La empresa Postin queda creada por el onboarding real, con un informe de rendimiento: qué leyó, qué
  propuso, qué estuvo mal y cuánto tardó cada paso.
- **CA11.** La demo pública no contiene nombres, cifras ni clientes reales de Postin.

- **CA12.** La pantalla de profundidad no muestra duraciones de máquina mayores que las medidas. Durante la lectura,
  el tiempo restante estimado de una lectura «A fondo» con web no supera los 3 minutos.
- **CA13.** Con la web de Postin, el paso 4 llega con al menos dos líneas propuestas (individual y agencia/empresa),
  cada una con su fuente. La persona puede confirmarlas o editarlas sin escribirlas de cero. Sin fuentes, el paso
  arranca vacío y el campo de ticket no trae ningún número.
- **CA14.** Después de aprobar segmentos, ninguno queda en una línea cuyo ticket no contenga su ACV. Los que no encajan
  en ninguna aparecen como «sin línea».
- **CA15.** Aprobar el bloque ICP no crea filas en Cuentas ni dominios. La guía de Inicio no marca «Lanza tu primera
  búsqueda» hasta que se corre una búsqueda.

## 5. Bug: «creo una empresa y después no la encuentro»

**Reporte:** Fede, con su usuario, crea empresas nuevas y no aparecen en «Tus empresas». En la captura del
2026-12-05 aparecen Postin, Empresa de prueba Nokko, Anton, Anton y Postin v3.

**Qué dice el código:**

- El alta (`src/components/org-create.tsx:63-78`) llama a `create_organization_full`. Ante un error, muestra un
  aviso.
- El selector lista lo que viene de `org_members` sin archivar (`use-me.ts:59-76`).
- La versión viva de `create_organization` **no está en el repo**: se aplicó antes del historial de migraciones
  (lo dicen `0071` y `0028`, que sólo tienen copias comentadas). No se puede leer desde acá.

**Hipótesis, de más a menos probable:**

1. **La «gemela» desvía el alta.** Si el nombre o la web se parecen a una empresa que ya tenés (por ejemplo
   «Postin v4» con la misma web que «Postin»), el botón Crear queda bloqueado y aparece «Ya tienes «Postin».
   ¿Es la misma?». Con «Entrar en ella», la app entra en la existente y no crea nada, pero el usuario cree que
   la creó (`org-create.tsx:47-62`, `org-match.ts`). El «Anton» duplicado muestra que el mensaje aparece y que
   se puede saltear con «Es otra».
2. ~~**La empresa se crea, pero Fede no queda como miembro.**~~ **Descartada (2026-12-05):** la función viva sí inserta al creador como Owner (`pg_get_functiondef`). La migración `0076` hace que el trigger de
   superadmins **saltee al creador**, porque supone que `create_organization` ya lo inserta como Owner. Si la
   versión viva no lo inserta, el creador superadmin (Fede) queda afuera y la empresa no aparece.
3. **Se creó archivada o quedó en otra cuenta o entorno.** Por ejemplo, el link de Railway del fork contra la app
   de Lovable de Fede.

**Para confirmar** (Fede, en el SQL de Lovable Cloud; son consultas de sólo lectura):

```sql
-- ¿Se crearon? ¿Quién las creó? ¿Fede es miembro? ¿Están archivadas?
select o.name, o.created_at, o.archived_at, p.email as creada_por,
       exists (select 1 from org_members m where m.org_id = o.id and m.user_id = o.created_by) as creador_es_miembro
from organizations o left join profiles p on p.id = o.created_by
order by o.created_at desc limit 15;

-- ¿Qué hace hoy la función viva?
select pg_get_functiondef('public.create_organization(text,text)'::regprocedure);
```

- Si no aparecen en la primera consulta, es la hipótesis 1 (o un error que conviene reproducir).
- Si aparecen con `creador_es_miembro = false`, es la hipótesis 2. El arreglo es una migración que inserte al
  creador y repare las membresías que faltan. Eso lo aprueba Fede, porque es su base.
- Si aparecen con `archived_at`, es la hipótesis 3.

## 6. Hallazgos que aparecieron en el camino

| ID | Hallazgo | Estado |
|---|---|---|
| H1 | Al crear una cuenta de cliente no se actualizan el selector de cuentas (60 s) ni el buscador ⌘K (30 s), así que la cuenta nueva no aparece al buscarla enseguida (`create-account.ts`). | en curso: `fix/avance-y-buscador` (además busca por nombre o web, sin acentos) |
| H2 | El aviso de empresa gemela se puede saltear y quedan duplicados («Anton» ×2). | abierto |
| H3 | La barra de subida de archivos es falsa: queda fija al 50% (`sources.tsx:281`). | abierto (D4 lectura hecho en `fix/avance-y-buscador`; la barra de subida sigue) |
| H4 | Los mensajes de error de OpenRouter le hablan al operador, no al usuario. | cerrado en `feat/onboarding-v3` (D6; falta prueba manual con una clave sin saldo) |
| H5 | **Bug de empresas reproducido (2026-12-05):** con «Postin v4» + `postinapp.com` aparece «Ya tienes «Postin». ¿Es la misma?»; «Entrar en ella» no crea nada. El SQL confirma que no hay empresas posteriores al 27/11: la causa es el aviso de gemela, no la base. | abierto: aclarar el aviso |
| H6 | En Railway (`demo/railway`) toda server function falla: falta `SUPABASE_SERVICE_ROLE_KEY` (y las claves de IA). El usuario sólo ve «Algo ha fallado…». Railway sirve para recorrer pantallas, no para onboarding, IA ni trabajos en segundo plano. | aceptado (las pruebas con IA van en nokko.ai) |
| P1 | La búsqueda de «Mercado y competidores» trae fuentes irrelevantes (MailerFind, Appinio, Pinterest, SendX). Gasta en «A fondo» sin aportar. | cerrado en `feat/onboarding-v3` (falta prueba manual) |
| P2–P5, P7, P8 | Líneas no propuestas, segmentos en otra línea, cuentas de ejemplo con dominios reales, «búsqueda hecha» falsa, ticket precargado y «30 min» falso (`informe-postin.md`). | cerrados en `feat/onboarding-v3` (falta la prueba manual en nokko.ai) |
| P6 | Un C-Level nombra una firma real que no está en las fuentes (posible invención). | cerrado en `feat/onboarding-v3` con regla de prompt (falta prueba manual) |

## 7. Abierto, para decidir con Fede

- **Conflicto con un SDD aprobado.** `docs/sdd/SDD-20261025-connections-bring-your-own-account.md` (aprobado
  por Fede el 2026-10-26) define cuentas propias **con la cuenta de NOKKO como respaldo** si no hay crédito. D5
  lo contradice para la IA. Hay que decidir si D5 aplica sólo en el fork o en el producto de Fede.
- **Otros proveedores pagos.** Apify (battlecards), Apollo, Parallel, Clay y Perplexity también corren hoy con
  cuentas de la plataforma. ¿El «sin costos para nosotros» también los cubre? Si es así, esas funciones quedan
  apagadas sin cuenta propia.
- **Consentimiento de Postin** para usar sus datos en la demo anonimizada.
- **Claves de plataforma tras D5 (anotado en el bloque 7).** Hoy no hay tareas de IA sin empresa: el camino de
  plataforma (`withPlatformAi`) existe pero nadie lo usa. Quedan dos excepciones fuera de D5, a decidir: la
  clasificación de respuestas de Gmail (`askPinned`, sólo superadmin y sin adaptador activo) sigue leyendo
  `OPENROUTER_API_KEY`; y el autopiloto y los descubrimientos automáticos de empresas sin clave fallan en cada
  corrida sin gastar (¿conviene saltearlos en silencio en vez de anotar el fallo?).
- **Costo de una lectura** del paso «Conecta tu IA» (0,05–0,30 US$) es una estimación sin medir; ajustarlo con los
  costos reales del ledger cuando haya lecturas con BYOK.

## 8. Documentación de Postin que se necesita (D8)

1. Posicionamiento y propuesta de valor (pitch o deck).
2. Planes y precios, y cuál vende más.
3. ICP actual: a quién le venden de verdad y a quién quisieran venderle.
4. Clientes y casos: 5 a 10 ejemplos, aunque sea anonimizados.
5. Competidores directos.
6. Embudo y métricas: registros, activación, paso a pago, churn (aproximadas sirven).
7. Cómo venden hoy: canales, quién vende y ciclo de venta.
8. Exportación de CRM o leads, si la tienen.

## 8b. Estado de implementación (rama `feat/onboarding-v3`, 2026-12-05)

| Bloque | Qué entró | CA y cómo se verifica |
|---|---|---|
| 1. D11 + P8 | Rangos de `reading-progress.ts` ajustados a lo medido (web 5–20 s, mercado 5–20 s, estrategia 30–75 s, debate 15–45 s; documentos 15–90 s, sin medir). La tarjeta de profundidad dice «Nokko lee en menos de N min · Tu revisión: …». | CA12: test (`reading-progress.test.ts`, A fondo con web ≤ 3 min y cada rango contiene lo medido). |
| 2. D1 + D2 + D3 | Paso nuevo «Lo básico» primero: madurez (Empiezo / Intuyo / Documentado) y las tres preguntas con ejemplo; precarga con IA desde la web (automática si hay web) o desde material pegado (Documentado). La ruta rápida de 15 min se borró: Exprés es «la ruta rápida» dentro del mismo flujo. Las respuestas van a la lectura como «Tus respuestas» y, sin lectura, se convierten en una propuesta (ICP + posicionamiento, nada inventado) que se aprueba por bloques con `applySetupItems`. Migración `0109_onboarding_basics` (columna `basics`, paso por defecto `basics`). | CA1, CA3, CA4: test (`basics-step.test.tsx`, `-onboarding.test.tsx`, `onboarding.test.ts`). CA2: test con la server function simulada; **prueba manual** de la precarga real en nokko.ai (necesita clave, ver D5). |
| 3. D12 + D13 + P7 | El extractor propone hasta 4 líneas (`business_lines`: modelo, ticket, adopción, etapa, fuente; ticket `null` si la fuente no lo da). El paso «Líneas de negocio» las muestra precargadas para Confirmar / Editar / Descartar («Completar ticket» si falta). El ticket inicial nunca sale de un segmento. Al aprobar Segmentos, cada segmento nuevo va a la línea cuyo ticket cae en su rango de ACV y cuyo modelo encaja (plg ↔ autoservicio, field/strategic ↔ comité); si ninguna, «Sin línea» visible (también en Estrategia → motions). `upsert_segment` acepta `business_line_id` (comprobado contra la empresa). | CA13: test (`proposed-lines-step.test.tsx`, `proposed-lines.test.ts`); **prueba manual** con la web real de Postin (que la IA proponga las 2 líneas). CA14: test de la regla (`proposed-lines.test.ts`). |
| 4. D14 + P5 | Los perfiles de cuenta que propone la IA ya no son ítems `create_account`: se guardan como `example_accounts` (nombre y motivo, sin dominio) del primer ICP propuesto, y Estrategia → ICP los muestra como «Ejemplos de este ICP», no como cuentas. El prompt pide `domain = null`. La guía de Inicio cuenta solo trabajos de búsqueda lanzados **en esta empresa** (antes no filtraba por empresa y sumaba Descubiertos automáticos). Migración `0110_icp_example_accounts`. No se borra ninguna cuenta existente. | CA15: test (`icp-examples.test.ts`, `guide.test.ts`, PGlite `onboarding-v3.pg.test.ts`); **prueba manual**: aprobar el bloque ICP en una empresa nueva y ver que Cuentas sigue vacía. |
| 5. P1 + P6 | La búsqueda de mercado del job usa la marca y las dos palabras que más definen a la empresa (de su web y sus respuestas) y descarta los resultados que no nombran la marca ni comparten al menos dos de sus términos; deja un hallazgo «Descarto N fuentes…». El debate de los C-Levels y el extractor llevan la regla de nombrar solo empresas presentes en las fuentes. | Test con resultados como los del informe (`market-relevance.test.ts`). **Prueba manual**: una lectura A fondo de Postin sin MailerFind/Appinio/Pinterest/SendX y sin firmas ajenas en el debate (la regla del prompt no se puede garantizar por test). |
| 6. D7 | Migración `0111_products_business_line` (`products.business_line_id`, opcional, FK compuesta con `business_lines(id, org_id)` como los segmentos: nunca otra empresa; borrar la línea deja el producto «sin línea»). Productos muestra para qué sirve cada concepto y un selector de línea por producto (se lee aparte con `select("*")`, así el catálogo y los deals siguen andando si la migración aún no está aplicada). `strategyContext` manda `productos` (nombre, precio, cobro, línea) a la IA de estrategia. | CA9: test (`product-lines.test.ts`, PGlite `onboarding-v3.pg.test.ts`); **prueba manual** del selector en Productos. |
| 7. D5 + D6 | BYOK obligatorio sólo para IA, en todas las empresas. Migración `0112_org_ai_keys`: la clave OpenRouter de cada empresa, sellada con AES-GCM (`secret-box.server.ts`, el patrón que usa PostHog; se eligió en lugar de `connection-key-crypto.server.ts` porque es el mismo cifrado de una clave de servidor y no necesita conector), tabla sin permisos para anon/authenticated y RPC `org_ai_key_status` que sólo devuelve el estado a los miembros. Sólo el Owner la guarda, cambia o borra (`ai-key.functions.ts`); al guardarla se comprueba gratis con OpenRouter (`GET /api/v1/key`) y no se guarda si es inválida o sin saldo. Toda llamada de IA de una empresa resuelve su clave en servidor (`ai-key.server.ts`): trabajos en segundo plano, autopiloto, descubrimientos, enriquecimiento, seguimiento, plays, refresco de señales, agente (app, Telegram, MCP) y server functions (empresa actual de quien llama). Sin empresa o sin clave, no sale ninguna llamada: no hay respaldo de la plataforma. Paso «Conecta tu IA» antes de la lectura (qué es, enlace a openrouter.ai/keys, costo aproximado 0,05–0,30 US$ por lectura, cifrada) y tarjeta en Conexiones; sin clave el onboarding sigue (respuestas, líneas, «Seguir sin lectura») y sólo la lectura queda bloqueada, también en servidor. Los errores dicen qué hacer con la clave de la empresa y no nombran secretos del operador; 401/402 dejan el estado guardado. | CA6: test (`ai-key-guards.test.ts`: la llamada usa sólo la clave de la empresa, sin clave no sale nada, sin empresa se rechaza; `ai-key-step.test.tsx`: lectura bloqueada y paso visible). CA7: test (`ai-key-guards.test.ts`: la clave no aparece en logs, errores, valores devueltos ni en módulos de pantallas/MCP; PGlite `onboarding-v3.pg.test.ts`: nadie con sesión lee la tabla, sólo el estado). CA8: test (`ai-key.test.ts`, `ai-key-guards.test.ts`). **Prueba manual** en nokko.ai: cargar una clave real, una lectura con ella, una clave revocada y una sin saldo. |

## 9. Fuera de alcance

Facturación de Nokko, nuevos conectores de CRM y el contenido completo del glosario (va en `specs/conocimiento/`).
