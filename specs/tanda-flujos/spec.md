# Tanda de flujos — los 8 🟡 de la auditoría de flujos

Estado: **spec** (2026-12-12). Carril: **MEDIANO** (cambia comportamiento existente; sin migración, sin RLS, sin
dependencias). Origen: `docs/audits/flujos-2026-12.md` §4 (FLX-01..08) = `docs/audits/hallazgos.md` P-043..P-050.

## Decisiones

- **D1 — Desatendido** (Marcelo, 2026-12-12: «implementa las correcciones»): construir, revisión independiente,
  mergear y publicar en Lovable sin volver a preguntar. Vale sólo para esta spec. Nada de migraciones, RLS, auth
  config ni dependencias: si hace falta, se frena.
- **D2 — Patrones existentes, no inventar.** Confirmaciones con `askConfirm` (destructivo sólo con confirmación,
  DESIGN §7); cambios sin guardar con `askUnsaved` / `useUnsavedGuard` (P14); textos «a quién pedírselo» con el
  `ASK_OWNER` de `src/components/home/strategy-week-line.tsx:15`; errores con `errorText()`; iconos con `IconText`.
- **D3 — FLX-04 sólo UI.** No se cambia `emailRedirectTo` ni la configuración de Auth (requiere URL permitida en
  Lovable; queda en P-046 como pendiente). Sí: pantalla de estado tras crear cuenta, «Reenviar el mail»
  (`supabase.auth.resend`), «Usar otro email», y «Empezar» abre `/auth` en modo crear cuenta.
- **D4 — Por rol, decidido en el cliente con el rol que ya se tiene** (`useMe` o equivalente); el servidor no
  cambia permisos. Owner = puede cambiar topes; el resto, «Pídele al Owner…».

## Criterios de aceptación

- **CA1 (P-043).** Con cambios sin guardar en el panel del deal, cerrar (Esc, ✕, clic afuera) o «Abrir cuenta y
  plan →» pregunta «Guardar / Descartar / Seguir editando»; sin cambios, cierra como hoy.
- **CA2 (P-044).** «Eliminar» documento pide `askConfirm` con el título y, si falla, muestra `errorText`.
- **CA3 (P-045).** Borrar etapa pide `askConfirm` «¿Borrar la etapa X?» con el número de deals que tiene; el botón
  es `IconText` con texto «Borrar».
- **CA4 (P-046).** Tras «Crear cuenta» queda una pantalla «Revisa tu email» con el mail, «Reenviar el mail» y
  «Usar otro email»; «Empezar» de la landing abre el modo crear cuenta.
- **CA5 (P-047).** Lectura bloqueada por el límite EUR: Owner ve «Súbelo en Conexiones» con enlace a
  `/integrations`; el resto ve «Pídele al Owner que suba el límite»; «Seguir sin lectura» es la salida principal.
- **CA6 (P-048).** El aviso de pausa por límite EUR dice qué hacer por rol (Owner → al campo del límite; resto →
  «Pídele al Owner…») y Inicio muestra una línea cuando lo automático con costo está en pausa por ese límite.
- **CA7 (P-049).** «Importar desde tu CRM» del Inicio vacío lleva a `/leads/entrada` con un texto que nombra lo
  que existe (webhook o CSV).
- **CA8 (P-050).** En «Nada urgente», el primario es «Buscar empresas de tu ICP» sólo para Owner/Sales Leader; AE
  y SDR ven otro primario que sí pueden usar.
- **CA9.** Lint, tsc, test y build en verde; un test por CA automatizable, visto en rojo primero.

## Fuera de alcance

Los 🔵 (P-051..P-061); `emailRedirectTo`; unificar los dos topes (EUR y US$), que va con `specs/ui-amigable/`.

## Validación

Pendiente: build, revisión independiente, merge, publicar, prueba manual (crear cuenta nueva, panel del deal con
cambios, borrar documento y etapa de prueba, Inicio como AE).
