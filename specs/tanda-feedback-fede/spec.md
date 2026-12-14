# Tanda feedback de Fede — arreglos chicos antes del rediseño B

Estado: **spec** (2026-12-14). Carril: **MEDIANO** (cambia comportamiento existente; sin migración, sin RLS, sin
dependencias). Origen: documento «Feedback UX/UI para Nokko» de Fede (2026-12-14, ítems FD-NN), verificado en código
por Maga, Varo y George = `docs/audits/hallazgos.md` F-013..F-019.

## Decisiones

- **D1 — Desatendido** (Marcelo, 2026-12-14: «dale a la tanda»): construir, revisión independiente, mergear y
  publicar en Lovable sin volver a preguntar. Vale sólo para esta spec. Nada de migraciones, RLS, auth config ni
  dependencias: si hace falta, se frena.
- **D2 — `use-me.ts` autorizado sólo para manejo de error** (Marcelo, 2026-12-14): se puede leer el error de
  `profiles`/`org_members` y exponer un estado de error. No se toca login, sesión, `src/lib/session*.ts`, el
  `beforeLoad`/`errorComponent`/`pendingComponent`/`ssr` de `src/routes/_authenticated/route.tsx` (l. 62-80) ni
  `__root.tsx`.
- **D3 — Patrones existentes** (`ScreenState`/P2, `errorText()`, P4, P14 `mergeServerEdits`, `askConfirm`,
  `ui/progress.tsx`, `NativeSelect`). El estilo visual nuevo (dirección B) no entra acá: va en `specs/ui-amigable/`.
- **D4 — Cifras sólo del código.** Los textos de límites usan las constantes existentes (`LEAD_LIMITS.maxLeads`), nunca
  números escritos a mano ni estimados.

## Criterios de aceptación

- **CA1 (F-013 · FD-03).** Si falla la carga del usuario o de sus empresas (`use-me.ts:66-72`), la app muestra un
  estado de error con «Reintentar» (P2) en el centro y no deja la barra vacía ni el centro en blanco
  (`route.tsx:160,306`). **Nunca** cae en `OrgOnboarding` (crear empresa) por un error de lectura: sólo cuando la
  lectura fue exitosa y no hay empresas. Test: error en `org_members` → no se ofrece crear empresa.
- **CA2 (F-014 · FD-07).** El desplegable de línea de producto en Productos (`products.tsx:293-301`, y el mismo
  mecanismo en `motions.tsx:333`) tiene valor local optimista: con flechas cambia sin rebotar; si el guardado falla,
  vuelve al valor anterior y muestra `errorText` (P4).
- **CA3 (F-015 · FD-08).** La `key` de la fila de Productos es sólo el id (`products.tsx:231`); guardar un campo no
  borra lo que se está escribiendo en otro (P14). Test: editar precio y luego coste con Tab conserva ambos.
- **CA4 (F-016 · FD-09/14).** Import CSV de leads (`leads.entrada.tsx:549-593`): barra `ui/progress` con «X de N
  filas», aviso «No cierres esta pestaña» mientras corre y `beforeunload` activo; si se corta o falla: «Entraron X de
  N. Vuelve a subir el mismo archivo: no duplica». Junto al botón: «Sin tope de filas; se envía de a {maxLeads}».
- **CA5 (F-017 · FD-15).** El campo «Por envío» de una conexión no acepta más que `LEAD_LIMITS.maxLeads` (hoy 200) y
  lo dice; valores guardados mayores se muestran con el tope real. Sin migración (sólo UI y validación del cliente
  y de la server function que guarda, si existe).
- **CA6 (F-018 · FD-11).** Battlecards G2 por nombre (`apify.ts:188-202`, `pickG2Product`): sin coincidencia exacta o
  por prefijo no se toma `list[0]`; se devuelven las opciones (máx. 5) para que la persona elija, o «No encontramos
  ese producto en G2; pega la URL». Sin gasto extra de Apify por elegir.
- **CA7 (F-019 · FD-02).** Cuando margen o payback salen «—» (`unit-economics.ts:85-102`, `deal-lines.ts:72-82`), el
  texto dice qué falta cargar («Carga el costo de {producto/plan} en Productos», «Falta el CAC real») con enlace.
- **CA8.** Lint, tsc, test y build en verde; un test por CA automatizable, visto en rojo primero.

## Fuera de alcance

F-020 (carga lenta → `specs/ui-amigable/` capa 1); F-021 aviso de pausa diaria (migración); F-022..F-026; estilos de
la dirección B; procesar el CSV en el servidor.
