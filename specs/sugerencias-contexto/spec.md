# Sugerencias con contexto: señal, decididas y decisión en grupo (F-023)

Revisado: 2026-12-14 · Carril: MEDIANO · Origen: feedback de Fede FD-22, FD-23, FD-24 · Hallazgo: F-023
Código: `src/components/queue-why.tsx:86-106`, `src/lib/use-queue-decisions.ts:94-118`, `src/components/queue-view.tsx`, ADR-001 y ADR-002 (cola única).

## Problema
1. Las sugerencias operativas no muestran la señal o dato que las originó (FD-22).
2. No hay vista de lo ya decidido con su motivo, así que se reevalúa lo mismo (FD-24).
3. No se pueden agrupar sugerencias de una misma iniciativa ni aceptar o descartar en grupo (FD-23).

## Decisiones
- **D1** (Marcelo, 2026-12-14): «terminá de implementar todo» para el UAT; cada PR espera su sí para mergear.
- **D2** (orquestador): sin migración si las decisiones ya se guardan (Sergio lo confirma); las acciones siguen sólo desde el servidor (ADR-001); la decisión en grupo reutiliza la cola única (ADR-002) y respeta deshacer antes que confirmar (P5).
- **D3**: cifras y señales sólo de datos existentes; nunca inventadas (P1).

## Criterios de aceptación (borrador; Sergio, Maga y Varo los ajustan)
- **CA1** Cada sugerencia operativa muestra la señal que la originó, con el dato real (P3, P4). Test.
- **CA2** Vista «Decididas» con la decisión, quién y cuándo, y el motivo si existe. Test.
- **CA3** Agrupar por iniciativa y decidir en grupo con deshacer; los permisos por sugerencia no cambian. Test por rol.
- **CA4** lint, tsc, test, build en verde.
