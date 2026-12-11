# 05 · Producto: qué pulir y en qué orden (Fede, socio de producto, MODO POTENCIAR)

Fecha: 2026-12-11. Base: 00-informe-fede.pdf (main al 18 nov), 01–04 de esta carpeta, `docs/estado-actual.md`,
`docs/audits/hallazgos.md`, specs `cola-unica`, `onboarding-v2`, `tope-ia-usd`.
Vara: que un equipo B2B de 2 a 5 personas (España/LatAm) adopte Nokko y no lo abandone: primer valor rápido,
confianza y el bucle estrategia → ejecución → aprendizaje a la vista. Primero unificar y después sumar amplitud.
Convención: **HECHO** = está en un archivo o hallazgo citado · **INFERENCIA** = lectura mía · «sin dato» = no hay.

## 1. Lo que ya ganamos y hay que hacer visible

1. **El bucle completo en un solo producto.** HECHO: ninguno de los 7 de la matriz cierra estrategia → deal desk →
   medición → cambio de estrategia (00, p. 10). INFERENCIA: hoy está repartido entre Métricas, el informe semanal,
   el Asesor GTM y `strategy_changes`, así que el usuario no lo percibe como bucle.
2. **El gobierno está aplicado en el código.** HECHO: Nokko no envía, toda escritura de la IA se confirma y hay tope de
   gasto en EUR y en USD (00, p. 2; `tope-ia-usd`). La competencia recibe críticas justo por eso: créditos que vencen
   y nada que frene el gasto en HubSpot (02, eesel, fuente con sesgo). Hueco: HECHO, D10 de `tope-ia-usd` deja todo
   sin tope por defecto y hoy hay 0 empresas con tope (estado-actual). La promesa existe, pero nadie la tiene activada.
3. **Escribir «sin dato» en vez de inventar.** HECHO: es regla del repo. Apollo recibe críticas por datos que fallan
   más fuera de EE. UU. (02). INFERENCIA: es un argumento de confianza que hoy no aparece en ningún texto de venta.
4. **Deal desk y aprobaciones para un equipo chico.** HECHO: MEDDPICC con stage gate y aprobaciones por rol; nadie
   más lo trae en ese tamaño (00, p. 9–10).
5. **Hecho en español y con «tú».** HECHO: Enginy y AgileGTM sólo tienen inglés; ZalesMachine usa voseo (01, 03).

## 2. Pulir por feature

| Feature | Qué le falta | Fortaleza que tomamos (quién) | Problema del usuario | Evidencia | Tamaño | Datos/gasto |
|---|---|---|---|---|---|---|
| Puesta en marcha | Cerrar con «El pipeline que necesitas» en la 1.ª sesión (en curso) y medir cuánto se tarda en llegar | Entrada con una sola URL (Apollo); diagnóstico de 3 cifras al final (AirOps) | «Configuro más de lo que vendo» | M-002, F-002, F-003; 02 §1; 04 §1; 03 A2 | MEDIANO (en curso) | sí (lectura paga, «aprox.») |
| Puesta en marcha · AE invitado | El AE recibe la carta de onboarding del Owner; falta un traspaso «esto es lo que vendemos y a quién» | Sales Handoff (GTM OS) | La 1.ª contratación entra sin contexto | M-004; 01 §4 | CHICO | no |
| Sugerencias (cola) | En curso. Falta: rechazar con un motivo opcional que enseñe a Nokko, e historial de lo decidido | Rechazo que queda registrado y enseña (Octave); motivo opcional (Cofounder) | La IA insiste con lo mismo; «¿qué decidí la semana pasada?» | M-001, P-002, P-004, P-007; 01 #1; 04 §2 | MEDIANO | sí (el motivo puede pedir una columna) |
| Estrategia · aprendizaje | Un solo recorrido «esto pasó → proponemos cambiar», con antes/después y «basado en N hechos» | Sugerencias de crear o refinar + revisiones (Octave); comparar antes/después (Semrush) | «¿Funciona mi estrategia? ¿Qué cambio?» | 00 impl. 1; 01 #1, #2, #7; 04 §4; P-026 | GRANDE | sí |
| Estrategia · materiales | Marcar como desactualizados los mensajes y plays que dependen de un bloque que cambió | Detección de material desactualizado (AgileGTM) | Sigue circulando el mensaje viejo después del cambio | 01 #3 | MEDIANO | sí |
| Estrategia · orden | 10 pestañas fuera del orden de trabajo; «Confirmar» repetido 24 veces | Ninguna. Contraste: Attio arranca como hoja en blanco y nosotros traemos la estructura | No sabe por dónde empezar | P-023, P-024, P-027; 02 §3 | MEDIANO | no |
| Borradores | «Envías tú con un clic»: abrir en Gmail o LinkedIn con el texto listo y «Ya lo envié», que registra el toque y agenda el seguimiento | Borrador con el hecho público que lo sostiene (Apollo); seguimiento en el mismo gesto de enviar (HubSpot). HubSpot no precarga LinkedIn | «No envía» se lee como trabajo extra | 00 impl. 3; 02 §1–2; 04 §5; 03 A3 | MEDIANO | sí (toques) |
| Borradores · revisión | Revisar en lote: un solo paso con resumen y «Aprobar todo» con edición previa | Un paso de aprobación (Apollo); «Approve all» (HubSpot) | El control se vuelve un trámite (aprobar sin mirar) | 03 A3 (dev.to); 02 HubSpot #4 | MEDIANO | no |
| Pipeline | Riesgo dicho en palabras («sin actividad hace N días») y una próxima acción que se pueda ejecutar | Tarjeta «Catch-up» (HubSpot); icono de alerta (Pipedrive) | «¿Cuáles se me caen?» | P-017, P-020; 02 HubSpot #3; 04 §3 | MEDIANO | no |
| Cuentas y leads | Mostrar «por qué encaja» en cada lead puntuado; entrada de leads visible; vacíos con una primera acción | Lista con el motivo de encaje (Apollo) | Puntajes opacos; no encuentra cómo cargar | P-011, P-016, V-006; 02 §1 | CHICO | no |
| Gasto | Mostrar el costo antes de cada acción que gasta («sin dato» si no hay tarifa) y tener el tope a la vista desde el día 1 | Estimar el crédito antes de gastar (Apollo); flujo creado apagado y con tope por corrida (Apollo) | «Sé cuánto voy a pagar» | D10 `tope-ia-usd`; P-005; R-016; 02 §1 #1, #5 | CHICO | sí |
| Medir y aprender | Portada de Métricas con 3 o 4 números grandes, una frase y una acción (hoy son 9 secciones) | Ferndesk / QuickBooks (04 §6) | El founder no experto no lee un embudo | PANTALLAS §3; 04 §6 | MEDIANO | no |
| Agente · MCP | Sincronizar el manifest; antes, cerrar O-003 | MCP en el plan gratis (Octave) | Quiere operar desde Claude o ChatGPT | 00 p. 11; 01 #7; O-003 | MEDIANO | no |
| Conector HubSpot | Sólo lectura + escribir notas; mapeo de etapas; errores a la vista | Mapeo por objeto y orden de push (Apollo) | Ya tiene CRM y no quiere otro | 00 impl. 2; 02 §1, §2 | GRANDE | sí |

## 3. Roadmap borrador

**Ahora** (base: cola única y Puesta en marcha, en construcción desatendida)
1. **Terminar cola única + Puesta en marcha y hacer la UAT con Fede.** Por qué: unifican «decidir» y «primer valor»,
   que son los dos pilares de la vara. Depende de los builds en curso, la revisión independiente y la publicación.
2. **Medir la adopción con PostHog (sólo conteos).** Tiempo hasta «El pipeline que necesitas», vuelta en la semana 2
   y cola vaciada. Por qué: sin esto, «no lo abandona» no se puede ver (hoy: sin dato). Depende de 1.
3. **Proponer el tope de gasto en la Puesta en marcha.** El Owner elige el número y Nokko no lo sugiere. Por qué: la
   confianza prometida hoy no está activada en nadie. Depende de una decisión del PM (ver 6) y es CHICO.
4. **Higiene de confianza antes de abrir a más gente:** O-002, O-003, O-004, O-005 y O-011. Por qué: un equipo que
   prueba y encuentra un agujero no vuelve. No depende de nada.
5. **5 a 8 entrevistas con la guía de 03 §C.** Por qué: deciden el orden de «Siguiente» (¿«no envía» es ventaja o
   costo?, ¿HubSpot?). No es software y no depende de nada.

**Siguiente**
1. **Recorrido «esto pasó → proponemos cambiar tu estrategia».** Junta el informe semanal, el Asesor y
   `strategy_changes` en un ítem de la cola, con antes/después y evidencias contadas. Por qué: es el diferencial
   principal y hoy no se ve. Depende de la cola (D16 ya trae `strategy_changes`).
2. **Reorganizar en Hoy · Diseñar · Ejecutar · Medir y aprender · Ajustes**, con Estrategia en el orden de trabajo.
   Por qué: unificar antes de sumar. Depende de cerrar la cola y el onboarding (si no, se pisan).
3. **«Envías tú con un clic» + «Ya lo envié» + revisión en lote.** Por qué: le saca el costo al «no envía». Depende
   de las entrevistas (H1).
4. **Pipeline con el riesgo en palabras y la próxima acción.** Por qué: es el uso diario del AE. Depende de 2.
5. **Portada de Métricas con 3 o 4 números.** Por qué: cierra el bucle a la vista. Depende de 1 (comparten lenguaje).

**Después**
1. **Conector HubSpot en sólo lectura + notas.** Depende de que las entrevistas confirmen que el segmento vive en
   HubSpot (sin dato) y de una spec GRANDE.
2. **Materiales desactualizados cuando cambia la estrategia.** Depende de Siguiente 1.
3. **Auto-aprobación acotada** (por tipo, umbral y tope diario). Depende de los datos de la cola: aprobaciones sin
   edición y rechazos por motivo.
4. **MCP como fuente de estrategia para otros asistentes.** Depende de O-003 y del manifest.
5. **Una puerta de entrada gratis y acotada** (diagnóstico corto). Depende del precio y del plan de Fede.

## 4. Qué NO hacer

1. **Enviar solo o armar secuencias propias.** Ya está decidido. Además, el miedo a quemar el dominio es lo que más se
   repite en las fuentes (03 A2).
2. **Competir en datos B2B propios.** Apollo y HubSpot llevan años de ventaja. Seguimos como capa encima y
   diversificamos proveedores (00, p. 11).
3. **WhatsApp por API.** La app Business sin API es la de las micro y pequeñas empresas (03 A4). Si se suma, que sea
   un borrador más el clic para abrirlo.
4. **Roleplay por voz o cursos (GTM OS).** Suma amplitud antes de unificar y va contra la vara.
5. **Un puntaje compuesto de «salud de la estrategia».** Choca con «sin dato» si el número no se puede explicar. Sólo
   tiene sentido si cada número trae la cuenta a la vista.

## 5. Hipótesis a validar

- **H1 (entrevistas, P7–P9):** para al menos 4 de 8, «no envía» es una ventaja, no un costo (criterio de 03 §C).
- **H2 (UAT con Fede, Postin):** un founder llega a «El pipeline que necesitas» en la 1.ª sesión, sin ayuda y sin
  `/onboarding/completar`. Tiempo hoy: sin dato.
- **H3 (UAT):** frente a un cambio de estrategia propuesto, Fede puede contar con sus palabras por qué Nokko lo propone.
  Si no puede, el bucle no se ve aunque exista.
- **H4 (entrevistas, P3):** la mayoría del segmento ya usa HubSpot. Si usan planillas, el conector baja de prioridad.
- **H5 (UAT y datos de la cola):** aprobar no se vuelve un trámite: mirar si se aprueba sin abrir el detalle
  (señal de «autopilot con pasos de más», 03 A3).

## 6. Decisiones del PM

1. **Tope de IA por defecto:** (A) la Puesta en marcha pide un tope y el Owner elige el número, o se salta con aviso ·
   (B) se mantiene D10 (sin tope hasta que alguien lo cargue). Recomiendo A.
2. **Lo primero después de la cola y el onboarding:** (A) el recorrido «esto pasó → proponemos cambiar» ·
   (B) «envías tú con un clic». Recomiendo A: no depende de las entrevistas y es el diferencial.
3. **Conector HubSpot:** (A) validarlo en entrevistas antes de escribir la spec · (B) escribir ya la spec en sólo
   lectura. Recomiendo A.
