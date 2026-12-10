# ADR-001 — Lo que una sugerencia ejecuta sólo lo escribe el servidor

Estado: aceptado · Fecha: 2026-12-10 · Aprobó: Marcelo (D4) · Origen: O-001 (`docs/audits/hallazgos.md`)
Spec: `specs/o-001-sugerencias-con-accion/spec.md` · Plan: `specs/o-001-sugerencias-con-accion/plan-tecnico.md`

## Contexto

- Al aprobar una sugerencia, `decideSuggestionCore` ejecuta `action.tool` con los roles de quien aprueba, no de quien la creó.
- La RLS de `suggestions` sólo pide membresía: cualquier miembro podía plantar o editar `action`, `title`, `priority`
  o `user_id` desde el navegador y lograr que el Owner ejecutara una acción con sus permisos.
- Las server functions que usan el cliente del usuario mandan el mismo JWT que el navegador: la base no las distingue.
  Toda regla que dependa de «quién escribe» tiene que apoyarse en el rol de Postgres, no en la ruta del código.

## Decisión

1. `action` y `strategy` de `suggestions` sólo los escribe `service_role`. `authenticated` tiene grants por columna:
   SELECT; INSERT sin `action`, `strategy` ni `status`; UPDATE sólo de `status`, `snoozed_until`, `user_id`, `updated_at`.
2. En `agent_pending_actions`, `authenticated` lee e inserta las suyas (RLS) y sólo actualiza `status`, `result`, `decided_at`.
3. `anon` no tiene privilegios en ninguna de las dos tablas.
4. Todo escritor de servidor que necesite escribir esas columnas usa `trustedSuggestionsDb()`
   (`src/lib/suggestions-writer.server.ts`) DESPUÉS de comprobar membresía y rol con la sesión del usuario.
5. Se implementa con la migración 0118 (grants por columna, precedente 0082). 0073 y 0087 no cambian.
6. (D5) La política «org insert» de `suggestions` limita lo que un miembro puede insertar: para sí o sin asignar,
   `priority >= 2` y detector `setup_question` o `account_cooling`. Otro detector con la sesión de la persona pasa por el
   writer; el `link` guardado sólo se abre si es una ruta interna.

## Alternativas descartadas

- Trigger estilo 0073: más código y, con el JWT del usuario, tampoco distingue servidor de navegador.
- Revalidar al aprobar re-corriendo el detector: varios tipos (lead_enriched, field_proposal, plays_diagnosis) no tienen detector.
- Columna `action_trusted`: igual obliga a mover los escritores a `service_role`; suma estado sin sumar garantía.
- RPC SECURITY DEFINER para el sync: duplica `syncSuggestions` en SQL.
- Ejecutar con los roles del creador: no se registra el creador y los argumentos seguirían falsificables.

## Consecuencias

- Un escritor nuevo de `suggestions` con el JWT del usuario que toque columnas fuera del grant falla con `permission denied`
  (42501). Es intencional: se resuelve pasando por el writer, nunca ampliando el grant.
- Ampliar los grants de `authenticated` en estas tablas requiere un ADR nuevo que reemplace a éste.
- Orden de salida obligatorio: código primero, migración después. El código funciona con y sin 0118.
- Vuelta atrás: migración nueva que re-otorga la foto de permisos previa; no hace falta revertir código.
- Lo ya plantado antes de 0118 no lo corrigen los grants: lo cubre el precheck de sólo lectura de la spec (S4).
- «Actualizar sugerencias» lo puede disparar cualquier miembro: corre el mismo sync que el job horario, con `service_role`,
  y no tiene cooldown (aceptado por ahora).
