# Diseño — Win rate inicial con benchmark citado (F-012)

## Flujo y usabilidad
Maga · 2026-12-14 · respeta D1–D4 y S1–S5. Tarea: un Owner o Sales Leader sin deals cerrados quiere un win rate de
partida que pueda defender; terminó cuando el segmento tiene la cifra guardada y se ve de dónde salió.

FLUJO ACTUAL: onboarding (P1 ve el campo punteado «Win rate (%)» → P2 inventa una cifra → P3 «Guardar» del bloque) ·
editor (P1 celda «Win rate obj. %» → P2 escribe → P3 se guarda al salir, sin aviso) · pasos 4 · decisiones 2 · clics 3
+ tipeo · dudas 4 (dos «¿qué número pongo?», «¿es razonable?», «¿se guardó?»).
PROBLEMAS:
- U1 · onboarding P2 · sin deals no hay de dónde sacar la cifra: inventa o abandona · Nielsen 6, reconocer > recordar · 3
- U2 · editor P2 · lo mismo en la tabla, sin ninguna pista · Nielsen 6 · 2
- U3 · origen · hoy `sourceText` diría «Automático · …» de una cifra que eligió la persona · Nielsen 2 · 2
- U4 · editor · chips en cada celda vacía ensanchan una tabla de 8 columnas · revelación progresiva · 2
FLUJO PROPUESTO (lo mismo en los dos lugares, misma terminología «Referencia de mercado», ya usada en `motions.tsx`):
- **Onboarding**, debajo del campo y de la línea de siempre («Sin win rate no entra…»), sin plegar:
  «Elige una referencia de mercado o escribe el tuyo:» + dos botones píldora «19 % · nuevo logo» «45 % · expansión»
  (≥ 44 px, P8; `aria-pressed`) + «Nuevo logo: vender a clientes nuevos. Expansión: vender más a quienes ya son
  clientes.» + línea `text-meta`: «Ebsta + Pavilion, GTM Benchmarks Report 2025 · datos 2024, tech/SaaS global ·
  oportunidades ganadas sobre abiertas · Ver estudio» (enlace con icono + texto, P6, «se abre en otra pestaña»).
- **Editor de segmento**, sólo en celdas vacías: bajo el campo, botón texto «Ver referencia» → Popover (clic, no
  hover) con el mismo bloque. Elegir guarda al instante como hoy el blur y cierra; se deshace borrando o editando (P5).
  En la tarjeta móvil del segmento, mismo botón.
- **Fuente**: línea visible, nunca tooltip (P8: nada importante depende de pasar el mouse; CA1 dice «a la vista»).
ESTADOS:
- **Sin dato**: campo vacío, se lee «sin dato» como hoy (CA2); ningún botón viene marcado.
- **Referencia elegida**: el campo muestra la cifra, el botón queda con ✓ y debajo «Referencia elegida: 19 % · nuevo
  logo. Puedes cambiarla.»; guardado, origen «Referencia · Ebsta + Pavilion 2025 · elegida por ti» (CA4, ver PM).
- **Editada después**: al cambiar la cifra se desmarca el botón, desaparece la línea de referencia y al guardar el
  origen pasa a «Escrito por ti · Confirmado» (`stampPerson`). Volver a tocar el botón la restablece.
- **Con dato propio** (`closedSample ≥ 1` en 365 días, S2): sin botones ni Popover. Una línea `text-meta` bajo la
  celda: «Referencia de mercado: 19 % nuevo logo · 45 % expansión (Ebsta + Pavilion, 2025) · Ver estudio». Sin
  «por encima/debajo», sin colores de estado ni orden que sugiera comparación (S5, P10).
FLUJO PROPUESTO (conteo): onboarding P1 elige o escribe → P2 «Guardar»; editor P1 «Ver referencia» → P2 elige (guarda)
· pasos 4 · decisiones 2 · clics 4, sin tipeo · dudas 1 («¿esto aplica si no soy SaaS?», dicho en la fuente).
POR QUÉ ES MEJOR: dos opciones visibles en vez de una cifra de memoria (Nielsen 6, Hick con 2); definición junto al
botón (Krug); Popover sólo en la tabla (revelación progresiva); origen honesto (Nielsen 2).
LO QUE NO CAMBIARÍA: el campo punteado y su línea de por qué; el guardado al salir del editor; el umbral de S2.
