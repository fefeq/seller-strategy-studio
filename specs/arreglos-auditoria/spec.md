# Arreglos chicos de la auditoría, sin decisiones de producto

Estado: **lista para construir**. Carril: CHICO por arreglo, agrupados en un solo PR. Fecha: 2026-12-10.
Modo desatendido autorizado por Marcelo (D8 de `specs/gasto-integraciones/spec.md`).

## Decisiones

- **D1:** sólo entran arreglos que no cambian qué ve el usuario más allá de corregir un error: textos, estados de
  error, confirmaciones y redirecciones rotas. Todo lo que es rediseño queda para las specs D6 y D7.
- **D2:** las confirmaciones usan `askConfirm`, los errores pasan por `errorText()`, y una lectura que falla nunca se
  muestra como «vacío»: se usa `ScreenState`.
- **D3:** P-042 muestra el costo del catálogo en EUR con `providerCost`, no con `useCurrency()`: el precio está en
  euros y CLAUDE.md prohíbe convertir.

## Arreglos y criterios de aceptación

| ID                  | Arreglo                                                                                                                                           | Cómo sé que quedó bien                                                        |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| F-004               | «Buscar empresas por ICP ahora» busca de verdad (o lleva a la búsqueda) sin sacar al usuario del onboarding, y siempre deja volver                | Desde el onboarding, el botón no lleva a Estrategia y se puede volver al paso |
| F-001               | «Guardar y seguir», en el paso 4 de Completar: marca los campos que faltan y lo dice junto al botón                                               | Con una cuota vacía, el campo queda marcado y hay un mensaje junto al botón   |
| P-022               | Los errores de proveedor nunca llegan crudos: `clayErrorText` reconoce la cuota y el toast de jobs muestra un texto corto en español              | No aparece texto en inglés ni URLs del proveedor en el toast ni en Avisos     |
| P-034               | «Quitar» un miembro pide confirmación; `cancelInvite` y `remove` informan si salió bien o si falló                                                | Test del flujo                                                                |
| P-008, P-009, P-012 | Reparto, ficha de cuenta y Cuentas distinguen cargando, error y vacío; la búsqueda sin resultados tiene su propio mensaje                         | Tests de render                                                               |
| P-015               | El CSV de Excel en español se lee: detecta `;` y tab, y cae a Windows-1252. El título dice «Subir CSV»                                            | Test con un CSV en `;` y en Latin-1                                           |
| P-018, P-021        | «Pedir descuento», el plan conjunto y «Crear lead» revisan el error y no permiten doble envío                                                     | Tests                                                                         |
| P-019               | Pasar un lead a Oportunidad pide confirmación (crea un deal y no se puede volver a mover)                                                         | Test                                                                          |
| P-013               | El diálogo «Nueva cuenta» tiene etiquetas, Enter envía, aplica `cleanDomain`, no duplica con doble clic y el aviso de duplicado va sobre el botón | Tests                                                                         |
| P-033               | Equipo dice claramente que Nokko no envía el mail de invitación y que hay que avisarle a la persona                                               | Texto visible junto a Invitar                                                 |
| X17 / D4            | El menú y la barra inferior dicen «Sugerencias», no «Bandeja»                                                                                     | `nav.ts` y su test                                                            |
| P-042               | El costo de Fuentes se muestra con la moneda y `useCurrency()`                                                                                    | Test o captura                                                                |

- **CA final:** lint, typecheck, test y build en verde, y la revisión independiente aprobada.
