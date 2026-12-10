# Migraciones en espera

Estas cuatro migraciones de Fede (2026-11-27) **nunca se aplicaron en la base**: el 2026-12-10 ninguna de sus tablas
existía en el catálogo en vivo, y el código que llama a sus funciones (`src/lib/assistant-activity.server.ts`,
`src/lib/expense-currency.ts`) no está conectado a ninguna pantalla.

Están fuera de `drizzle/migrations/` a propósito: todo lo que figura en el journal se aplica en producción, y estas
crean tablas, funciones y un trigger sobre `organizations`, y marcan gastos viejos en euros para revisión.

| Archivo | Qué hace |
|---|---|
| `0109_assistant_activity_log_lockdown.sql` | Registro de actividad del asistente que sólo escribe el servidor |
| `0109_assistant_expense_currency.sql` | Moneda por empresa para los gastos del asistente e historial de cambios |
| `0109_strategy_approval_renumbered.sql` | Aprobación de la estrategia (`approve_strategy`) |
| `0109_strategy_core_start.sql` | Arranque simple de la estrategia: cinco secciones y aprobación |

Para activar una: decidirlo con Fede, moverla a `drizzle/migrations/` con el siguiente número libre y agregarla al
final de `meta/_journal.json` (ver `src/lib/migrations-journal.test.ts`).
