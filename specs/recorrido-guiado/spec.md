# Recorrido guiado de la plataforma

Estado: borrador (2026-12-11). Carril MEDIANO con migración chica (preferencia por cuenta). Pedido de Marcelo el 2026-12-11.

## 1. Problema

En poco tiempo entraron onboarding v2, la cola única («Sugerencias») y cambios en Inicio, Estrategia y el agente. Un
founder o equipo de 2 a 5 personas sin formación comercial (ver `docs/discovery/competencia/03-segmento.md`) no sabe
qué puede hacer en cada pantalla ni para qué sirve cada acción.

## 2. Objetivo

Un recorrido de pasos guiados: un cartel (coachmark) anclado sobre cada acción clave, con «Siguiente», «Atrás»,
«Saltar» y «No mostrar más». El usuario lo puede revisar a su ritmo y volver a abrirlo cuando quiera.

## 3. Lo que ya existe (paso 0)

- `src/components/demo-tour.tsx`: tour de 4 pasos en modal, sólo para el modo demo local (inerte en producción),
  recordado en `localStorage`. No sirve como base de producto: no ancla sobre acciones ni recuerda por cuenta.

## 4. Decisiones

- **D1 (Marcelo, 2026-12-11).** «No mostrar más» se recuerda **por cuenta** (sigue al usuario en cualquier
  dispositivo). Requiere una migración chica (un campo o tabla de preferencias por usuario); Marcelo la autoriza en
  esta decisión. Va por Lovable con control antes y foto después.
- **D2 (Marcelo, 2026-12-11).** Se construye **ya, en paralelo** a la UAT de cola y onboarding. Si la UAT cambia
  pantallas, se retocan los carteles.
- **D3 (técnica).** Sin dependencia nueva: carteles con los componentes que ya usa el repo (Radix/shadcn Popover),
  anclados por un atributo estable (`data-tour="…"`) en cada acción. Si el plan técnico encuentra que hace falta una
  librería, se pregunta antes.
- **D4.** Aparece solo la primera vez que el usuario entra después de terminar la Puesta en marcha; nunca encima de
  la Puesta en marcha. Se puede volver a abrir desde el menú de ayuda o de la cuenta.
- **D5.** Los pasos dependen del rol (D19 de la cola): a un AE o SDR no se le muestra cómo aceptar cambios de
  estrategia.
- **D6.** Recordar también hasta qué paso llegó, para retomar si cerró a la mitad («Saltar» ≠ «No mostrar más»).

## 5. Criterios de aceptación (borrador, los completa Elisa)

- CA1. Primera entrada tras la Puesta en marcha: arranca el recorrido en Inicio.
- CA2. Cada paso apunta a una acción visible; si la acción no está en pantalla (rol, datos vacíos), el paso se salta.
- CA3. «No mostrar más» lo apaga en todos los dispositivos de esa cuenta.
- CA4. «Saltar» lo cierra por ahora y se puede retomar; el menú de ayuda lo reabre desde el principio.
- CA5. Funciona a 375 y 1440 px, con teclado (Esc cierra, flechas navegan) y lector de pantalla.
- CA6. Textos en español neutro con «tú», breves (título + una o dos líneas).

## 6. Datos y seguridad

Una preferencia por usuario (visto, apagado, último paso). RLS: cada usuario lee y escribe sólo la suya. Sin datos
de clientes.

## 7. Siguiente

Sergio (plan técnico) → patrones (DESIGN.md §8; Mobbin si no lo cubre) → Maga (qué pasos y en qué orden) → Varo
(visual del cartel) → Elisa (escenarios) → build en worker → revisión + Oli (migración) → merge → Lovable → publicar.
