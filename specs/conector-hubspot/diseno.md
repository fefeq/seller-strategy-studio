# Diseño — conector-hubspot

## Flujo y usabilidad

Maga · 2026-12-11 · Sobre D1–D13 y S1–S8. Sin Mobbin en el pedido: las convenciones citadas son las de cualquier
pantalla de integraciones (tarjeta con estado + «Conectar» + ventana del proveedor). **Me aparto** en un punto: lo que
llega no entra directo, pasa por Entrada (D4); el flujo compensa con aviso y aprobación agrupada.

**Tarea.** Quién: el Owner (founder o responsable comercial), en escritorio, una vez; después, cualquier AE, a diario.
Qué quiere: «trabajar en Nokko con lo que ya tengo en HubSpot, y que lo que hago acá quede en HubSpot». Terminó cuando:
sus cuentas y contactos están en Cuentas/Leads (y sus deals en Pipeline), y la nota aparece en el registro de HubSpot.

**Hoy en el código.** No hay nada de HubSpot. Onboarding promete «Leads → Entrada (CSV, HubSpot o webhook)»
(`sources.tsx:268`), pero la conexión va a vivir en Conexiones. Entrada muestra lotes sueltos con «Aprobar lote» uno por
uno (`import-review.tsx`). Los toques sólo se registran en ABM (`abm.tsx:123`) y el formulario se cierra sin aviso.

FLUJO ACTUAL (lo que describe la spec, sin ubicar): F1 pasos 6 · decisiones 3 · clics 8 · dudas 4 — F2 pasos 3 ·
decisiones E (una por etapa) · clics 2+2E · dudas 3 — F3 pasos 3 · clics 3 · dudas 2 — F4 pasos 3 · clics 4 · dudas 2
PROBLEMAS
- U1 · F1 tras volver de HubSpot · no sabe si está leyendo, cuánto falta ni dónde aparece · H1 visibilidad · 3
- U2 · F1 Entrada · dos lotes (empresas, contactos) sin orden ni relación; «¿cuál apruebo primero?» · H5, Hick · 2
- U3 · F2 · si mapea antes de aprobar empresas, los deals llegan «se salta: sin cuenta enlazada» · H5 prevención · 3
- U4 · F2 · elegir a mano «Closed won → Ganado» cuando el nombre ya coincide · H7, valor por defecto · 2
- U5 · F3 · la nota no se puede borrar desde Nokko (D1); si el botón aparece en registros sin enlace o con la conexión
  caída, el error llega después de escribir · H5 · 3
- U6 · F3 · un fallo que cierra el diálogo pierde el texto; un reintento ciego duplica la nota · H9, doble envío · 3
- U7 · Entrada y onboarding mandan a buscar HubSpot donde no está · H4 consistencia · 2
- U8 · F4 · el AE ve «Reconectar» y no puede hacer nada: callejón sin salida · H9 · 2
FLUJO PROPUESTO
**F1 · Conectar → primer lote aprobado (Owner).** P1 Conexiones › tarjeta HubSpot «Sin conectar» › «Conectar HubSpot»
(única primaria). P2 Ventana de HubSpot: elige cuenta y autoriza (2 clics, fuera de Nokko; ventana bloqueada o cerrada
= mismo texto que Drive, «No ha cambiado nada»). P3 De vuelta: aviso «Conectado a <cuenta de HubSpot>» y la tarjeta
pasa a «Leyendo HubSpot» con contadores en vivo (empresas, contactos) y «Puedes seguir trabajando: te avisamos» (>10 s).
Debajo, «Elegir etapas de deals» (F2) para usar la espera. P4 Al terminar, aviso en la campana y en Inicio «Listo para
revisar: N empresas, M contactos» › abre Entrada en el grupo HubSpot. P5 Grupo «HubSpot · primera lectura» con empresas
arriba y contactos abajo, cada fila con «nueva / actualiza <cuenta> / no entra: motivo»; «Aprobar todo de HubSpot»
(aplica empresas y luego contactos, S4) y «Ver filas» para el detalle. Éxito: «N cuentas y M leads entraron» +
«Ver cuentas»; deshacer como hoy (P5). → pasos 5 · decisiones 2 · clics 5 · dudas 1 (¿qué es «actualiza»? la fila lo dice)
- Vacío: HubSpot sin datos → «Tu HubSpot no tiene empresas ni contactos todavía» (P3). Sync sin cambios → línea quieta
  «Sin cambios en HubSpot desde el <fecha>», sin lote vacío (CA4). Carga: skeleton en la tarjeta (P2); botones con
  carga. Error: P4 en la tarjeta con Reintentar.
- Entrada suma una línea «HubSpot se conecta en Conexiones» con enlace (U7); el vacío de Pipeline «Importar desde tu
  CRM» (P3) lleva a la misma tarjeta; corregir el texto de `sources.tsx:268`.
**F2 · Mapeo de etapas (Owner).** P1 Tarjeta › «Elegir etapas de deals» abre un panel lateral: un bloque por pipeline
de HubSpot, cada etapa con su selector de etapa de Nokko, **ya sugerido** cuando el nombre coincide o es ganado/perdido;
las que no coinciden quedan «Elige» y marcadas. Cada pipeline tiene «No traer este pipeline» (Hick). P2 «Guardar y traer
deals» (desactivado mientras quede alguna «Elige», con el conteo). Los deals se leen **cuando el lote de empresas ya
está aprobado**; si no, la tarjeta dice «Los deals llegan cuando apruebes las empresas» (U3). Lote de deals en el mismo
grupo de Entrada, con «etapa en Nokko» por fila. → pasos 2 · decisiones E' (sólo las sin sugerencia) · clics 2+2E' · dudas 1
- Cambiar el mapeo después: mismo panel; «Se aplica desde la próxima sincronización» (lo aprobado no se mueve).
- Vacío: «Tu HubSpot no tiene pipelines de deals». Carga: skeleton por bloque. Error: P4 + Reintentar.
**F3 · «Guardar nota en HubSpot» (cualquier miembro, D13).** Sólo aparece si hay conexión y el registro tiene enlace
(U5); si la conexión está en «Reconectar», aparece desactivado con «HubSpot está sin acceso: avisa a tu Owner».
- Desde cuenta o deal: P1 «Más acciones» › «Guardar nota en HubSpot» (P12). P2 Diálogo: destino en una línea
  («Empresa <nombre> en HubSpot»), texto con foco (vacío en cuenta; en deal, etapa y próximo paso si existen), pie fijo
  «Desde Nokko · <tu nombre>» y una línea meta «Desde Nokko no se puede borrar». P3 «Guardar en HubSpot» (única
  primaria, con carga, sin doble envío). Éxito: «Nota guardada en HubSpot» + «Abrir en HubSpot». → pasos 3 · clics 3 · dudas 0
- Desde un toque (ABM): ver DECISIONES_PM 1. Camino A (literal D7): al registrar, aviso «Toque registrado» con
  «Guardar en HubSpot», que abre el mismo diálogo con el texto del toque (+2 clics; el aviso se va solo, riesgo WCAG
  2.2.1). Camino B: casilla «Guardar también como nota en HubSpot» en el formulario; el botón pasa a «Registrar y
  guardar en HubSpot» y se ve el pie (+1 clic; el texto ya está a la vista y la acción nombra el destino).
- Error: el diálogo no se cierra y el texto se queda; «Ya no existe en HubSpot» (S8) o «HubSpot pidió reconectar» +
  «Copiar texto». Sin reintento automático.
**F4 · Errores y reconectar.** Estado con punto + palabra (P10): «Conectado» · «Leyendo» · «Atención» (límite de
HubSpot, filas que no entran: «12 contactos sin email: no se traen», con enlace a las filas) · «Reconectar».
- Owner: aviso «HubSpot pidió reconectar» › abre la tarjeta › «Volver a conectar» › ventana de HubSpot. Éxito: «Sigue
  desde donde quedó; no se duplica nada». → pasos 3 · clics 3 · dudas 0. «Cambiar de cuenta» y «Desconectar» con
  askConfirm (D10: «Lo aprobado se queda; los lotes pendientes siguen en Entrada»).
- Sales Leader: estado + «Sincronizar ahora» («Sincronizando…» desactivado mientras corre, CA12).
- AE: sólo el estado y «Solo el Owner puede conectar o reconectar HubSpot. Avísale.» (U8). Sin botones muertos.
POR QUÉ ES MEJOR
- Contadores en vivo + aviso con destino: H1 y tiempos de respuesta (>10 s, seguir haciendo otra cosa) — U1.
- Grupo HubSpot con «Aprobar todo» ordenado: Hick y prevención; sigue aprobando un líder (D4) — U2.
- Mapeo sugerido, en la espera, y deals después de las empresas: valores por defecto y H5 — U3, U4.
- Acción oculta sin enlace, desactivada con motivo sin conexión, texto que no se pierde: H5 y H9 — U5, U6.
- Confirmar es correcto acá: la nota es irreversible desde Nokko (excepción de P5).

LO QUE NO CAMBIARÍA
- Popup y textos de error de Drive (`drive-company-card.tsx`), Entrada como cuarentena con motivo por fila y
  deshacer, permisos de D2/D8, notas de a una (D7). Sin escritura automática ni en lote.

## Dirección visual

Revisado: 2026-12-11 · Superficie: existente (Conexiones, Leads → Entrada, Cuenta, Deal, ABM) con piezas nuevas ·
Respeta: D1, D2, D4, D5, D7, D8, D9, D10, D13, D14 · Página: `docs/design/direcciones-conector-hubspot.html`.
**Dirección pendiente de Marcelo; este brief asume A, «El recorrido a la vista» [PROVISORIO].** Si elige B, cambian
sólo las líneas marcadas «(A)»: la tarjeta pasa a tablero de 4 datos sin recorrido, el grupo de Entrada a fila de
cabecera con «Aprobar todo de HubSpot (N)», el mapeo a tabla con deals por etapa y la nota a formulario con el pie
como línea gris.

**Momento firma (A):** la tarjeta HubSpot durante la puesta en marcha muestra el camino entero (Conectar · Leer
HubSpot · Revisar en Entrada · Traer deals) y la cifra de lo leído en `metric`. Resuelve U1 y U3 con la forma.
Código de filetes **igual al de P16 A**, sin tokens nuevos: paso actual `rule-major` (3 px índigo), paso hecho tinta
2 px, pendiente `hairline-firm` 1 px. Segunda palanca: la nota se ve como va a quedar (texto y pie «Desde Nokko» en
el mismo bloque), porque es lo único que Nokko escribe afuera y no se borra desde acá (D1, D7).

## Jerarquía y layout

- **Conexiones.** La tarjeta va justo después de Drive, a todo el ancho (es conexión de empresa, como Drive; no entra
  en la grilla de 2 de Stripe/PostHog). Orden: cabecera (`head` 18 «HubSpot» + estado P10 + «Cuenta: X · conectada
  por Y el Z», a la derecha desde md y debajo en celular) → recorrido (A) → «ahora» (cifras `metric` con rótulo
  `text-body` `ink-mid`, o la conclusión en `head`) → acciones: máx. 1 primaria (P12); «Cambiar de cuenta» y
  «Desconectar» en «Más acciones». Celular: pasos en columna con el filete a la izquierda (mismo código), botones 44.
  (A) El recorrido vive hasta que llega el primer lote de deals o todos los pipelines quedan en «No traer»; después,
  línea quieta `text-meta`. «Aún sin conexión nativa» deja de nombrar a HubSpot.
- **Entrada.** El grupo HubSpot va primero entre los pendientes. (A) Panel con filete superior `rule-major`; eyebrow
  «HubSpot · primera lectura · fecha»; h2 en `head` (no `text-3xl`: X1). Tres filas numeradas: 1 Empresas («entran
  primero») · 2 Contactos · 3 Deals; en 1 y 2, tres cifras `metric` (nuevas · actualizan · no entran). Desde md,
  grilla `200px repeat(3,1fr)`; en celular, el nombre arriba y las tres cifras en fila. «Ver filas» abre la tabla de
  `import-review.tsx` (Fila · Registro · Dominio desde md · Qué pasará · Estado). Las sincronizaciones siguientes usan
  el mismo grupo con «HubSpot · sincronización · fecha».
- **Mapeo de etapas.** Sheet derecho de 520 px (celular: hoja inferior al 92 %, pie fijo). Cabecera, una línea de
  ayuda y, mientras las empresas no estén aprobadas, la caja hundida «Los deals llegan cuando apruebes las empresas
  en Entrada». Un bloque por pipeline: nombre `section-title` + «N etapas · N deals» + Checkbox «No traer este
  pipeline». (A) Cada etapa: «nombre en HubSpot / N deals» → Select (desde md, grilla `1fr 20px 1fr`; en celular
  apilado). Debajo del Select, `text-meta` «Sugerida: mismo nombre / nombre parecido / ganado en HubSpot» o «Falta
  elegir» en `state-watch` con borde de 2 px `state-watch`. Opciones: etapas de Nokko + «No traer». Pie fijo: conteo,
  Cancelar ghost, «Guardar y traer deals» (deshabilitado §7 mientras falte alguna).
- **Nota.** Dialog de 560 px (celular: hoja inferior, campo a 16 px, pie fijo sobre el teclado). Eyebrow «Nota para
  HubSpot» + título + «Se guarda en *Empresa Grupo Litoral* en HubSpot · cuenta». (A) Bloque nota: textarea y pie fijo
  dentro del mismo borde `hairline-firm` radio 10, separados por filete punteado; pie «Desde Nokko · tu nombre» +
  «se agrega al pie». Pie del diálogo: «Desde Nokko no se puede borrar.» + Cancelar + «Guardar en HubSpot».
- **Toque (ABM, D14 a).** Checkbox debajo de «Nota», a todo el ancho. (A) Marcada, aparece el mismo bloque nota en
  sólo lectura con «Así se guarda en HubSpot, en la empresa X»; el botón pasa a «Registrar y guardar en HubSpot».

## Componentes

- Existen y se usan tal cual: Panel/Card (`page.tsx`, `ui/card.tsx`), Button, Sheet (`ui/sheet.tsx`), Dialog
  (`ui/dialog.tsx`), Checkbox (`ui/checkbox.tsx`), Select (`ui/select.tsx`), DropdownMenu (`ui/dropdown-menu.tsx`),
  Skeleton, ScreenState, Empty y HealthDot (`page.tsx`), Sonner, `askConfirm`, `errorText`, `IconText`. Base de la
  tarjeta: `connections/drive-company-card.tsx` (popup y textos de error). Base de Entrada: `Batch` de `import-review.tsx`.
- HealthDot: hoy dice salud; se le suma la palabra de conexión (prop `label`), no un componente nuevo. Punto
  «Leyendo/Sincronizando» = `ink-mid` con pulso de 1,6 s (quieto con `prefers-reduced-motion`); «Sin conectar» =
  `hairline-firm`; Conectado `state-ok`, Atención `state-watch`, Reconectar `state-alarm`.
- Nuevos, de la feature (no del sistema): `connections/hubspot-card.tsx` (con `SetupSteps` interno), grupo HubSpot en
  Entrada (envuelve `Batch`), `hubspot-stage-map-sheet.tsx`, `hubspot-note-dialog.tsx` y `HubSpotNotePreview` (el
  bloque texto + pie, compartido por diálogo y toque).
- Cuenta: la cabecera suma «Más acciones» (DropdownMenu outline, P12) junto a los dos Select. Deal: «Más acciones»
  en su cabecera (`deals.tsx`). Patrones propuestos para el sistema: P17 y P18 (DESIGN.md §12, «propuesto»).

## Estados

| ID | Paso (Maga) | Estado | Qué ve el usuario | CA |
|---|---|---|---|---|
| E1 | F1 P1 | Tarjeta · sin conectar, Owner | Estado «Sin conectar»; (A) recorrido con paso 1 índigo; «Conectar HubSpot» única primaria | CA1 |
| E2 | F1 P1 | Tarjeta · sin conectar, otro rol | Mismo estado, sin botones; «Solo el Owner puede conectar o reconectar HubSpot. Avísale.» | CA1 |
| E3 | F1 P2 | Ventana bloqueada o cerrada | Aviso de error con el texto de Drive; «No ha cambiado nada»; la tarjeta no cambia | CA1 |
| E4 | F1 P3 | Tarjeta · leyendo | Aviso «Conectado a Andina Logística»; «Leyendo» con pulso; cifras en vivo; «Puedes seguir trabajando: te avisamos»; «Elegir etapas de deals» outline | CA3 |
| E5 | F1 P3 | Tarjeta · vacío (HubSpot sin datos) | «Tu HubSpot no tiene empresas ni contactos todavía»; sin lote vacío en Entrada | CA4 |
| E6 | F1 P4 | Tarjeta · para revisar | (A) paso 3 índigo; «Listo para revisar: N empresas y M contactos» en `head`; «Revisar en Entrada» primaria; aviso en campana e Inicio | CA3 |
| E7 | F1 P5 | Entrada · grupo pendiente, líder | Grupo HubSpot con filas 1-2-3 y cifras; «Aprobar todo de HubSpot» primaria, «Ver filas», «Descartar» | CA3, CA4 |
| E8 | F1 P5 | Entrada · grupo pendiente, AE | Mismo grupo sin botones; «Lo aprueba un Owner o un Sales Leader» | CA3 |
| E9 | F1 P5 | Entrada · aprobando y éxito | Botón con carga, sin doble clic; aviso «N cuentas y M leads entraron» + «Ver cuentas» + deshacer (P5) | CA3, CA6 |
| E10 | F1 P5 | Entrada · deals en espera | Fila 3 en `ink-mid`: «Llegan cuando apruebes las empresas» + «Elegir etapas» | CA5 |
| E11 | F2 P2 | Entrada · lote de deals | Mismo grupo; filas con «etapa en Nokko»; «no entra: etapa marcada No traer» | CA5 |
| E12 | F1 | Entrada · sin HubSpot conectado | Línea quieta «HubSpot se conecta en Conexiones» con enlace (U7) | — |
| E13 | F2 P1 | Mapeo · con pendientes | Sugeridas con su motivo; «Elige» con borde y palabra `state-watch`; «Faltan N etapas por elegir»; botón deshabilitado | CA5 |
| E14 | F2 P2 | Mapeo · completo | «Guardar y traer deals» activo, con carga; aviso «Etapas guardadas: los deals llegan a Entrada» | CA5 |
| E15 | F2 | Mapeo · pipeline «No traer» | Bloque plegado: «Sus N deals se quedan en HubSpot» | CA5 |
| E16 | F2 | Mapeo · vacío | «Tu HubSpot no tiene pipelines de deals» (línea quieta) | — |
| E17 | F2 | Mapeo · carga / error | Skeleton por bloque; error P4 + Reintentar dentro del panel | — |
| E18 | F2 | Mapeo · editar después | Caja hundida «Se aplica desde la próxima sincronización»; lo aprobado no se mueve | CA5 |
| E19 | F4 | Tarjeta · día a día | (A) sin recorrido; «Última sincronización: hoy, 06:10 · Sin cambios en HubSpot desde el 10 dic» | CA4 |
| E20 | F4 | Tarjeta · sincronizando | «Sincronizando…» deshabilitado (Owner y Sales Leader) | CA12 |
| E21 | F4 | Tarjeta · atención | Estado «Atención»; caja hundida con el motivo en palabras y «Ver filas» | — |
| E22 | F4 | Tarjeta · reconectar, Owner | Estado «Reconectar»; caja `paper-alarm` «HubSpot pidió reconectar…»; «Volver a conectar» primaria | CA9 |
| E23 | F4 | Tarjeta · reconectar, otro rol | Misma caja; «Solo el Owner puede conectar o reconectar HubSpot. Avísale.»; sin botones | CA9 |
| E24 | F4 | Tarjeta · conectada, AE | Estado y última sincronización; sin botones; quién puede qué en `text-meta` | CA1 |
| E25 | F4 | Tarjeta · carga / error de estado | Skeleton de la tarjeta; error P4 + Reintentar (P2) | — |
| E26 | F4 | Desconectar | askConfirm: «Lo aprobado se queda; los lotes pendientes siguen en Entrada» | CA10 |
| E27 | F3 | Nota · sin enlace o sin conexión | La acción no aparece en el menú | CA7 |
| E28 | F3 | Nota · conexión en «Reconectar» | Ítem deshabilitado con «HubSpot está sin acceso: avisa a tu Owner» | CA9 |
| E29 | F3 P2 | Nota · diálogo abierto | Destino, texto con foco (vacío en cuenta; etapa y próximo paso en deal), pie fijo; botón deshabilitado sin texto | CA7 |
| E30 | F3 | Nota · casilla en toque | Marcada: vista previa (A) y botón «Registrar y guardar en HubSpot» | CA7 |
| E31 | F3 P3 | Nota · enviando | Primaria con carga; diálogo y casilla bloqueados; sin doble envío | CA7 |
| E32 | F3 | Nota · éxito | Aviso «Nota guardada en HubSpot» + «Abrir en HubSpot» | CA7 |
| E33 | F3 | Nota · error | El diálogo no se cierra, el texto se queda; caja `paper-alarm` «Ya no existe en HubSpot» o «HubSpot pidió reconectar»; «Copiar texto» | CA7 |

## Textos clave

- Tarjeta: «HubSpot» · «Trae tus empresas, contactos y deals para revisar en Entrada. En HubSpot solo escribe las
  notas que tú confirmes.» · Pasos «Conectar · Leer HubSpot · Revisar en Entrada · Traer deals» · «empresas leídas» ·
  «Puedes seguir trabajando: te avisamos cuando esté listo para revisar.» · «Elegir etapas de deals» · «Sincronizar
  ahora» · «Volver a conectar» · «Lo ya traído se conserva y no se duplica nada al volver.»
- Entrada: titular P1 «5.052 filas de HubSpot esperan tu aprobación» · «1 · entran primero» · «actualizan una cuenta»
  · «no entran: sin email» · «Primero entran las empresas y después los contactos. Se deshace como cualquier lote.»
- Mapeo: «Elige a qué etapa de Nokko va cada etapa de HubSpot. Las de HubSpot no crean etapas nuevas en Nokko.»
- Nota: «Guardar nota en HubSpot» · «Se guarda en Empresa X en HubSpot» · «Desde Nokko · tu nombre» · «Desde Nokko no
  se puede borrar.» · «Guardar en HubSpot» · «Copiar texto» · «Guardar también como nota en HubSpot».

## Imagen

Ninguna (DESIGN.md §9). Sin logo, colores ni iconos de HubSpot (pedido del PM): el nombre va en texto.

## Accesibilidad

- Cifras en vivo en `role="status"` `aria-live="polite"`, actualizadas como máximo cada 5 s para no saturar al lector.
- Recorrido: lista ordenada con `aria-current="step"`; el estado nunca sólo por color (P10, palabra siempre).
- «Falta elegir»: borde + palabra; botón deshabilitado con `aria-describedby` al conteo «Faltan N».
- Diálogo: foco al texto al abrir; en error, `role="alert"` y el foco vuelve al texto conservado.
- Pulso de «Leyendo» quieto con `prefers-reduced-motion`. Destinos ≥ 44 px en celular (P8).
