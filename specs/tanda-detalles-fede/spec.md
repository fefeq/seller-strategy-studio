# Tanda de detalles de Fede (restos de #250)

Revisado: 2026-12-14 · Carril: MEDIANO · Sin migración · Origen: nits de la revisión independiente de #250 (specs/tanda-feedback-fede)

## Decisiones
- **D1** (Marcelo, 2026-12-14): «terminá de implementar todo» para el UAT; cada PR espera su sí para mergear.
- **D2** (orquestador): no se toca login, sesión, `src/lib/session*.ts` ni `beforeLoad`/`errorComponent`/`pendingComponent`/`ssr` de `_authenticated/route.tsx`; en `use-me.ts` sólo manejo de errores. Si un CA lo exige, se frena y se pregunta.
- **D3** (orquestador): ningún cambio de comportamiento de gasto ni de confirmaciones de gasto.
- **D4**: fuera de alcance: el tope de 500 cuentas por envío (es lo que acepta su enlace) y la segunda confirmación de gasto al elegir opción de G2 (decide Marcelo).

## Criterios de aceptación
- **CA1** Un error al leer `profiles` no bloquea toda la app: si membresías y empresa se leyeron bien, la app abre con un nombre de respaldo y el error se registra con `safeErrorLog`. Test.
- **CA2** «Reintentar» (estado de error de la app y de `ScreenState`) muestra «Reintentando…» y queda desactivado mientras reintenta. Test.
- **CA3** La importación de leads protege la salida (`beforeunload`) y además confirma con `askConfirm` si la persona navega dentro de la app a mitad de la importación. Test.
- **CA4** «Entraron N» cuenta los leads creados, no los enviados (la respuesta del servidor ya los distingue o se agrega un campo compatible). Test.
- **CA5** Un nombre de competidor ambiguo en un paso de play no falla en seco: dice qué pasó y pide pegar la URL de G2 (F-018). Test.
- **CA6** lint, tsc, test, build en verde; sin dependencias ni migración.
