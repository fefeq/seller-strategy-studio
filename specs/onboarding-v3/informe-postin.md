# Informe: onboarding real de «Postin v4» (CA10)

**Fecha:** 2026-12-05, 02:35–02:39 (hora local) · **Dónde:** nokko.ai (producción de Fede), usuario Fede.
**Cómo:** creada la empresa «Postin v4» (web `postinapp.com`, EUR, segmentos de ticket bajo) y recorrido el onboarding
«A fondo» con la web y el texto de `postin-entrada.md`. Lo manejó Claude desde una ventana de navegador aislada.
**Gasto:** una lectura A fondo (la pantalla estimaba 0,35 en fuentes de pago más el debate de los C-Levels). No se buscaron
empresas por ICP ni se conectó ningún servicio.

## Tiempos reales (para D4)

| Paso | Duración | Estimado en la spec |
|---|---|---|
| Espera de turno + «Leyendo tu web» | ~5 s | 20–60 s |
| Texto pegado | 0 s (no es un paso propio) | — |
| Mercado y competidores | ~6 s | 60–180 s |
| Proponiendo tu estrategia | ~35 s | 45–120 s |
| Debate de los C-Levels | ~21 s | 30–90 s |
| **Lectura completa** | **~78 s** | — |

La pantalla de profundidad promete «30 min o más» para A fondo. La lectura tarda poco más de un minuto: el tiempo real del
onboarding es el de la persona revisando, no el de la máquina. **Acción:** bajar los estimados de `reading-progress.ts` y
cambiar el texto de profundidad para que hable del tiempo de revisión.

## Qué hizo bien

- **Posicionamiento** completo y fiel a la web: categoría, diferenciadores (español, API oficial, aprobación humana),
  alternativas (Taplio, Supergrow, Metricool, IA genérica), elevator pitch y tagline.
- **Mensajes**: 3 pilares con dolor, respuesta y prueba, alineados con las objeciones reales de la web.
- **ICP**: 3 perfiles con sector, tamaño, encaje y **anti-ICP** bien pensado (por ejemplo, excluye a quien busca automatizar DMs).
- **Segmentos**: ACV calculado correctamente desde los precios públicos (Go anual 90 €, Pro 468 €, agencias 2.380–14.280 €)
  y explicando la cuenta.
- **Debate de los C-Levels**: aporta críticas útiles. Por ejemplo, detecta el hueco de precio entre 468 € y 2.380 €, pide
  auditar el coste de IA por perfil y sugiere segmentar el mensaje para agencias.
- **Sugerencias**: deja 6 preguntas abiertas sobre lo que no se puede saber desde afuera (canales, mezcla de ingresos…), sin inventarlo.

## Qué falló o confunde (hallazgos)

| ID | Hallazgo | Severidad |
|---|---|---|
| P1 | La búsqueda de **mercado y competidores trajo fuentes irrelevantes**: alternativas a MailerFind, Appinio, Pinterest y SendX. La propuesta igual salió bien porque usó la web, pero el paso «A fondo» no aporta y gasta. | alta |
| P2 | La lectura **no propone líneas de negocio** aunque la web muestra dos claras (individual y agencia/empresa). Hay que crearlas a mano, sin ayuda, en el paso 4. | alta |
| P3 | **Los segmentos no quedan en su línea**: «Agencias de marketing» queda en la línea principal (Planes individuales) por defecto, no en «Agencia y empresa». | media |
| P4 | Las **cuentas de ejemplo se vincularon a empresas reales** (cyberclick.es, romanrm.com, paradigma.com) sin que nadie lo pidiera. Aparecen en Cuentas como «Sano», Tier B y puntuación 0, como si fueran cuentas trabajadas. | alta |
| P5 | Inicio marca **«Lanza tu primera búsqueda (hecho)»** sin que se haya lanzado ninguna búsqueda: parece que cuenta las cuentas de ejemplo. | media |
| P6 | Un C-Level menciona una firma real («Cuatrecasas») que no estaba en ninguna fuente que cargamos: posible invención. | media |
| P7 | El formulario de línea de negocio trae el ticket precargado en 90 € y es fácil no cambiarlo. | baja |
| P8 | La profundidad «A fondo · 30 min o más» asusta y no es real (ver Tiempos). | media |
| P9 | Bug de empresas (H5): con nombre o web parecidos salta «Ya tienes «Postin». ¿Es la misma?», y «Entrar en ella» no crea nada. | alta |

## Cómo quedó Postin v4

- Estrategia al 65 %: posicionamiento, mensajes, ICP y segmentos aprobados. Faltan objetivos y lo que piden las Sugerencias.
- 2 líneas de negocio: Planes individuales (principal, arquetipo A, PLG) y Agencia y empresa (arquetipo B, híbrido).
- 5 cuentas de ejemplo (ver P4), 0 leads, 0 deals y métricas vacías: no hay datos reales de Postin para el embudo.

## Próximo paso

Para recorrer Leads, Pipeline y Métricas con información de verdad hacen falta los datos internos de Postin: exportación de
usuarios o clientes, mezcla de planes y conversión de Free a pago (sección 8 de la spec). Con eso se importa por CSV en
Leads → Entrada.
