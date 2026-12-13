# UI más amigable — diseño (dirección B)

## Flujo y usabilidad

Maga · 2026-12-13 · Respeta D3 (gana lo amable), D4 (capas), D5 (SVG a mano). Sin cambios de rutas, permisos ni datos.
**Tarea.** Founder o leader B2B entre dos llamadas (también AE/SDR que entran 10+ veces al día): saber qué mover
hoy y llegar ahí. Termina cuando abrió la cosa correcta (sugerencia, deal, cuenta) o le preguntó a Nokko.

**1 · Barra lateral.** Arriba, «Pregúntale a Nokko ⌘J» (abre el mismo panel AGT-01; reemplaza el botón «Agente ⌘J»
de tinta llena de la cabecera, FL-24). Cuatro grupos, sin «Más» (cajón de sastre = Hick + Nielsen 2):
- **Tu día** (fijo): Inicio · Sugerencias · Aprobaciones — lo que espera tu decisión.
- **Vender** (fijo): Cuentas · Leads · Pipeline · Personas · Respuestas · Descubiertos.
- **Tu estrategia** (plegable, abierto por defecto): Estrategia GTM · Plays · Métricas · Productos · Conocimiento ·
  ABM y partners · Asesor GTM (`leadersOnly`) · Ciclo GTM, Debates, Theory U (`advancedOnly`).
- **Ajustes** (plegable, cerrado): Empresa · Equipo · Conexiones · Conectar asistentes · Memoria.
- `paletteOnly` siguen igual: Puesta en marcha (píldora de setup + tarjeta de Inicio + ⌘K) y Configuración (⌘K).
26 de 26 entradas mapeadas; sólo cambian `key`/`title` de grupo; `leadersOnly`/`advancedOnly` intactos (P7 se
reescribe con estos grupos). Móvil sin cambios (P8; M-007 sigue abierto).

**2 · Inicio «¿Qué movemos hoy?».** Saludo → pregunta (h1) → campo → hasta 4 tarjetas → «Mientras tanto».
- Escribir: el campo tiene foco al entrar (sólo escritorio); ↵ envía, ⇧↵ salto de línea; vacío = Enviar apagado.
  Al enviar se abre el panel del agente con la pregunta ya mandada (no hay chat nuevo ni cambio de ruta). Debajo,
  «Nada sale sin tu permiso» (P13). IA en pausa por tope: campo apagado + FL-84 (Owner) / FL-85 (resto); las
  tarjetas siguen andando porque no usan IA.
- Tarjeta = navegación directa con el ítem elegido (`/inbox?item=`, filtro en Pipeline o Cuentas), 1 verbo + 1 línea
  con dato real. Sólo aparece si su conteo es > 0, orden por urgencia, máx. 4, nunca un número inventado (P1, §10).
  - Owner / Sales Leader: Decide lo urgente · Rescata deals en riesgo · Completa N cuentas (lleva al filtro, no lanza
    el job de gasto) · Termina tu estrategia (si falta) o Aprobaciones pendientes.
  - AE: Tu próxima reunión o tarea · Tus deals sin actividad · Respuestas nuevas · Tus sugerencias.
  - SDR: Leads por calificar · Respuestas nuevas · Tareas de hoy · Tus sugerencias.
- «Mientras tanto»: la línea-conclusión de P1 (pasa del h1 a esta línea, sólo en Inicio) + lista Hoy (`data-tour=
  "home-today"` se conserva, P15). Desaparecen «Completar con IA» y «+ Nuevo deal» de arriba: una sola primaria (X13).
- Vacío (0 tarjetas): ilustración + «Estás al día. Pregúntale a Nokko qué preparar» (el campo es la acción, P3).
  Empresa nueva: la única tarjeta es «Empieza tu puesta en marcha» (reemplaza HOME-02).

**3 · Cuentas en tarjetas.** Cabecera P12: «Nueva cuenta» primaria + «Buscar empresas de tu ICP» outline; Reparto,
Completar cuentas e Importar CSV a «Más acciones» (cierra X13). Píldoras exclusivas: Todas · Mías · Necesitan
atención · Sin completar (con conteo). Orden: necesitan atención primero, después puntuación. Salud = punto + palabra (P10).
- **Elegida: vista Tabla opcional, recordada en el dispositivo** (preferencia local como «Modo avanzado», P7; sin
  migración). Un clic «Tabla» y queda así en cada visita. Selección y borrado en lote (FL-111) viven en Tabla.
  En < md siempre tarjetas. ⌘K sigue siendo el atajo universal.
- Descartada: atajos de teclado (J/K, /) como mitigación. No devuelven lo que el AE pierde (comparar columnas y
  operar en lote) y son invisibles hasta que alguien los enseña (Krug, Nielsen 6).

**4 · Puesta en marcha de a una pregunta.** Sólo el paso 1 «Lo básico» se parte; 2–7 conservan su contenido con el
marco nuevo (barra de 7 segmentos + «Lo básico · pregunta 2 de 3», ilustración de cabecera).
- P1 «¿Dónde estás hoy?» (madurez): tocar una opción avanza sola, sin Continuar.
- P2–P4 ¿Qué vendes? · ¿A quién? · ¿Cómo lo vendes?: un campo, «Con una frase basta», Continuar primaria, Atrás
  fantasma (no en P1). Las respuestas previas quedan como línea con ✓ + «Cambiar», que vuelve a esa pregunta.
- Con web o material: «Leer mi web» (tarjeta debajo) precarga las 3 y salta a una pantalla «¿Está bien así?» con las
  tres respuestas, «Sí, seguir» primaria y «Cambiar» por fila (el sistema resuelve, Nielsen 7). La rama «docs
  primero» queda en esa tarjeta como «Subir mis archivos» (FL-33).
- Guardar: se guarda al Continuar y al salir del campo (ya existe); línea fija «Se guarda solo. Puedes seguir
  después». «Seguir después» (texto) → Inicio, donde la tarjeta «Termina tu estrategia · te faltan N de 7» vuelve
  al paso guardado y a la primera pregunta sin responder (se deriva de `basics`, sin dato nuevo).
- Barra de pasos: segmentos alcanzables clicables con `canOpen`; F-007 (confirmar volver a fuentes) intacto.

**5 · Vacíos con ilustración** (P3 + §9 nueva). Una pieza por pantalla principal, nunca junto a datos:
Inicio sin tarjetas · Sugerencias al día · Cuentas · Leads · Pipeline (hoy sin vacío, X12) · cabecera de cada paso
de Puesta en marcha. Sin ilustración: vacío por filtro o búsqueda (línea quieta), bloques secundarios (P3), error
(P4), sin permiso (P2). Cierra X12: un solo vacío en las pantallas principales.

**Antes → después**
| Flujo | Pasos | Decisiones | Clics | Dudas |
| --- | --- | --- | --- | --- |
| F1 Ir a Personas/Respuestas/Aprobaciones | 2→1 | 2→1 | 2→1 | 1→0 |
| F2 Preguntarle a Nokko desde Inicio | 2→1 | 1→1 | 2→1 (↵) | 1→0 |
| F3 AE llega a una cuenta suya en riesgo (en «Mías») | 3→2 | 1→1 | 2→2 | 1→0 |
| F4 Puesta en marcha, paso 1 (sin web · web ya precargada) | 1→4 · 1→2 | 4→4 · 4→2 | 2→4 · 2→2 | 3→1 · 3→0 |
Total sin web: pasos 8→8 · decisiones 8→7 · clics 8→8 · dudas 6→1. F4 suma clics a cambio de carga: costo aceptado en D3.

**Problemas que cierra:** U1 «Más» con 11 entradas mezcla trabajo y ajustes (Hick, N2 · 2) · U2 el agente compite
con la primaria y no está donde nace la intención (Fitts, X5 · 2) · U3 Inicio con dos primarias y sin acción evidente
(Hick, X13 · 3) · U4 Cuentas sin «Mías» y con 5 acciones (N7, P12 · 2) · U5 paso 1 con 4 decisiones y guardado
silencioso (N1, revelación progresiva · 3) · U6 tres vacíos distintos (N4, X12 · 2).

**No cambiaría:** rutas, permisos y ⌘K (P7) · Sugerencias y sus atajos ↵ H E (P9, P16) · deshacer antes que
confirmar (P5) · los pasos 2–7 de la Puesta en marcha · la puesta para no leaders (ONB-09) · barra móvil (P8).
Fuera de alcance, sigue abierto: FL-89 (tarea sin destino en Hoy, FLX-13).
