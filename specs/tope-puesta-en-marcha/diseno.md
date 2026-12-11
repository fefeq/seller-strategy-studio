# Diseño — Tope de IA en la Puesta en marcha

Sin flujo de Maga: bloque opcional en un paso existente, sin pasos nuevos (decisión del orquestador). Los estados se atan a CA.

## Dirección visual
Revisado: 2026-12-11 · Superficie: existente · Respeta: D1, D3–D9, S2–S5, S7.
Sin momento firma propio: la firma del paso es la cuenta del pipeline (P1) y el bloque no compite con ella. Se lee
como una nota de la casa, no como un formulario: filete arriba (§6 `rule-section`), sin Card (§11, no suma una
segunda tarjeta al lado de `PipelineMath`), sin color de estado (no hay estado todavía) y sin índigo (§11: el índigo
de la vista es la principal del paso). Patrones citados: **P12** (1 primaria + 1 outline por vista; el bloque suma
sólo un `outline sm` y un enlace), **P8** (barra pegajosa sobre la barra inferior, campo a 16 px, táctil ≥ 44),
**P4** (errores), **P11** solo para negar: el monto va en US$ fijos, nunca `useCurrency()`. Sin tokens nuevos.

## Jerarquía y layout
- Orden (D3): `PipelineMath` → **bloque** → barra de salida → diagnóstico → «Nokko hará solo / Te toca a ti».
  Mismo ancho que la cuenta (`max-w-[720px]`), dentro del `space-y-6` del paso.
- Bloque: `border-t border-hairline pt-4`. Encabezado `section-title` un nivel debajo del título del paso (nunca
  `font-display`, X1). Cuerpo `text-sm text-ink-mid measure-body`. Fila del campo, ayuda `text-meta text-ink-mid`.
- Fila del campo: etiqueta visible «Monto por mes» (`eyebrow`, asociada al input) · «US$» `text-sm text-ink-mid`
  prefijo · `Input` `inputMode="decimal"`, sin placeholder (D1) · `Button variant="outline" size="sm"` «Guardar
  tope» · `Button variant="link"` «Seguir sin tope».
- **1440 px:** todo en una línea; input `w-40`, `gap-2` entre input y botón, `gap-4` antes del enlace. La barra de
  salida queda debajo, alineada a la derecha como hoy: el bloque la empuja ~140 px, sin sacarla del primer pliegue.
- **375 px:** etiqueta arriba; US$ + input `flex-1` + «Guardar tope» (h-11) en una fila; «Seguir sin tope» debajo,
  a la izquierda, con `min-h-11`. La barra de salida sigue `sticky` sobre la barra inferior (P8): mientras está
  pegada tapa lo que tiene encima, que es este bloque. Por eso el input y el enlace llevan `max-md:scroll-mb-48`
  (192 px ≥ barra de salida 112 + barra inferior 60 + margen): al enfocar, el navegador sube el campo por encima de
  las dos barras y del teclado. Al leerlo, el bloque pasa por arriba de la barra con el scroll normal.

## Componentes
`ui/button.tsx` (outline sm = h-11 móvil / h-7 md; link), `ui/input.tsx`, `sonner` (toast), `@tanstack/react-router`
`Link`. Nada nuevo. El helper de guardado de S3 devuelve el error de validación: el bloque lo muestra en línea y
`AiMonth` lo sigue mostrando como toast (CA7 sin cambios).

## Estados
| ID | Paso | Estado | Qué ve el usuario | CA |
|---|---|---|---|---|
| E1 | — | oculto | Nada, ni skeleton: no Owner, invitado, demo, cargando o `ai.readFailed` (S2) | CA5, CA6 |
| E2 | — | vacío | Título, cuerpo, campo vacío sin cifra, «Guardar tope» deshabilitado, enlace activo, ayuda de 0 | CA1 |
| E3 | — | escribiendo 0 | La ayuda de 0 pasa a `font-medium text-foreground` (`aria-live="polite"`); se puede guardar | CA3 |
| E4 | — | inválido | Al guardar: línea `text-sm text-destructive` `role="alert"` bajo la fila, `aria-invalid` + `aria-describedby`; el valor queda | CA3 |
| E5 | — | guardando | Botón deshabilitado «Guardando…», input `readOnly`, `aria-busy` en el bloque | CA2 |
| E6 | — | falla al guardar | Toast con `errorText()` (P4), valor intacto, botón activo otra vez | CA6 |
| E7 | — | guardado o ya tenía tope | El bloque se reduce a una línea con filete; foco a la línea (`tabIndex={-1}`); toast | CA2 |
| E8 | — | saltado | Aviso en `rounded-lg bg-muted p-3 text-sm` (hundido, no ámbar: informa, no alarma), `role="status"`, foco al aviso | CA4 |

## Textos clave
- Título: «Tope mensual de IA».
- Cuerpo (pulido por S7): «Nokko usa IA por su cuenta: el piloto, las lecturas programadas y la revisión de los
  lunes. Al llegar al tope, esa IA se pausa hasta el mes siguiente; lo que pidas tú, también en el chat, sigue
  funcionando. Tú eliges el monto.»
- Etiqueta: «Monto por mes» · prefijo «US$» · aria-label del input «Tope mensual de IA en US$».
- Botones: «Guardar tope» (en curso «Guardando…») · «Seguir sin tope».
- Ayuda: «Con 0 se pausa toda la IA automática.» · Inválido: «Escribe un importe en US$, por ejemplo 20.»
- Guardado: «Tope mensual de IA: **US$ 20** · Cambiarlo en Conexiones» (cifra `tabular-nums font-medium`; enlace a
  `/integrations#tope-ia`, ancla en `AiMonth` por S5). Con 0: «Tope mensual de IA: **US$ 0** · la IA automática
  queda en pausa · Cambiarlo en Conexiones».
- Saltado: «Sin tope, la IA automática no tiene freno. Puedes ponerlo cuando quieras en Conexiones.»
- Toast: el de Gasto, «Tope mensual de IA: US$ N.».

## Accesibilidad
Etiqueta visible asociada; el prefijo «US$» `aria-hidden`. Foco gestionado en E7 y E8 para que el lector anuncie el
cambio. Enlace y botones ≥ 44 px en móvil. `text-ink-mid` y `ink-faint` cumplen AA sobre papel (§4).
