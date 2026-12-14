# Escenarios — ui-amigable, capas 3 a 5 (Inicio, Listas, Puesta en marcha)
Revisado: 2026-12-14 · Carril: GRANDE · Total: 25 (ALTA 18 · MEDIA 7 · BAJA 0) · Capas 1 y 2 fuera de este archivo
Datos de partida inventados: empresa «Acme Demo», cuentas «Norte SA», «Delta SRL», «Kappa SA»; nunca datos de Postin.
Auto = vitest (convención `-x.test.tsx` junto a la ruta, y `src/lib/*.test.ts`); Manual = Marcelo en la preview.

## Matriz de cobertura
| Origen | Escenarios |
| CA3 / E2 / S3 | 3.1 3.2 3.3 3.5 3.10 |
| CA3 pregunta y ↵ (F2) | 3.4 · E3: 3.6 · E4: 3.7 · E5: 3.8 · `home-today` (S2): 3.11 |
| CA4 / E6 | 4.1 4.3 4.4 4.5 · filtros: 4.2 · E7: 4.6 |
| CA5 / E8 / E9 | 5.1 5.2 · 5.3 5.4 · «Seguir después»: 5.5 · F-007 y S8: 5.3 5.6 |
| Dudas Maga (F3, F4) | F3: 4.3 · F4: 5.1 5.3 |
| NAVEGACIÓN | 3.9 · 4.1 4.2 · 5.7 |
| Regresión: Inicio, Cuentas (`-accounts-states`), Puesta (F-007), tour | 3.11 · 4.7 · 5.6 |
| E10 carga/error (cada capa) | 4.7 · 3.5 |

## Escenarios

### E-3.1 · Owner abre Inicio con datos en todo · FELIZ · ALTA
Cubre: CA3 · E2 · S3 · Rol: Owner · Auto (unitario `home-cards.test.ts`; Manual captura)
Dado: Acme Demo con 3 sugerencias urgentes, 2 deals en riesgo, 5 cuentas sin completar y estrategia al paso 4 de 7.
Cuando: entra a Inicio. Entonces: pregunta «¿Qué movemos hoy?», 4 tarjetas en orden de urgencia, cada una con verbo y dato real (3, 2, 5, «te faltan 3»); nada que no salga de esos conteos.

### E-3.2 · AE ve sólo lo suyo · PERMISOS · ALTA
Cubre: CA3 · D6 · S3 · Rol: AE · Auto (unitario por rol + integración con RLS en PGlite si existe)
Dado: AE con 1 deal propio sin actividad; la empresa tiene 4 deals en riesgo de otros.
Cuando: abre Inicio. Entonces: tarjetas de AE (próxima reunión o tarea, sus deals sin actividad, respuestas, sus sugerencias); «Rescata deals en riesgo» de la empresa no aparece; el conteo es 1, no 4; sin «Completa N cuentas» de líder.

### E-3.3 · SDR sin buzón vinculado · BORDE · MEDIA
Cubre: CA3 · D6 · S3 · Rol: SDR · Auto (unitario)
Dado: SDR con 6 leads sin calificar y Gmail sin vincular. Cuando: abre Inicio.
Entonces: «Leads por calificar» con 6; no hay tarjeta «Respuestas nuevas» (ni con 0); máx. 4 tarjetas.

### E-3.4 · Escribir la pregunta y enviarla · FELIZ · ALTA
Cubre: CA3 · F2 · Auto (componente `AskNokko`; Manual en escritorio y celular)
Dado: Inicio con IA activa; el foco está en el campo (sólo escritorio). Cuando: escribe «¿qué cuentas llamo primero?» y ↵; otra vez con ⇧↵; otra vez con campo vacío.
Entonces: ↵ abre el panel del agente con esa pregunta ya enviada, sin cambiar de ruta ni abrir chat extra; ⇧↵ agrega línea y no envía; vacío = Enviar apagado. En celular no roba el foco.

### E-3.5 · Falla la cola de decisiones · FALLO · ALTA
Cubre: CA3 · S3 · E10 · Rol: Owner · Auto (unitario `home-cards`, cola fallida)
Dado: Acme Demo con la cola (`useDecisionQueue`) en error y 2 deals en riesgo. Cuando: abre Inicio.
Entonces: no hay tarjeta «Decide lo urgente» con 0 ni con número viejo; «Rescata deals» sigue con 2; se ve el error con `errorText()` sólo donde corresponde, sin ilustración.

### E-3.6 · Todo al día, sin tarjetas · BORDE · MEDIA
Cubre: CA3 · E3 · Auto (componente) + Manual (captura 375 y 1440)
Dado: usuario con estrategia completa y conteos en 0. Cuando: abre Inicio.
Entonces: pieza `dia` y «Estás al día. Pregúntale a Nokko qué preparar»; el campo sigue activo; no hay tarjetas ni ilustración junto a datos.

### E-3.7 · Empresa nueva · BORDE · MEDIA
Cubre: CA3 · E4 · Rol: Owner · Auto (unitario) + Manual
Dado: Owner recién registrado, sin cuentas ni deals, puesta en marcha sin empezar. Cuando: abre Inicio.
Entonces: una sola tarjeta «Empieza tu puesta en marcha» (pieza `guia`) que lleva al paso 1; ya no se monta `guide-card` ni `home-card` aparte.

### E-3.8 · IA en pausa por tope de gasto · FALLO · ALTA
Cubre: CA3 · E5 · D8 (tope EUR) · Rol: Owner y AE · Auto (componente con `orchestratorStatus` en pausa)
Dado: Acme Demo con el tope mensual alcanzado y 2 tarjetas con conteo. Cuando: Owner abre Inicio; después un AE.
Entonces: campo apagado; Owner ve el texto FL-84, el AE el FL-85; las tarjetas siguen activas y navegan; ningún clic dispara un pedido de IA ni cambia el tope.

### E-3.9 · Recargar y volver atrás tras enviar la pregunta · NAVEGACIÓN · ALTA
Cubre: CA3 · F2 · Auto (integración de montaje) + Manual
Dado: el usuario envió una pregunta y el panel del agente respondió. Cuando: F5; luego atrás y adelante del navegador; luego el mismo enlace en otra pestaña.
Entonces: Inicio se muestra con el campo vacío; la pregunta no se reenvía ni se duplica el mensaje en el chat ni hay un gasto de IA extra.

### E-3.10 · «Completa N cuentas» no lanza el job · DOMINIO · ALTA
Cubre: CA3 · D6 · plan (gasto de API) · Rol: Owner · Auto (unitario: la tarjeta sólo navega) + Manual
Dado: 5 cuentas sin completar. Cuando: toca la tarjeta. Entonces: llega a `/accounts?filtro=sin-completar` con esas 5 y nada se encola ni se cobra; completar sigue pidiendo su confirmación aparte.

### E-3.11 · El recorrido guiado y la lista Hoy siguen · REGRESIÓN · MEDIA
Cubre: CA3 · S2 · Auto (`tour.test.ts`, `today-inbox.test.tsx`)
Dado: Inicio con tareas de hoy. Cuando: se abre el recorrido guiado.
Entonces: existe `data-tour="home-today"` en la lista y el paso «agent» apunta a «Pregúntale a Nokko» (si falta, se saltea); «Mientras tanto» muestra la línea conclusión.

### E-4.1 · La vista Tabla se recuerda · FELIZ · ALTA
Cubre: CA4 · E6 · D7 · Rol: AE · Auto (remonta con `safe-storage` falso) + Manual
Dado: Cuentas en tarjetas en escritorio. Cuando: elige «Tabla», recarga con F5, cierra sesión y entra con otro usuario.
Entonces: tras F5 sigue Tabla; el otro usuario ve tarjetas (clave por `userId`); con valor guardado inválido o storage bloqueado abre en tarjetas, sin error.

### E-4.2 · Filtros exclusivos con conteo · FELIZ · ALTA
Cubre: CA4 · Auto (`account-filters.test.ts`) + navegación manual
Dado: 12 cuentas: 3 con salud roja, 4 sin completar, 5 de otro dueño. Cuando: toca Mías, Necesitan atención, Sin completar y vuelve a Todas; después atrás del navegador y el enlace `?filtro=atencion` en otra pestaña.
Entonces: una sola píldora activa (radiogroup), cada una con su conteo; «necesitan atención» = salud roja; orden: atención primero y luego puntuación; la URL refleja el filtro y atrás lo restaura; filtro desconocido = Todas.

### E-4.3 · AE y SDR abren en «Mías» · DOMINIO · ALTA
Cubre: CA4 · D6 · F3 · Roles: AE, SDR, Owner · Auto (componente por rol)
Dado: AE con 3 cuentas propias, una en riesgo; el Owner con la empresa entera. Cuando: cada uno abre Cuentas sin filtro en la URL.
Entonces: AE y SDR en «Mías» (el AE llega a su cuenta en riesgo en 2 clics); Owner en «Todas»; un AE con 0 propias ve la línea quieta de filtro y puede pasar a Todas, sin ilustración.

### E-4.4 · En el celular siempre tarjetas y sin lote · BORDE · ALTA
Cubre: CA4 · D8 · Auto (ancho < md falso) + Manual en 375 px
Dado: usuario con «Tabla» guardada, abre Cuentas a 375 px. Cuando: carga y mira la lista.
Entonces: tarjetas, no tabla; sin casillas ni barra de lote; la preferencia sigue en Tabla y vuelve al llegar a escritorio; sin scroll horizontal.

### E-4.5 · Lote sólo en Tabla y borrar sólo Owner · PERMISOS · ALTA
Cubre: CA4 · FL-111 · Roles: Owner, AE · Auto (componente) + Manual
Dado: Cuentas en Tabla con 3 filas. Cuando: Owner selecciona 2 y borra; un AE selecciona.
Entonces: en Tarjetas no hay selección; Owner pide confirmación (`askConfirm`) antes de borrar; AE no ve borrar; cambiar a Tarjetas limpia la selección.

### E-4.6 · Vacíos ilustrados y vacío por filtro · BORDE · MEDIA
Cubre: CA4 · E7 · Auto (componente de cada pantalla) + Manual (4 capturas)
Dado: empresa sin cuentas, sin leads, sin deals y sin sugerencias. Cuando: abre cada pantalla; luego, con datos, filtra «Sin completar» y no hay resultados.
Entonces: una pieza propia por pantalla (cuentas, leads, pipeline, al-dia) y un solo vacío; el vacío por filtro o búsqueda es línea quieta sin ilustración.

### E-4.7 · Cuentas sigue funcionando como antes · REGRESIÓN · ALTA
Cubre: CA4 · E10 · Auto (`-accounts-states.test.tsx` verde sin editar)
Dado: Cuentas con datos, y con la carga lenta o en error. Cuando: abre la lista, usa «Nueva cuenta» y «Más acciones» (Reparto, Completar cuentas, Importar CSV).
Entonces: carga y error con Reintentar como hoy; las 5 acciones siguen y funcionan; abrir una cuenta lleva a su ficha.

### E-5.1 · Elegir madurez avanza sola · FELIZ · ALTA
Cubre: CA5 · E8 · F4 · Auto (`-onboarding.test.tsx`, `onboarding-basics.test.ts`) + Manual
Dado: Owner empieza la Puesta en marcha en «¿Dónde estás hoy?». Cuando: toca una opción; con «reducir movimiento» activado, otra vez.
Entonces: pasa sola a «¿Qué vendes?» sin Continuar, con el foco en el h1; Atrás no aparece en la primera; con reducir movimiento cambia sin desplazamiento.

### E-5.2 · Cambiar una respuesta y guardado · FELIZ · MEDIA
Cubre: CA5 · E8 · Auto (`question-step`)
Dado: respondió «Software de nómina» en la pregunta 2 y está en la 3. Cuando: toca ✓ Cambiar, corrige, sale del campo, Continuar.
Entonces: vuelve a la 2 con su texto; se guarda al salir del campo y al Continuar; «Se guarda solo. Puedes seguir después» visible; Atrás vuelve sin perder lo escrito.

### E-5.3 · «Leer mi web» y «¿Está bien así?» · FELIZ · ALTA
Cubre: CA5 · E9 · S8 · F-007 · Auto (integración con IA simulada, cuenta de llamadas) + Manual
Dado: empresa con web `acme-demo.example`. Cuando: toca «Leer mi web», espera, cambia la fila 2 y toca «Sí, seguir».
Entonces: aparecen las 3 respuestas con Cambiar por fila; «Cambiar» abre sólo esa pregunta; se hizo una sola llamada de IA al entrar más la del clic, ninguna más; «Sí, seguir» pasa al paso 2.

### E-5.4 · La lectura de la web falla o no hay web · FALLO · MEDIA
Cubre: CA5 · E9 · FL-33 · Auto (integración)
Dado: «Leer mi web» con el servicio caído; y otra empresa sin web. Cuando: toca la tarjeta; el segundo usuario entra al paso 1.
Entonces: aviso con `errorText()` y reintento, y puede responder a mano sin perder lo escrito; sin web no hay tarjeta de lectura y queda «Subir mis archivos».

### E-5.5 · «Seguir después» y retomar · FELIZ · ALTA
Cubre: CA5 · D6 · Auto (`firstUnanswered`, tarjeta «te faltan N de 7») + Manual
Dado: respondió madurez y «¿Qué vendes?». Cuando: toca «Seguir después», mira Inicio y toca la tarjeta «Termina tu estrategia».
Entonces: vuelve a Inicio con «te faltan N de 7» (cuenta los 7 pasos); al retomar cae en la pregunta 3, la primera sin responder, con las dos previas con ✓; no se creó dato nuevo.

### E-5.6 · Volver a fuentes y barra de 7 · REGRESIÓN · ALTA
Cubre: CA5 · F-007 · S8 · Auto (`-onboarding.test.tsx` sin editar sus asserts de `goTo`, `backToSourcesNeedsConfirm`, `openStep`)
Dado: Owner en el paso 4 con fuentes cargadas. Cuando: toca el segmento 2 de la barra y luego vuelve a fuentes.
Entonces: la barra tiene 7 segmentos y sólo los alcanzables se pueden tocar (`canOpen`); volver a fuentes pide confirmación como hoy; pasos 2–7 con el mismo contenido y marco nuevo.

### E-5.7 · Recargar y atrás en plena pregunta · NAVEGACIÓN · ALTA
Cubre: CA5 · E8 · Auto (integración) + Manual
Dado: respondió la pregunta 2 y escribió la 3 sin Continuar, y otro caso justo tras «Sí, seguir». Cuando: F5, atrás y adelante del navegador, mismo enlace en otra pestaña.
Entonces: reabre en la primera pregunta sin responder, no crea una segunda respuesta ni reinicia la madurez, y tras «Sí, seguir» no vuelve a «¿Está bien así?» ni relanza la lectura de la web.

## Prueba antes del merge (en la preview, por capa)
Capa 3 (3.1, 3.4, 3.8, 3.9, 3.10):
1. Entra como Owner de Acme Demo; mira las 4 tarjetas y sus números (CA3, E-3.1); toca «Completa N cuentas» y comprueba que no cobra nada (E-3.10).
2. Escribe una pregunta y ↵; recarga y vuelve atrás: no se reenvía (CA3, E-3.4 y 3.9).
3. Entra como AE y como SDR: otras tarjetas, sólo lo propio (CA3, E-3.2).
4. Con el tope de IA alcanzado: campo apagado y tarjetas vivas (CA3, E-3.8).
Capa 4 (4.1, 4.3, 4.4, 4.5):
5. AE: Cuentas abre en «Mías»; Owner en «Todas» (CA4, E-4.3).
6. Elige Tabla, recarga: sigue Tabla; a 375 px siempre tarjetas y sin lote (CA4, E-4.1 y 4.4).
7. Los 4 vacíos ilustrados y un filtro sin resultados (CA4, E-4.6).
Capa 5 (5.1, 5.3, 5.5, 5.6, 5.7):
8. Puesta en marcha: madurez avanza sola, ✓ Cambiar, «Leer mi web» y «¿Está bien así?» (CA5, E-5.1 a 5.3).
9. «Seguir después», tarjeta «te faltan N de 7» y retomar; recarga en medio (CA5, E-5.5 y 5.7).
10. Con una empresa con fuentes, volver a fuentes pide confirmación como antes (CA5, F-007, E-5.6).
Cada merge: lint, tsc, test y build en verde, capturas a 375 y 1440 (CA6).
