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

## Build (2026-12-14, rama `fix/tanda-detalles-fede`)

Un commit por CA; cada test se vio en rojo antes del arreglo. Lint (0 errores), tsc, test (600 archivos; 8651 tests tras la revisión)
y build en verde. Sin migración ni dependencias; no se tocó login, sesión ni la guarda de `route.tsx`.

- **CA1.** `use-me.ts`: el error de `profiles` se registra con `safeErrorLog`; la empresa actual sale del RPC
  `current_org()` que ya existe y, si tampoco responde y hay una sola, de esa. Con varias y sin respuesta sigue siendo
  error: abrir otra empresa mostraría rótulos que no son los de los datos. Nombre de respaldo en `lib/person-name.ts`.
- **CA2.** `hooks/use-retry.ts`, usado por `ScreenState` y la barra. React Query vuelve a «pending» al reintentar, así
  que el bloque mantiene el error con el botón apagado. Se devolvió la promesa en los `refetch` que la tiraban.
- **CA3.** `useBlocker` + `askConfirm` en la importación. El aviso de cerrar la pestaña pasó del componente a la
  importación: el envío sigue si la persona cambia de pantalla, y por eso el texto no dice que se corta.
- **CA4** (ajustado en la revisión, ver abajo). `ingestLead` devuelve `leadCreated` e `importLeads` suma `leadsCreated` (en etapas de venta `status` habla
  del deal). El aviso final y «Entraron N» usan leads creados; si hubo actualizados, se dice aparte.
- **CA5.** Paso de reseñas de un play propio: la pausa es la de antes (mismo gasto), con motivo
  `competitor_ambiguous`, texto que pide la URL de G2 en Posicionamiento, y el paso lee esa URL.
  `splitCompetitors` ya no corta una URL por sus «/».

### Revisión independiente de #260 (2026-12-14)

Arreglado, cada uno con su test en rojo primero:

- CA1: `current_org()` sin error pero vacío, con varias empresas, también es error.
- CA5: el enlace de G2 se usa sólo si está junto al nombre del primer competidor o si hay uno solo; en cualquier otro
  caso se busca por nombre (y, si G2 no lo resuelve, sale el aviso de CA5).
- CA4: una fila de venta sobre un lead que ya estaba cuenta como actualizada; tras un lote fallido se dice «Entraron al
  menos N» (o «No se confirmó ningún lead nuevo»).

**Pendiente (hallazgo 5, no se arregló):** tras «Salir» a mitad de una importación y volver, la pantalla arranca de cero:
no muestra la que sigue corriendo y deja empezar otra. No duplica registros.

**Al traer `main` con #259:** la pantalla de importación terminada (`specs/avisos-cupo` D7, CA4) dice «Entraron N
leads» con N = nuevos + actualizados, y se dejó así. El aviso de importación cortada de esta tanda sigue contando sólo
leads creados. Unificar las dos definiciones queda para decidir.

**Abierto (decide Marcelo):** un play en pausa de seguridad no se puede reactivar (regla previa); por eso el texto pide
crear uno nuevo. Permitir reactivar sólo este motivo cambia el circuito de gasto.

**Queda manual (en la app publicada):** 1) Entrada: subir un CSV de más de 200 filas, tocar otra sección a mitad
(«Seguir aquí» y «Salir») e intentar cerrar la pestaña. 2) Con la red cortada tras iniciar sesión, «Reintentar» muestra
«Reintentando…». 3) Play propio con paso de reseñas y un competidor ambiguo (gasta Apify): ver el motivo de la pausa.
CA1 no tiene prueba manual práctica: queda cubierto por sus tests.
