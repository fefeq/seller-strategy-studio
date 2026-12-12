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

## Build (2026-12-12, rama `fix/tanda-flujos`)

Un commit por hallazgo, test escrito antes y visto en rojo. Sin migración, RLS ni dependencias; `emailRedirectTo`,
`src/lib/session*.ts` y el guard de `/_authenticated` sin tocar. Chequeos: lint (0 errores), `tsc`, 7994 tests, build.

| CA / hallazgo | Qué se hizo                                                                                                                                                                                                                                                              | Dónde                                                                                                          | Test                                                  |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| CA1 · P-043   | `useUnsavedGuard(dirty, save)` en el panel: cubre Esc, ✕, clic afuera, otra tarjeta y «Abrir cuenta y plan →» (todo navega). `save()` ahora devuelve si guardó. `dealFormDirty` puro.                                                                                    | `src/routes/_authenticated/deals.tsx:453-480`, `src/lib/deal-form.ts`                                          | `deal-form.test.ts` (+ guardia de fuente)             |
| CA2 · P-044   | `askConfirm` con el título; el borrado muestra «Documento eliminado.» y, si falla, `errorText`.                                                                                                                                                                          | `src/components/hub/doc-editor.tsx:116`, `hub-screen.tsx` (`del`)                                              | `doc-editor-delete.test.tsx`                          |
| CA3 · P-045   | Cuenta los deals de la etapa y pregunta «¿Borrar la etapa «X»?» («Hoy tiene N deals»); botón `IconText` Trash2 «Borrar». **Decisión:** con N > 0 no se ofrece confirmar (la base no la borraría): aviso «Muévelos a otra etapa y vuelve a borrarla».                     | `src/components/stage-settings.tsx:128`                                                                        | `stage-settings-delete.test.tsx`                      |
| CA4 · P-046   | Pantalla «Revisa tu email» (`CheckEmail`) con «Reenviar el mail» (`auth.resend`, mismo `emailRedirectTo`) y «Usar otro email»; «Empezar» → `/auth?modo=crear`.                                                                                                           | `src/components/auth/check-email.tsx`, `src/routes/auth.tsx`, `src/routes/index.tsx`, `src/lib/auth-mode.ts`   | `check-email.test.tsx`, `auth-mode.test.ts`           |
| CA5 · P-047   | El error del servidor pasa a `LIMIT_ERROR` (sin «Súbelo…»); la pantalla elige por rol: Owner → enlace a `/integrations`, resto → «Pídele al Owner que suba el límite.»; «Seguir sin lectura» es el primario. Los jobs viejos con el texto anterior también se reconocen. | `src/lib/budget-copy.ts`, `src/components/onboarding/reading.tsx:65`, `src/lib/onboarding.server.ts`           | `budget-copy.test.ts`, `reading-limit.test.tsx`       |
| CA6 · P-048   | Aviso de pausa: Owner → botón «Subir el límite» (foco en `#limite-eur`), resto → `ASK_OWNER_LIMIT`. Línea quieta bajo «Hoy» (`BudgetPauseLine`, misma query `orchestrator-status`).                                                                                      | `src/components/orchestrator/budget-panel.tsx`, `src/components/home/budget-pause-line.tsx`, `today-inbox.tsx` | `budget-panel.test.tsx`, `budget-pause-line.test.tsx` |
| CA7 · P-049   | «Traer deals por webhook o CSV» → `/leads/entrada`.                                                                                                                                                                                                                      | `src/lib/today-inbox.ts` (`CRM_IMPORT`), `src/routes/_authenticated/home.tsx`                                  | `today-inbox.test.ts`                                 |
| CA8 · P-050   | `nothingUrgentPrimary(roles)`: leader → «Buscar empresas de tu ICP»; AE/SDR → «Ver mis cuentas» (`/accounts`), y el agente queda secundario.                                                                                                                             | `src/components/home/guide-card.tsx:105`, `src/lib/today-inbox.ts`                                             | `today-inbox.test.ts`                                 |

**Notas de revisión:** `ASK_OWNER_LIMIT` («Pídele al Owner que suba el límite.») es una variante deliberada de `ASK_OWNER` (que habla de revisar el tope de IA); una etapa con deals avisa en vez de pedir confirmación.

**Lo que queda manual** (no automatizable aquí): crear una cuenta nueva y reenviar el mail (el enlace del mail sigue
cayendo en la landing: pendiente P-046, `emailRedirectTo`); panel del deal con cambios → Esc, ✕, clic afuera y el
enlace de cuenta; borrar un documento y una etapa de prueba; Inicio como AE (primario «Ver mis cuentas»); con el
límite EUR en 0 €, ver el aviso en Conexiones y la línea en Inicio como Owner y como Sales Leader/AE.

## Validación

Pendiente: revisión independiente, merge, publicar y la prueba manual de arriba.
