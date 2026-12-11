# 02 · Suites que más se solapan: Apollo, HubSpot Breeze, Attio

Consultado el 2026-12-11 por web, sin registro ni login. Nada probado en producto. Convención: **HECHO** (con URL) vs **INFERENCIA**. «Sin dato» donde no apareció.
Limitaciones: los artículos de ayuda de Apollo (knowledge.apollo.io) y las páginas de G2 devolvieron 403 al fetch directo; Apollo se apoya en su newsroom, su revista y el resumen de búsqueda. No encontré hilos de Reddit utilizables; las citas de usuarios vienen de G2 vía blogs de terceros (varios son competidores del producto citado, ojo con el sesgo).

---

## 1. Apollo (AI Assistant + AI Context Center)

### Primer valor para un equipo chico
- HECHO: el AI Assistant salió el 2026-03-04 tras beta desde oct 2025; gratis como oferta introductoria en Basic, Pro y Org; el plan Free tiene hasta 5 chats. https://www.apollo.io/newsroom/announcements/apollo-launches-ai-assistant-powering-end-to-end-agentic-workflows-in-the-first-ai-native-all-in-one-gtm-platform
- HECHO: el Context Center se configura en Settings > AI context center: pegás la URL de tu web, Continue, y queda compartido para toda la cuenta. Solo lee el dominio principal (ignora rutas). Se pueden sumar productos/servicios después y elegir cuál usar como contexto. https://knowledge.apollo.io/hc/en-us/articles/30893173191309
- HECHO: ahí vive el ICP; el agente arma la búsqueda desde ahí, sin repetir cargo/industria/tamaño en cada prompt. https://www.apollo.io/magazine/how-to-use-the-apollo-agent
- HECHO: «explorar leads» es gratis en todos los planes; guardar contactos, secuencias y workflows exige Professional u Organization. Misma fuente.
- Pasos hasta algo útil (5 prompts de su guía, «unos minutos por tarea»): 1) conectar el agente (Claude/ChatGPT/otro) y loguear una vez; 2) cargar Context Center con URL; 3) prompt de búsqueda → lista guardada con motivo de encaje. Tres pasos reales antes del primer resultado.
- INFERENCIA: para alguien sin formación comercial el primer valor es bueno (una URL basta), pero se topa con el muro de plan pago apenas quiere guardar y secuenciar.
- Resultado más débil con empresas de nicho: «sparse external data» es la causa que Apollo reconoce (misma doc del Context Center). Lo que ya existe no se reescribe: los cambios aplican solo hacia adelante.

### Fortalezas concretas (qué hacen y cómo se ve)
1. **Estimación de crédito antes de gastar.** Antes de cada búsqueda o scoring, pantalla con costo a aprobar; después, lista guardada con una razón de encaje por persona. HECHO: https://www.apollo.io/magazine/how-to-use-the-apollo-agent
2. **Puntuación con señales visibles.** Puntúa por probabilidad de respuesta con señales (financiación reciente, líder nuevo, crecimiento del equipo), guarda el score en el registro y muestra el top 3 con sus señales. HECHO, misma fuente. Contraste con Nokko: puntuar contra el ICP, no contra probabilidad de respuesta.
3. **Borradores con el dato que los sostiene.** Emails de menos de 100 palabras, cada uno con un hecho público y a la vista. No guarda, no envía, no gasta créditos. HECHO, misma fuente.
4. **Un solo paso de aprobación que lista todo.** Antes de programar: remitente, nombres de secuencias y ventana de envío; después, cada hora programada. HECHO, misma fuente.
5. **Workflow semanal apagado por defecto.** Resumen del flujo, links para editar cada paso, estado «apagado» hasta que apruebes; tope de créditos por corrida (30). HECHO, misma fuente.

### «Envía con un clic» sin automatizar del todo
- HECHO: los pasos manuales (email manual, llamada, LinkedIn, acción) generan una tarea para el rep; los emails automáticos no. El contacto no avanza hasta completar u omitir la tarea. Pantalla «Tasks» agrupada por tipo. https://knowledge.apollo.io/hc/en-us/articles/28705458602125 · https://knowledge.apollo.io/hc/en-us/articles/4409231193101
- HECHO: el email manual llega con plantilla precargada y el rep lo revisa y envía; el AI Assistant puede redactarlo o refinarlo. https://www.apollo.io/blog/create-your-most-successful-sales-sequence-in-apollo-and-streamline-engagement/
- HECHO: LinkedIn no se completa solo; se hace con la extensión de Chrome (sesión activa en LinkedIn) o desde la vista «LinkedIn Tasks». https://knowledge.apollo.io/hc/en-us/articles/5646233248269
- Sin dato: que el borrador se abra en Gmail. El envío es desde Apollo con el buzón conectado.

### Conector HubSpot (qué se espera como mínimo)
- HECHO: hay dos niveles. «HubSpot CRM» sincroniza en ambos sentidos contactos, cuentas, deals y actividades; «Data Enrichment» solo enriquece lo existente. https://knowledge.apollo.io/hc/en-us/articles/19745130546573-HubSpot-Integration-Overview
- HECHO: mapeo de campos por objeto (contactos, cuentas, deals), con creación de campo personalizado si no hay equivalente; push/pull configurable por objeto; deals usa las etapas de HubSpot y desactiva crear etapas nuevas en Apollo. https://knowledge.apollo.io/hc/en-us/articles/4416676239117
- HECHO, trampas conocidas: propiedades de solo lectura, desplegables con valores que no coinciden, teléfonos por tipo, y actividades que fallan si el registro asociado no existe (empujar primero contactos/cuentas/deals). Misma fuente.
- HECHO: ventana de 6 horas tras activar para configurar sync y mapeo antes de que se mueva nada (página de marketing https://www.apollo.io/apollo-hubspot).

### Qué elogian y critican (equipos chicos)
- Elogio: «The search filters and enrichment are strong, which saves a lot of time» https://www.g2.com/products/apollo-io/reviews/apollo-io-review-11713854 · «implementation is easy» https://www.g2.com/products/apollo-io/reviews/apollo-io-review-11668008
- Crítica de complejidad: «a learning curve because there are so many features» https://www.g2.com/products/apollo-io/reviews/apollo-io-review-11977322 ; interfaz «cluttered» según https://insidea.com/software/apollo-io
- Crítica de calidad de datos: «The information is incorrect. It's wrong more often than not.» https://www.g2.com/products/apollo-io/reviews/apollo-io-review-11733701 ; peor fuera de EE. UU. (INSIDEA, misma URL).
- Crítica de precio/créditos: «Credits that do not roll over, extra charges in subsequent months, and no refunds» (G2 vía findstack, https://findstack.com/products/apollo-io/reviews?page=24); Organization exige 3 asientos (findstack).
- Un reviewer de Capterra «never uses the built-in AI agent» (vía búsqueda; URL de Capterra https://www.capterra.com/p/158696/Apollo/reviews/).
- Oportunidad (INFERENCIA): datos y créditos flojos fuera de EE. UU. y para pymes chicas; el comprador de España/LatAm tiene peor cobertura. Nadie critica la estrategia porque Apollo no la ofrece.

---

## 2. HubSpot Breeze (Prospecting Agent, Smart Deal Progression, Breeze Assistant)

### Primer valor para un equipo chico
- HECHO: el Prospecting Agent exige Super Admin o permiso de agente, activar interruptores de IA (datos del CRM, conversaciones, archivos) y crear «plays» (instrucciones de investigación y outreach). https://knowledge.hubspot.com/prospecting/use-the-prospecting-agent
- HECHO: recorrido documentado: configurar agente y plays → inscribir registro → revisar emails generados → «Start outreach». Sin tiempo estimado. Misma fuente.
- HECHO: Smart Deal Progression se configura en Agent Hub en 3 pasos (conectar transcripciones de reuniones, captura inteligente de datos, contexto: metodología, personas, plan de deal). Requiere beta pública, Notetaker o Zoom/Teams/Meet con transcripción, asiento Sales/Service y Hub Professional o Enterprise. https://knowledge.hubspot.com/records/move-deals-forward-with-deal-progression
- INFERENCIA: es el onboarding más pesado de los tres: plan caro + admin + transcripciones + créditos. Pierde un founder solo.
- HECHO: Breeze Assistant es gratis en todos los planes, con límites (~30 pedidos/min, ~1.000/día) y no sirve para investigación profunda (eesel, bloguero competidor): https://www.eesel.ai/blog/is-hubspot-breeze-worth-it

### Fortalezas concretas
1. **Plays con botón Test.** En el editor del play, «Test» genera outreach de muestra para un contacto elegido antes de activar nada. Tope diario de contactos sugeridos por play. HECHO: https://knowledge.hubspot.com/prospecting/use-the-prospecting-agent
2. **Outreach queue con razón de contacto.** Lista de empresas recomendadas con sus señales (empleo, rondas, tecnología), motivo para escribir y contactos sugeridos; por contacto se elige play, se revisan emails, se regenera uno o todos, se edita y se da «Start outreach». HECHO, misma fuente.
3. **Tarjeta «Catch-up» en el deal.** Muestra próximas mejores acciones, sugerencias de actualización del CRM, última y próxima actividad, salud del deal (score). Cada acción abre algo ejecutable: redactar email (ventana precargada con destinatario, asunto y borrador), agendar reunión (título/hora/asistentes precargados), preparar reunión, crear tarea, copiar. «Re-engage» aparece con 14+ días sin actividad. HECHO: https://knowledge.hubspot.com/records/move-deals-forward-with-deal-progression
4. **Aceptar o descartar campo por campo.** «Review N suggestions»: valor actual vs. sugerido, check o X, y «Approve all». Se filtra por dueño o fecha. Misma fuente. Es el patrón de «toda escritura de IA se confirma», con un clic por campo.
5. **Metodología como columna vertebral.** Plantillas BANT, MEDDIC, SPICED, SPIN o MEDDPIC, o propia; cada paso se liga a una propiedad del deal; una tarjeta muestra el avance del deal contra esos criterios. HECHO, misma fuente. Ojo: Nokko ya tiene MEDDPICC con stage gate; esto valida el enfoque, la diferencia es el deal desk.
- HECHO: al lanzar (2026-04-14) Smart Deal Progression analiza la transcripción tras cada llamada y propone actualizar CRM, redactar follow-up y listar action items. https://www.hubspot.com/company-news/spring-2026-spotlight

### «Envía con un clic» sin automatizar del todo
- HECHO: el Prospecting Agent tiene modo «review before sending»: retiene cada mensaje hasta aprobarlo; el remitente asignado recibe una notificación en la app cuando hay borrador. Modo «agente decide pasos» o secuencia fija. https://knowledge.hubspot.com/prospecting/use-the-prospecting-agent
- HECHO: en secuencias, el email manual es un recordatorio; para que quede enlazado e incluido en reportes hay que completarlo desde una cola de tareas o el registro del contacto, donde se abre el compositor con la plantilla. https://knowledge.hubspot.com/sequences/create-and-edit-sequences
- HECHO: pasos de LinkedIn son recordatorios manuales (requiere Sales Navigator); al completar la tarea se abre el perfil, pero «el mensaje no se completa solo» en el pop-up. https://blog.hubspot.com/sales/linkedin-automation
- HECHO: «Write a reply for me» en un email del deal redacta con objetivos, riesgos e hilos previos; se revisa, edita y envía. La extensión de Gmail/Outlook ofrece aprobar/rechazar propiedades. Misma doc de deal progression.
- Lección (INFERENCIA): HubSpot no pre-rellena LinkedIn; el registro del toque queda ligado a completar la tarea en su cola. Es el hueco donde Nokko puede hacerlo mejor (mailto/compose con texto + registro al volver).

### Conector HubSpot (mínimo esperado)
HubSpot es el CRM, así que acá va lo que exige integrarse con él.
- HECHO: acceso solo por OAuth 2.0; el listado en el marketplace exige OAuth como único método y scopes mínimos. https://developers.hubspot.com/docs/apps/developer-platform/list-apps/listing-your-app/app-marketplace-listing-requirements.md
- HECHO: webhooks a nivel de app; suscribibles contactos, empresas, deals, tickets; v4 con journal que se consulta (sin URL destino); firma `X-HubSpot-Signature` (SHA-256). Scope por objeto (ej. `crm.objects.contacts.read`). https://developers.hubspot.com/docs/api-reference/latest/webhooks/guide
- Sin dato: scopes exactos de deals y engagements (no verificados).
- Mínimo razonable, tomando el nivel de Apollo (INFERENCIA): lectura inicial de contactos, empresas, deals y etapas; mapeo de etapas del pipeline; escritura de notas/actividades hacia HubSpot; asociaciones (contacto-empresa-deal) respetadas; campos propios para MEDDPICC y estado; push de actividades solo cuando existe el registro asociado; log de errores visible. Empezar en solo lectura + escritura de notas ya cubre «vivir encima» sin pisar el CRM.

### Qué elogian y critican
- Precio: Prospecting Agent a 100 créditos por lead recomendado (~1 USD); créditos 10 USD/1.000 en mensual, 9 en anual, vencen a fin de mes. https://www.hubspot.com/company-news/hubspots-customer-agent-and-prospecting-agent-now-you-pay-when-the-task-is-complete y https://www.eesel.ai/blog/is-hubspot-breeze-worth-it
- Crítica: la mayoría de agentes exige Professional (800+ USD/mes) o Enterprise; «sin guardarraíles de gasto» y un usuario reportó quemar miles de dólares al enriquecer una lista grande (eesel, fuente competidora; no verificado). Misma URL.
- Estimación de un blog competidor: 120-180 USD/mes en créditos para 2-3 reps (https://www.vantagepoint.io/blog/hs/hubspot-breeze-prospecting-agent-credits-pricing-guide, INFERENCIA de un tercero).
- Cita de Reddit citada por eesel: «there are far better point solutions available, but it's good enough».
- Elogio: Breeze Assistant gratis para resumir hilos, crear tareas y preparar reuniones (eesel).
- Oportunidad (INFERENCIA): costo impredecible por crédito y plan caro; Nokko con tope mensual por empresa y «sin dato en vez de inventar» responde exactamente a esa queja.

---

## 3. Attio (Ask Attio, Web Agent, Custom Agents, Workflows)

### Primer valor para un equipo chico
- HECHO: conectar email y calendario «takes minutes» y arma la base de contactos con tu historial; imports desde Salesforce, HubSpot, Pipedrive, Zoho y CSV; el reviewer dice «funcional en un día». https://www.techradar.com/pro/software-services/attio-crm-review
- HECHO: el modelo de datos en blanco exige planificar; primera hora «like staring at a blank Notion page» (misma fuente). Curva alta según G2 (vía búsqueda: https://www.g2.com/products/attio/reviews).
- HECHO: plan Free hasta 3 usuarios; Plus 29-36 USD/usuario/mes; Pro 69-86 con Call Intelligence y secuencias (secuencias solo en Pro+). Misma TechRadar.
- INFERENCIA: valor rápido por el historial de email; el valor de IA llega después, con workflows armados a mano o por Ask Attio.

### Fortalezas concretas
1. **Aprobación del workflow armado.** Describís el objetivo en Ask Attio y el workflow ensamblado te llega para aprobarlo antes de correr. HECHO: https://attio.com/platform/agents
2. **Traza por ejecución en el registro.** Cada corrida muestra estado (Running/Completed) y, en el registro, qué leyó, decidió e hizo cada agente; se puede pausar y re-ejecutar una corrida. Los workflows corren con los permisos del usuario asignado. HECHO, misma fuente.
3. **Cadena enriquecer → puntuar → rutear → redactar.** Ejemplo oficial: al crear un deal, Web Agent investiga, un Custom Agent puntúa y asigna AE, entra a lista Enterprise/SMB y se redacta el outreach. HECHO, misma fuente.
4. **Prompts compartibles.** Se comparten prompts personalizados con usuarios, equipos o todo el workspace desde Settings de Ask Attio. HECHO: https://attio.com/changelog/2026/updates-to-ask-attio (según búsqueda; cita no verificada en la página).
5. **Agentes con nombre y tarea (Briefing, Follow-Up, Pipeline Review, Win/Loss, Churn Risk).** Listados en la web de agentes; el detalle no está descrito. HECHO solo como oferta; funcionamiento: sin dato.
- HECHO: contexto personal y de workspace («enseñale cómo trabajás») y Suggestions que recomienda el siguiente paso; MCP propio. https://attio.com/help/reference/attio-ai
- HECHO: Ask Attio acepta modelos elegibles (Opus 4.7, Sonnet 4.6, Gemini; en sept 2026 Opus 5.5, GPT 6 Sol). https://attio.com/changelog/2026/changelog-september-23-2026

### «Envía con un clic» sin automatizar del todo
- HECHO: «Outbound» se describe como redactar y enviar secuencias; la web no aclara si el envío requiere aprobación por paso. https://attio.com/platform/agents. Algunos agentes «only queue plays for the team to run».
- HECHO: las secuencias multipaso son de Pro+; Plus manda 1.000 emails/mes. TechRadar.
- Sin dato: borrador abierto en Gmail/LinkedIn y registro de toque. Attio no tiene sync nativo de LinkedIn (TechRadar).

### Conector HubSpot
- HECHO: Attio importa desde HubSpot (migración de una vez), no declara sync continuo en lo que encontré. Sin dato sobre sync bidireccional.
- HECHO: se integra vía MCP con Notion Custom Agents y ChatGPT. https://attio.com/changelog/2026/changelog-april-29-2026
- INFERENCIA: Attio compite como reemplazo del CRM, no como capa encima. Un founder que ya vive en HubSpot es cliente del conector de Nokko, no de Attio.

### Qué elogian y critican
- Elogio: fácil de usar y personalizable; relacionales útiles para equipos que se mueven rápido (G2, resumen de búsqueda: https://www.g2.com/products/attio/reviews).
- Crítica: curva y setup largo; integraciones nativas limitadas; mejoras pendientes de email (G2/Top10: https://www.top10.com/crm/reviews/attio).
- Crítica: créditos de IA se agotan con automatizaciones complejas y frenan workflows a mitad de mes (TechRadar).
- Crítica: «no soporte telefónico», sin LinkedIn nativo (TechRadar).
- Switchers: «we switched off from hubspot and weren't impressed», por servicio y poca documentación (https://www.growigami.com/compare/attio-vs-hubspot, no verificado en origen); otro volvió a HubSpot porque ya tenía todo configurado ahí. Dificultad para escalar más allá de ~50 personas.
- Oportunidad (INFERENCIA): «hoja en blanco» y modelo de datos a diseñar son justo el dolor de quien no sabe vender; Nokko trae estrategia y estructura ya definidas (ICP, MEDDPICC, etapas).

---

## Fortalezas para adoptar

| # | Fortaleza | Quién | Problema del usuario | Evidencia |
|---|-----------|-------|----------------------|-----------|
| 1 | Estimar costo antes de cualquier acción de IA y aprobarlo; lista guardada con «por qué encaja» | Apollo | Miedo a gastar sin control y a puntuaciones opacas | https://www.apollo.io/magazine/how-to-use-the-apollo-agent |
| 2 | Tarjeta «Catch-up» por deal: próxima acción ejecutable (borrador precargado, reunión precargada, tarea) | HubSpot | No saber qué hacer con cada deal | https://knowledge.hubspot.com/records/move-deals-forward-with-deal-progression |
| 3 | Aceptar/descartar sugerencias campo por campo con «Approve all» y filtro por dueño | HubSpot | Revisar cambios de IA sin leer todo; CRM sucio | misma URL |
| 4 | «Test» del play: ver un borrador de muestra antes de activar; tope diario por play | HubSpot | Activar automatizaciones a ciegas | https://knowledge.hubspot.com/prospecting/use-the-prospecting-agent |
| 5 | Workflow o automatización creado apagado y con resumen editable; tope de créditos por corrida | Apollo | Un flujo recurrente que gasta sin avisar | https://www.apollo.io/magazine/how-to-use-the-apollo-agent |
| 6 | Traza por corrida visible en el registro (qué leyó, decidió y hizo el agente); pausar y reejecutar | Attio | Desconfianza en qué hizo la IA | https://attio.com/platform/agents |
| 7 | Cada borrador con el dato público que lo sostiene (una frase, visible) | Apollo | Mensajes genéricos que el founder no sabe juzgar | https://www.apollo.io/magazine/how-to-use-the-apollo-agent |
| 8 | Aprobar el plan armado desde un objetivo en lenguaje natural antes de ejecutarlo | Attio | Founder sin método comercial que no sabe pedir | https://attio.com/platform/agents |
| 9 | Mapeo de campos y etapas por objeto con log de errores y orden de push (primero registros, después actividades) | Apollo | Sync que falla sin explicación | https://knowledge.apollo.io/hc/en-us/articles/4416676239117 |
| 10 | Sin monto ni plan inesperado: precio fijo o tope mensual visible (ya es ventaja de Nokko; usarlo en copy) | HubSpot / Apollo | Créditos que vencen, 800+ USD/mes, sorpresas | https://www.eesel.ai/blog/is-hubspot-breeze-worth-it |
