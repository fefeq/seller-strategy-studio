# Sugerencias con contexto: señal, decididas y decisión en grupo (F-023)

Revisado: 2026-12-14 · Carril: MEDIANO · Origen: feedback de Fede FD-22, FD-23, FD-24 · Hallazgo: F-023
Código: `src/components/queue/queue-why.tsx:86-106`, `src/components/queue/use-queue-decisions.ts`, `src/components/queue/queue-view.tsx`, ADR-001 y ADR-002 (cola única).

## Problema
1. Las sugerencias operativas no muestran la señal o dato que las originó (FD-22).
2. No hay vista de lo ya decidido con su motivo, así que se reevalúa lo mismo (FD-24).
3. No se pueden agrupar sugerencias de una misma iniciativa ni aceptar o descartar en grupo (FD-23).

## Decisiones
- **D1** (Marcelo, 2026-12-14): «terminá de implementar todo» para el UAT; cada PR espera su sí para mergear.
- **D2** (orquestador): sin migración si las decisiones ya se guardan (Sergio lo confirma); las acciones siguen sólo desde el servidor (ADR-001); la decisión en grupo reutiliza la cola única (ADR-002) y respeta deshacer antes que confirmar (P5).
- **D3**: cifras y señales sólo de datos existentes; nunca inventadas (P1).
- **D4** (Marcelo, 2026-12-14): «Decididas» sin migración: las de estrategia muestran quién, cuándo y motivo
  (`strategy_decisions`); las operativas sólo estado y fecha. Guardar quién y motivo de las operativas queda fuera
  (migración + carril GRANDE, se pregunta aparte).
- **D5** (Marcelo, 2026-12-14): agrupar por tipo de señal (el `detector`), calculado en código (ADR-002.1).

## Criterios de aceptación
- **CA1** Cada sugerencia operativa muestra «Señal»: etiqueta del `detector` + el dato de `body` + enlace al registro;
  si no hay dato, «sin dato». Prohibido derivar cifras. Sin columna nueva. Test por cada detector operativo.
- **CA2** Vista «Decididas»: estratégicas con quién, cuándo y motivo; operativas con estado y fecha (sin quién ni
  motivo, D4). Lee con la sesión (RLS) y respeta `canViewStrategy` y precios (CA-19). Si el sync toca `updated_at` de
  una ya decidida, la fecha se muestra como «sin dato». Test.
- **CA3** Decidir en grupo por tipo de señal: llama a `decideSuggestionCore` por ítem desde el servidor; un rechazo no
  frena al resto y se informa cuántas fallaron; una ventana de deshacer de 5 s para todo el grupo (`useQueueDecisions`).
  Quedan fuera del grupo: propuestas con cambio, estratégicas con formulario y sugerencias que gastan saldo. Test por
  rol: un AE no decide las asignadas a otro.
- **CA4** lint, tsc, test, build en verde; sin migración ni dependencias.

## Datos y seguridad
Sin tablas, columnas, migraciones ni grants nuevos. Todo se lee con el cliente del navegador bajo la RLS de siempre;
las decisiones salen del servidor (ADR-001) por el camino existente.

## Fuera de alcance
Guardar quién y motivo de las operativas · iniciativas definidas a mano · decidir en grupo propuestas con cambio.

## Riesgos y vuelta atrás
Una decisión en grupo equivocada: se deshace 5 s y después por el flujo normal. Vuelta atrás = revertir el PR.

## Validación
- Sergio: NO LISTA → condiciones S1–S6 incorporadas arriba (2026-12-14): CA2 limitado sin migración (D4), señal
  = detector + body + enlace, grupo por detector con un rechazo no frena al resto, vista Decididas bajo RLS y rutas
  corregidas a `src/components/queue/`.
- Maga: flujo propuesto · 2 pasos (antes 6) · 2026-12-14
- Varo: diseno.md · 9 estados · 2026-12-14

## Decisiones de Marcelo — 2026-12-14
- D6: confirmados el camino A (bloque de grupo dentro del detalle), las píldoras «Por decidir | Decididas», el patrón P23 y las 25 etiquetas de señal. Señal desconocida: no forma grupo (se decide de a una, etiqueta «Sugerencia»). AE: «quedan fuera» cuenta sólo lo que ve en su cola.

## Notas de construcción — 2026-12-14
- Grupo: además de lo excluido en CA3, quedan fuera las preguntas (`setup_question`, se responden, no se aprueban) y
  los cambios de estrategia que el rol no puede aceptar.
- `weekly_report`, `account_assigned` y `field_proposal` no están entre las 25 etiquetas de D6: se leen «Sugerencia»
  y no forman grupo.
- E5: la cola «Para mí» sólo trae lo propio o sin asignar, también para líderes; «el líder decide las 7» no se da ahí.
  Lo ajeno no cuenta en «quedan fuera» (D6) y el servidor rechaza al AE que lo fuerce (test).
- CA2: sin columna nueva sólo se detecta que la fecha fue tocada en «Más tarde» (no coincide con los 3 días). El sync
  de hoy no toca filas ya decididas, pero las que cierra él solo como hechas figuran «Aprobada» con su fecha.

### Tras la revisión del PR #264
- El grupo sólo corre escrituras simples (`create_task`, `update_deal`, `update_lead`, `update_account`,
  `create_account`, `set_play_enabled`). Lo que genera con IA, gasta o es nuevo se decide de a una: `meeting_no_prep`
  ya no forma grupo.
- Las operativas decididas dicen «Hecha», no «Aprobada»: el motor también las cierra.
- La vista ya no se recuerda en el dispositivo (contra P19): sólo la URL abre «Decididas», así el menú e Inicio
  llevan siempre a lo pendiente. Falta que Marcelo o Maga lo confirmen.
- V4, V6 y V8 de Varo quedan sin hacer.
