# Patrones de UI para Nokko — referencias de Mobbin (web)

Fuente: MCP de Mobbin (search_flows / search_screens), 2026-12-11. Nada guardado en colecciones.
Los resultados son de capturas de Mobbin; la descripción sale de lo que mostraba cada pantalla.
Cobertura: Apollo, HubSpot, Pipedrive, Attio y Twenty aparecen en kanban y borradores. Linear y Notion no salieron
en estas búsquedas. Para insights con antes/después no hay buena referencia directa (ver 4).

## 1. Onboarding que lee la web y propone para aprobar
- Ferndesk, Onboarding (updated), flujo de 14 pantallas.
  https://mobbin.com/flows/668cd57f-9e1f-4f10-90db-272ce500b0a6?tab=screens
  Pantalla «Where are your docs?»: un solo campo de URL + «Start fresh» como salida. Pantalla siguiente lista lo que
  hará la IA («Browses your website to learn your product»).
  Copiar: pedir solo la URL y decir en 3 líneas qué va a leer la IA antes de correr. Baja la ansiedad y da primer valor rápido.
- AirOps, Onboarding (15 pantallas): «Brand URL» + «Personalize your workspace» (nivel de experiencia con IA) y luego
  una pantalla de diagnóstico propio («Your competitors are outperforming you…») con 3 números.
  https://mobbin.com/flows/291bfdcc-6007-4851-8662-80e93c321431?tab=screens
  Copiar: cerrar el onboarding con un diagnóstico corto (3 cifras) calculado sobre la web, antes del dashboard. Es el «aha».
- Searchable, Onboarding (29 pantallas): selector de alcance en lista A–E con descripción por opción
  («Global», «Nationwide», «Regional», «Local»).
  https://mobbin.com/flows/f442497d-602d-4b3a-9394-6b75762cc70f?tab=screens
  Copiar: para validar cada hallazgo de la IA (ICP, mercado), opciones con letra y una línea explicativa, no formularios libres.
  Ojo: 29 pantallas es demasiado para equipos de 2 a 5; Nokko debe quedarse en ~5.

## 2. Cola diaria de decisiones / bandeja de aprobación
- Canny, Autopilot (pantalla de sugerencias).
  https://mobbin.com/screens/f3ae6f8a-3f86-4c32-85a5-eb9e762b469f
  Tabla de sugerencias con acciones por fila («Looks good», «Merge», «Move», «Delete») y toast
  «Cleared from queue — Undo» abajo. Copiar: el toast con Undo como deshacer, en vez de modal de confirmación.
- Wix, AI Marketing Agent (panel «Ready for approval»).
  https://mobbin.com/screens/3d65e1ae-6d3f-417f-a242-265a64072cd8
  Estado vacío «You're all caught up» con ilustración, tabs por tipo (SEO, Social, Emails) y «Required actions» al costado.
  Copiar: el estado «estás al día» explícito y, debajo, acciones recomendadas para no dejar la pantalla muerta.
- Cofounder, Agent Workspace (aprobar contenido).
  https://mobbin.com/screens/666ce02d-80fc-49a0-993b-a131ff8fa168
  Pie fijo con «Approve 1 selected request» / «Reject» y campo de feedback opcional al rechazar («Tell the agent what
  to change»). Copiar: el rechazo con motivo opcional que realimenta a la IA, y la aprobación con edición previa
  («Edited — approval will run with your changes»).
- Complemento: Peec AI, Actions > Impact (https://mobbin.com/screens/a33f472c-a45f-4a1d-bcab-6aa85d66c70e): lista Todo/History
  con ✓ y ✕ por fila; el historial es la pestaña vecina. Sirve para el «deshacer» a largo plazo.

## 3. Pipeline kanban con salud del deal y riesgo
- Pipedrive, Deals kanban.
  https://mobbin.com/screens/f0252e28-9dd0-47e3-a73f-4521e629db97
  Tarjetas mínimas (nombre, empresa, monto) con triángulo amarillo de advertencia en las que tienen problema
  (sin actividad) y total por columna. Copiar: un solo icono de alerta en la tarjeta, sin puntaje numérico.
- HubSpot, Deals board.
  https://mobbin.com/screens/d0daba10-b459-4c3a-9394-6b75762cc70f
  Tarjeta con punto de color + «Low/High» de prioridad, «No activity for 2 days» y «No activity scheduled» en texto;
  pie de columna con Total y Weighted. Copiar: el riesgo dicho en palabras («sin actividad hace 2 días»), más claro que un color solo.
- Attio, Pipeline (vista Sales).
  https://mobbin.com/screens/d4ecf3a9-d177-42ea-83e2-d1d8f92a82f2
  Menú «Visible attributes» para elegir qué filas muestra la tarjeta (close confidence, valor, fecha, owner).
  Copiar: tarjeta con 3 datos por defecto y que cada equipo agregue más; Attio también usa estrellas para confianza de cierre.
- Alternativas: Apollo Deals (https://mobbin.com/screens/e6e1045a-9c10-4578-9bcf-ea3b6c72b0c7, tarjeta densa, menos recomendable),
  Lightfield (https://mobbin.com/screens/582464c2-f4b2-4ad1-b267-804451ee22d4, panel Display con Last interaction/Next steps).

## 4. «Esto pasó → proponemos cambiar tu estrategia»
Hueco: Mobbin no devolvió ninguna pantalla que combine insight + antes/después + cambio propuesto. Lo más cercano:
- Xero, Analytics > Insights (beta).
  https://mobbin.com/screens/c9072ade-ef2a-4821-bb0a-c70096d7a254
  Chips de pregunta («Explain the trends in my income and expenses», «How can I improve profit») que generan un resumen en
  viñetas con iconos (pico, concentración, impacto positivo) + disclaimer de IA + pulgares. Copiar: viñetas cortas «qué pasó»
  y pregunta-botón como siguiente paso; falta el botón de acción, que Nokko debe agregar.
- Semrush, Site Audit > Compare Crawls.
  https://mobbin.com/screens/6e24931e-b760-465c-bd6b-1206b5056764
  Tabla de dos fechas con columnas «Fixed» y «New». Copiar: comparar antes/después con dos columnas y deltas «arreglado/nuevo».
- Peec AI Impact (ver 2): cada acción recomendada se aprueba o descarta en una línea.
Recomendación: componer el recorrido con 3 piezas: viñetas de Xero + tabla antes/después de Semrush + aprobar/descartar de Canny.

## 5. Borrador listo para enviar con un clic y registro del toque
- Rox, chat con panel «Draft Email».
  https://mobbin.com/screens/330e77d6-ccbb-496e-a789-2348fc4de980
  Tarjeta de borrador en el chat; al abrirla, editor a la derecha con botones «Save style» y «Connect Email».
  Copiar: borrador en panel lateral editable, con la IA explicando destinatario y razón arriba.
- Unify, cola de inscripción (Enrollment queue).
  https://mobbin.com/screens/29fc7def-3c55-471a-8e50-b597fbf6e8f8
  Lista de contactos con check, borrador por paso, y barra flotante «Enroll now» / «Mark not ready».
  Copiar: revisar borrador por contacto y la acción de «no está listo» sin borrar.
- HubSpot, compositor de email sobre el contacto.
  https://mobbin.com/screens/482f3779-11f3-46f7-90b0-c53e5fe4fe90
  Casilla «Create a To-do task to follow up» con fecha («In 3 business days») junto a Send, y la actividad aparece en el timeline.
  Copiar: crear el seguimiento y registrar el toque en el mismo gesto de envío.
- Complemento: Pipedrive Email tab (https://mobbin.com/screens/648d7d1f-8613-4474-8276-1a3007976b7f) con «Write my email» y
  contexto de la organización al costado. Nokko abre Gmail/LinkedIn fuera: sumar un botón «Ya lo envié» para registrar el toque.

## 6. Panel de métricas para founder no experto
- Ferndesk, Reporting > AI Answers.
  https://mobbin.com/screens/ec950c92-ce44-47f9-8c85-9d9648590a4c
  Solo 3 cifras (total, positivas, negativas), cada una con una frase que dice qué mide («Conversations with positive
  feedback»), y la tabla de detalle abajo. Copiar: número grande + descripción de una línea. Es el patrón más cercano al objetivo.
- Sentry, Base dashboard.
  https://mobbin.com/screens/2818819b-b4a3-4271-9403-41227413ad23
  Dos tarjetas de número grande (Crash rates 3.8%, Crash total 79) y una tabla de estados. Copiar: pocos números grandes arriba.
- QuickBooks, Business at a glance.
  https://mobbin.com/screens/a1576a19-53f6-498d-80a7-02ece64072d8
  Tarjetas con delta («Up 100% from FY25») y enlace de acción en la misma tarjeta («Categorise 5 transactions»); espacio
  de «Smart suggestions». Copiar: cada número con su acción siguiente y el delta contra el período anterior.
- Evitar para este público: Mixpanel y Tines (https://mobbin.com/screens/5e11ed1d-ede3-4aab-bb71-6a9a379679a5), demasiado densos.

## Resumen de decisiones sugeridas
- Onboarding: URL única + diagnóstico de 3 cifras, aprobación por puntos con opciones A–E.
- Cola: Undo por toast, estado «al día», rechazo con motivo opcional.
- Kanban: 3 datos por tarjeta, riesgo en texto («sin actividad hace N días») con un icono de alerta.
- Insights: sin referencia fuerte; armar a medida (viñetas + antes/después + aprobar).
- Toques: botón de enviar fuera + «Ya lo envié» que registra el toque y agenda seguimiento.
- Métricas: 3 a 4 números grandes con frase explicativa y delta.
