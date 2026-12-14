# Avisos de cupo: pausa diaria de conexiones y calificación de a 25

Revisado: 2026-12-14 · Carril: MEDIANO · Sin migración · Hallazgos: F-021, F-022 · Fuente: feedback de Fede (FD-10, FD-12, FD-16)
Patrones: DESIGN P21 «Tarea larga», P22 «Cupo y pausa», P3, P4, P10, P12.

## Problema
- **F-021:** una conexión de entrada de leads (webhook, CSV por API) que supera `daily_limit` se pausa en silencio
  (`reserve_intake_quota`, migración 0104: `active=false`, `paused_reason`). Sólo queda una línea roja en Entrada de
  leads (`leads.entrada.tsx:208`) y no se ve el uso del día (`day_count`/`day_date` existen en `lead_sources`).
- **F-022:** la calificación con IA toma como máximo 25 leads por corrida (`lead-qualify.functions.ts:5`, `MAX = 25`)
  y nadie lo dice al importar ni al calificar.

## Decisiones
- **D1** (Marcelo, 2026-12-14): flujo completo del carril (spec → Maga → Varo → build Sonnet → revisión → su sí).
- **D2** (Marcelo): la pausa se avisa con una tarjeta en Inicio «Una conexión se pausó» para quien gestiona conexiones
  (Owner, Sales Leader, Marketing: `canManage` de `leads.entrada.tsx:88`) y un aviso arriba de Leads y de Entrada de
  leads.
- **D3** (Marcelo): no hay reanudación automática; se reactiva a mano con «Reactivar» como hoy. Sin cambios en la base.
- **D4** (orquestador): cifras sólo desde datos o constantes (`daily_limit`, `max_per_request`, `day_count` del día,
  `MAX` exportado); nunca un número escrito en el texto. Si `day_date` no es hoy, el uso de hoy es 0.

## Criterios de aceptación
- **CA1** En Entrada de leads cada conexión muestra «Hoy: N de M filas · máximo K por envío» (P22). Test.
- **CA2** Conexión pausada por límite diario: aviso visible (P22, `ui/alert`) con el motivo y «Reactivar» (si
  `canManage`); arriba de Leads y de Entrada de leads mientras haya alguna pausada. Test.
- **CA3** Inicio: tarjeta «Una conexión se pausó» (verbo + una línea con el nombre) sólo para `canManage`, sólo si hay
  alguna pausada, respetando el tope de 4 y el orden por urgencia de `src/lib/home-cards.ts`; lleva a Entrada de leads.
  Test por rol.
- **CA4** Al terminar una importación de leads y junto a la acción de calificar con IA: «La IA califica hasta 25 leads
  por vez. Para el resto, vuelve a tocar Calificar», con el número desde `MAX`. Test.
- **CA5** lint, tsc, test, build en verde; sin migración, sin dependencias, sin tocar archivos NUNCA ni RLS.

## Fuera de alcance
Reanudación automática (D3) · avisos por mail o Telegram · cambiar los límites.
