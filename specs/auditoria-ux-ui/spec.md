# Auditoría de flujos, UX y diseño visual de Nokko

Estado: **en curso**. Carril: AUDITORÍA. Fecha: 2026-12-10.

## Decisiones

- **D1 (Marcelo, 2026-12-10):** se corre el plan completo.
  1. Capturas en el navegador de Orca, sólo navegación, a 375 y 1440 px. La carpeta es
     `scratchpad/capturas/flujos/<flujo>/`.
  2. Paul audita 5 flujos en paralelo: onboarding, leads → pipeline, cuentas, estrategia y agente + configuración.
  3. Maga (UX) y Varo (VD) revisan en paralelo, con las capturas y los hallazgos de Paul.
- **D2 (Marcelo, 2026-12-10):** antes de su revisión, Varo arma `DESIGN.md` a partir de lo que ya existe
  (`src/styles.css`, componentes de `src/components/ui` y capturas). La revisión visual se mide contra ese
  documento.
- **D3:** los hallazgos van a `docs/audits/hallazgos.md` (P-008 en adelante, M-, V-), y Marcelo los prioriza.
  Antes, Paul ya auditó el flujo diario (Inicio → Bandeja): P-001 a P-007.

- **D4 (Marcelo, 2026-12-10):** la pantalla `/inbox` se llama «Sugerencias». El menú cambia «Bandeja» por
  «Sugerencias», para no chocar con la bandeja de respuestas de Gmail. Es el X17 del `DESIGN.md`; el fix va por su
  carril.
- **D5 (Marcelo, 2026-12-10):** se aprueba la dirección de Varo, «Nokko ya hizo la cuenta y te deja la decisión»,
  con Attio y los gráficos de The Economist como referentes. Linear deja de ser referente y se saca de `DESIGN.md` y
  de `src/styles.css`.
- **Estado:** `DESIGN.md` listo (Varo, con las inconsistencias X1 a X17). Las capturas de los 5 flujos están en
  `scratchpad/capturas/flujos/`. Paul ya está auditando los 5 flujos.

- **D6 (Marcelo, 2026-12-10):** «Sugerencias» pasa a ser la única cola donde se decide, con un estado «Estás al
  día». Absorbe Aprobaciones, las acciones pendientes del Agente y las del piloto automático (M-001, P-002). Va con
  spec propia, carril MEDIANO o GRANDE.
- **D7 (Marcelo, 2026-12-10):** en el onboarding, los pasos 4 (hallazgos) y 6 (aprobar) se funden en una sola
  revisión por bloque, con sus hallazgos y su fuente adentro. Se suma un paso final, «Tu primer número» (cuota +
  pipeline) (M-002). Va con spec propia.
- **D8 (Marcelo, 2026-12-10):** regla de cabecera para todas las pantallas: como máximo 1 botón principal y 1
  secundario; el resto va en «Más acciones» (V-002). Se agrega a `DESIGN.md`.
- **Pendientes de Marcelo:**
  - Color de la llave de la marca: índigo, o teal con token propio (V-009).
  - Switch encendido: índigo o tinta-mid.
  - Nombre del recorrido de puesta en marcha (M-003).
- **Siguiente:**
  1. Specs de la cola única (D6) y del onboarding (D7).
  2. Lotes de arreglos CHICOS sin decisión de producto: errores crudos, confirmaciones, estados de error, CSV de
     Excel.

## En paralelo

El fix de O-001 (`specs/o-001-sugerencias-con-accion/`) está esperando el plan técnico de Sergio, que Marcelo
tiene que aprobar.
