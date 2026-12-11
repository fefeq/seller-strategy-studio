# 01 - Capa de estrategia: AgileGTM OS, Octave, ZalesMachine, GTM OS

Consulta: 2026-12-11. Sin registro ni login. No usé ningún producto: todo es lo que dicen sus webs y terceros.
Convención: **HECHO** = dicho en la URL citada (el vendor lo dice; no está verificado en uso). **INFERENCIA** = mi lectura.
Profundiza el informe de Fede; no repito su matriz.

---

## 1. AgileGTM OS (SureRev AI)

### Primer valor
- HECHO: el arranque es una entrada gratis sin tarjeta: el «Competitive Capability Census». El equipo de SureRev arma tu Context Graph de categoría y competidores y te devuelve un informe que puntúa tu producto contra los competidores elegidos, clasifica capacidades en table stakes vs diferenciadores y rankea los huecos. El plan Free cubre 2 competidores y un ICP potencial. (https://www.surerev.ai/pricing, https://www.surerev.ai/)
- HECHO: pide contexto de mercado, tu set competitivo y que confirmes salidas. FAQ: «guided workflow with first output in a single session»; titular: «Go from GTM strategy to execution in 30 minutes». El CTA lleva a un informe fuera de la app (agilegtm-os.surerev.ai/competitive-capability-census-report).
- HECHO: escalera de precio: Free (2 competidores) -> Nivel 1 Census completo USD 1.500 pago único (15 competidores, descontable del Nivel 2 si se contrata el mismo año) -> Nivel 2 «Build Strategy» desde USD 1.999/mes anual -> Nivel 3 «Execute» desde USD 3.499/mes anual. (/pricing)
- INFERENCIA: no es self-serve puro; el «primer valor» lo entrega un humano/pipeline detrás ("The team builds your Context Graph"). Tiempo real hasta ver algo: sin dato (promete «minutos» en la web).

### Fortalezas concretas adoptables
1. **Confirmación por bloque + revisor nombrado + auditoría**: «No strategy data persists until you explicitly confirm it» y «No strategy change goes live without a named reviewer signing off»; queda registro de qué se generó, revisó y aprobó. (https://www.surerev.ai/)
2. **Detección de obsolescencia**: cuando cambia el dato de estrategia (p. ej. un competidor), marca como desactualizados los documentos afectados (battlecards, secuencias, decks) y propaga el cambio «en minutos». Es la forma más concreta de mostrar «la estrategia cambió». (/)
3. **Panel de «Strategy Readiness» con 5 puntajes vivos** (Positioning-Market Fit, Buyer Readiness, Competitive Displacement, Capability Gap, Price-Value Alignment). Un tablero de salud de la estrategia, no de actividad. (/)
4. **Posicionamiento como comparación de 3 caminos en 10 dimensiones ponderadas** antes de elegir; ya lo anotó Fede, pero el patrón es de pantalla: opciones lado a lado con criterios explícitos.
5. **Análisis de llamadas con 4 lentes** (demanda de capacidades, validación del ICP, inteligencia competitiva, señales de mercado) que realimenta el grafo. «Execution signals update the Context Graph». (/)
6. **Escalera de compra por entregable**: un diagnóstico gratis y chico (censo) como puerta de entrada.

### Qué elogian / critican
- HECHO: reseñas independientes: **sin dato**. Búsqueda en G2, Capterra, Product Hunt y Reddit no devolvió nada del producto (solo homónimos: Arise GTM, RevSure, Surefyre). La única mención externa es un doc de Gamma del propio SureRev (https://gamma.app/docs-robot/ao9pwo8wl9di0g0). La web muestra un testimonio (`#testimonial-steve`) que no pude leer.
- INFERENCIA: el precio (desde USD 20k/año en Nivel 2) y el tono «CRO/VP Sales» lo dejan fuera del equipo de 2-5 personas; el hueco para nosotros es el acceso.

### Cómo comunican
- Titulares: «One Context Graph. Your Entire GTM, Aligned.» · «Go from GTM strategy to execution in 30 minutes».
- A quién: CROs/VPs de Sales, Product Marketing y Founders/CEOs (hay página `/solutions/founders`). Promesa: una fuente única de verdad, versionada, de la que cuelga todo el material.
- Defensa de objeciones en FAQ: «ya uso HubSpot y Notion», «ya pago una herramienta de competitive intel», «ya tengo revenue intelligence», «ya uso una IA de redacción»; y «¿cómo sé que lo que genera la IA es exacto para el board?». Patrón útil para nuestra web.
- Inglés únicamente (HECHO: no vi versión en español).

---

## 2. Octave (octavehq.com)

### Primer valor
- HECHO: hay plan gratis (Base: 100 créditos/mes, 12 elementos, 2 playbooks; MCP incluido) según syncgtm.com (https://syncgtm.com/blog/octave-review, sep 2026). El quickstart oficial es para desarrolladores: 4 pasos, «under 5 minutes», copiar API key y correr un agente «Enrich Company» (https://docs.octavehq.com/quickstart.md).
- HECHO: para el usuario de negocio, la web lo cuenta en 3 pasos: «Build your GTM Brain» (productos, propuestas de valor, personas, casos de uso en la Library) -> «Define your Playbooks» (narrativa por segmento) -> «Activate with AI Agents». Tiempo a valor en esa página: sin dato. (https://www.octavehq.com/workflows/operationalize-your-icp-and-positioning)
- HECHO: el post de octubre 2025 suma «Refine», un chat para «enseñarle» a Octave y actualizar ICP/mensajes, y un toggle Activo/Inactivo por elemento para probar. (https://www.octavehq.com/post/octaves-gtm-context-engine-gets-souped-up)
- INFERENCIA: el arranque depende de que el usuario ya tenga la estrategia definida (syncgtm: «structures strategy rather than developing it»).

### Fortalezas concretas adoptables
1. **Sugerencias con Crear/Refinar, Aceptar/Rechazar**: el pipeline detecta un patrón repetido (una objeción nueva en varias llamadas, un competidor que gana menciones) y propone *crear* una entidad o *refinar* una existente (agregar un dolor a una persona, actualizar una narrativa de ICP, adjuntar una prueba). Aceptar aplica el cambio; Rechazar queda registrado y enseña qué es ruido. (https://docs.octavehq.com/concepts/suggestions.md)
2. **Trazabilidad de cada cambio (Revision inmutable)**: guarda antes/después, cuándo y la sugerencia de origen; permite rastrear un mensaje hasta las llamadas que lo motivaron. (misma URL)
3. **Política de auto-aprobación acotada**: umbral de confianza, tipos de entidad permitidos y tope diario. Modelo de confirmación graduado, no todo-o-nada. (misma URL)
4. **Cadena Eventos -> Hallazgos -> Insights -> Reportes**, con cada hallazgo vinculado a la entidad de la Library que toca, y los «Motion ICP» con aprendizajes que traen puntaje de confianza y cantidad de evidencias. (https://docs.octavehq.com/concepts/analytics.md)
5. **Modelo de datos legible**: Offerings, Personas, Segmentos, Casos de uso, Competidores *y Alternativas (incluye «no hacer nada»)*, Buying Triggers, Objeciones (con reencuadre y respuesta), Pruebas, Voz de marca. (https://docs.octavehq.com/concepts/library)
6. **Reportes con conteo de respaldo** («cada sección fundada en N hallazgos») y «Library Health» (huecos de cobertura).
7. **MCP en el plan gratis**: la estrategia se consume desde Claude/Cursor. Dato relevante para nuestro hueco de MCP.

### Qué elogian / critican
- HECHO: G2 muestra 4,9 con ~10-11 reseñas (https://www.g2.com/sellers/octave-hq; el detalle de G2 dio 403, no pude leer los textos). Resumen de buscador: elogian integración con Claude y soporte; cita: «Octave has been a game changer for how we approach outbound and GTM strategy» (según resumen, sin verificar en la fuente).
- HECHO (crítica, de competidores): Salesforge: «The Core plan starts at $149/month, but moving up to Boost is $499/month. That's a steep jump» (https://www.salesforge.ai/blog/octave-hq-pricing-review; Salesforge es competidor, no independiente). Syncgtm: salto de Base a Ultra (desde USD 1.500/mes anual) y «hard to predict usage» de créditos; no trae datos de contacto; integraciones nativas con Salesforce/HubSpot solo en Ultra.
- Los precios difieren entre fuentes (119/149/399/499/1.500). Para citar, ir a la página de precios oficial.
- Reddit/LinkedIn: sin dato (la búsqueda no devolvió hilos).

### Cómo comunican
- Titular: «The Context Layer that Learns» / «Build a growth engine no one can copy.» Cierre: «Learn continuously. Execute brilliantly.»
- A quién: equipos GTM, enablement, RevOps y GTM engineers. Promesa: la estrategia mejora sola con cada interacción y alimenta a todas las herramientas y agentes. Frase de diseño: «AI that works must be visible».
- INFERENCIA: vende infraestructura de contexto a quien ya opera Clay/Salesforce; no le habla a un founder sin formación comercial.

---

## 3. ZalesMachine (zalesmachine.com)

### Primer valor
- HECHO: oferta en 4 escalones (https://www.zalesmachine.com/es): ebooks USD 29; **GTM OS** USD 400/mes sin permanencia (16 herramientas de datos, 6.000 créditos/mes, se opera conversando con Claude, ChatGPT o tu agente); **Implementación** USD 1.500 pago único (4 sesiones de 1 h uno a uno, del ICP a la primera campaña, plan de 90 días); **Lead generation** desde USD 2.200/mes + USD 50 por reunión.
- HECHO: prueba de 15 días con 3.000 créditos, sin tarjeta. Tabla: 3 a 5 h/semana del equipo; primera campaña **al día 15**; call de onboarding + grupo de WhatsApp. Garantía: si no funciona, te acompañan gratis hasta la primera reunión.
- INFERENCIA: el primer valor *visible* es la campaña a los ~15 días, no a los minutos. Es lento comparado con AgileGTM; lo compensa con humano en WhatsApp.

### Fortalezas concretas adoptables
1. **Soporte por WhatsApp con el equipo** incluido en el onboarding: canal natural en LatAm. (/es)
2. **Autopsia previa a firmar**: revisan dominios, lista, mensaje o mercado antes de aceptar al cliente; filtra el fracaso antes de venderlo. (/es)
3. **Cuatro formas de trabajar, «de menos a más»** + sección «Cuál me conviene»: la web hace de selector de nivel de ayuda. Patrón de pricing/packaging para un equipo chico.
4. **WhatsApp solo después de que el prospecto respondió**: regla de canal explícita (HECHO, web en inglés). Útil si Nokko suma WhatsApp.
5. **Casos con cifra concreta** (Tapi: 210 reuniones en 6 meses; Mendel: USD 25.000+ MRR; Pomelo: 400+ h ahorradas; Visma: 30.000+ cuentas enriquecidas) en vez de citas genéricas.
6. **Se opera por chat con tu propio asistente** (Claude/ChatGPT): reduce la curva de interfaz. INFERENCIA: confirma la tendencia de «chat + MCP» que Fede ya marca.

### Qué elogian / critican
- Reseñas en G2/Capterra/Reddit/Trustpilot: **sin dato** (búsqueda en español sin resultados propios). Hay una oferta de empleo en la comunidad de Clay (agencia LatAm; clientes citados: Payoneer, Mendel, Tapi, Pomelo, Visma) (https://community.clay.com/members/63ae8d78-c665-4a31-bfdd-51381571424a). Testimonios en la web: la home no trae citas, solo casos con cifras (HECHO).
- Nota: el informe de Fede dice «aprobación humana: nada sale sin el OK del cliente»; la página que leí **no describe un proceso de aprobación** (HECHO). No lo daría por confirmado.

### Cómo comunican
- Titulares (es): «ZalesMachine: generación de leads B2B con tecnología.» · «Por qué la generación de leads B2B no te está funcionando» · «Cuatro maneras de trabajar con ZalesMachine, de menos a más».
- A quién: B2B (software, fintech, servicios) con ticket de al menos unos miles de USD/año y ciclo con reuniones; dolor: depender de referidos, cold outreach que falla, leads pagos de baja calidad. Voseo («Podés probarlo», «Terminás sabiendo operar solo»): la versión en español usa registro rioplatense (HECHO).
- Promesa: reuniones calificadas, pagás por resultado en el escalón alto.
- Ojo: es principalmente leads/outbound; ICP y posicionamiento aparecen como paso previo de la implementación, no como producto de estrategia (INFERENCIA).

---

## 4. GTM OS (SoloFrameHub) - corto

- HECHO: lanzamiento en Product Hunt «GTM OS: AI Sales Execution for Founders - From founder context to the next sales move and team handoff». Maker: Mike Sullivan. Tracción: el tracker reporta 0 upvotes y 1 comentario; sin reseñas (https://www.producthunt.com/p/gtm-os-2/gtm-os-ai-sales-execution-for-founders, https://hunted.space/product/gtm-os-2).
- Primer valor: la página no describe onboarding. El maker dice que se empieza por ICP y posicionamiento, luego práctica, acciones de pipeline y experimentos. Precio: sin dato salvo código PH del 30% los primeros 3 meses.
- Fortalezas adoptables: (1) **«Today Queue»** que prioriza el siguiente movimiento comercial desde el contexto del negocio; (2) **«Sales Handoff»**, contexto usable para el siguiente vendedor (útil cuando entra la primera contratación); (3) **Solo Advisor AI** que convierte cada sesión de coaching en acciones con seguimiento; (4) artefactos de ICP/posicionamiento versionados; (5) roleplay con compradores DISC con puntaje (el informe de Fede ya lo marca como brecha). Fuente de todo: autodescripción del vendor.
- Crítica/elogio de usuarios: **sin dato**. Cuidado: un Substack de Koen Stam también se llama «GTM OS»; no es el mismo.
- Comunicación: a founders técnicos solos; promesa «del contexto del founder al próximo movimiento». «50 cursos en cada idioma» (listado PH): idioma del producto sin dato.

---

## Fortalezas para adoptar

| # | Fortaleza | Quién | Problema del usuario que resuelve | Evidencia |
|---|-----------|-------|-----------------------------------|-----------|
| 1 | Sugerencias Crear/Refinar con Aceptar/Rechazar; el rechazo se registra y enseña | Octave | «Mi estrategia quedó vieja y no sé qué cambiar»; la IA propone, la persona decide | docs.octavehq.com/concepts/suggestions.md (HECHO) |
| 2 | Historial de revisiones inmutable: antes/después + sugerencia de origen + llamadas que la motivaron | Octave | «¿Por qué cambió este mensaje?»; confianza en el aprendizaje | docs.octavehq.com/concepts/suggestions.md (HECHO) |
| 3 | Marcar como «obsoleto» los materiales afectados cuando cambia un bloque de estrategia | AgileGTM OS | Material viejo circulando tras un cambio de rumbo | surerev.ai home, «staleness detection» (HECHO) |
| 4 | Auto-aprobación acotada (umbral de confianza, tipos permitidos, tope diario) | Octave | Fatiga de aprobar todo con equipo de 2-5; mantiene control humano | docs.octavehq.com/concepts/suggestions.md (HECHO). Adaptación a Nokko: INFERENCIA |
| 5 | Tablero de «salud de la estrategia» (5 puntajes) y «Library Health» (huecos de cobertura) | AgileGTM OS / Octave | «¿Mi estrategia está completa y cuánto me creo?» | surerev.ai home; docs Octave insights/analytics (HECHO) |
| 6 | Puerta de entrada gratis y acotada (censo con 2 competidores), con escalera de pago | AgileGTM OS | Tiempo a primer valor y miedo a comprometerse | surerev.ai/pricing (HECHO) |
| 7 | Hallazgos con puntaje de confianza y conteo de evidencias; informes «fundados en N hallazgos» | Octave | Desconfianza ante conclusiones de IA sin respaldo | docs.octavehq.com/concepts/analytics.md (HECHO) |
| 8 | Onboarding con humano por WhatsApp y selector de nivel de ayuda «de menos a más»; casos con cifras | ZalesMachine | Founder sin formación comercial que se traba sin acompañamiento | zalesmachine.com/es (HECHO) |
| 9 | Alternativas en el modelo de competencia, incluido «no hacer nada», y objeciones con reencuadre y respuesta | Octave | Founder que no sabe contra quién compite en realidad | docs.octavehq.com/concepts/library (HECHO) |
| 10 | «Today Queue» + Sales Handoff + sesión de coaching convertida en acciones | GTM OS (SoloFrameHub) | «¿Qué hago hoy?» y paso de la estrategia a la 1.ª contratación | producthunt.com/p/gtm-os-2 (HECHO, sólo vendor) |

### Lectura para Nokko (INFERENCIA)
- Ninguno de los cuatro muestra, en lo que pude leer, un recorrido «esto pasó -> proponemos cambiar tu estrategia» pensado para founders novatos con confirmación humana y en español con «tú». Octave lo hace mejor (suggestions + revisions) pero para GTM engineers y a USD 1.500+/mes.
- Pendientes de verificar en prueba real: el flujo de aprobación de ZalesMachine, los textos de reseñas de G2 de Octave (403) y el testimonio de AgileGTM.
