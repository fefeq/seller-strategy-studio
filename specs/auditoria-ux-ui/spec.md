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

## En paralelo

El fix de O-001 (`specs/o-001-sugerencias-con-accion/`) está esperando el plan técnico de Sergio, que Marcelo
tiene que aprobar.
