# Documentación

Índice de todo lo que no es código. Regla de oro: **un tipo de documento, una carpeta.** Si dudas dónde va algo, mira la columna «Qué va aquí».

| Carpeta | Qué va aquí | Se actualiza |
|---|---|---|
| [`guias/`](guias/) | Cómo hacer cosas: entorno local, despliegue, Cloudflare, flujo de git. | Cuando cambia el procedimiento |
| [`planes/`](planes/) | Un `PLAN_*` por funcionalidad grande, con sus fases y casillas. También listas de pendientes. | Durante la ejecución; al terminar se mueve a `archivo/` |
| [`registros/`](registros/) | Documentos vivos de seguimiento: `IMPLEMENTACIONES`, `ERRORES`, `CHECKLIST_CORRECCIONES`, `MEJORAS_*`. | Siempre |
| [`auditorias/`](auditorias/) | Auditorías vigentes (seguridad, velocidad, pulido). | Mientras tengan hallazgos abiertos |
| [`negocio/`](negocio/) | Precios, ofertas, guion de demo, guion del video promocional (`promo-video/`), análisis de competencia, cotizador, seguimiento de prospectos, estrategia de atracción. | Según el negocio |
| [`diseno/`](diseno/) | Lienzos y maquetas de diseño (`.dc.html`) con sus scripts generadores; prototipos animados (`intro-animada/`) y la hoja de marca de Leo y el color (`marca/`). | Al rediseñar |
| [`archivo/`](archivo/README.md) | Lo histórico: ya cumplió su propósito. Solo referencia. | Nunca |

Documentos técnicos que viven pegados al código: [`../plataforma/docs/`](../plataforma/docs/) (offline, FEL, Google Auth, pagos, Leogin Desktop, Leogin Control, estrategia instalable).

La [validación de lanzamiento del 18 de noviembre](auditorias/AUDITORIA_VALIDACION_LANZAMIENTO_2026-11-18.md) reúne la evidencia de producción, el ensayo de primera mensualidad y los pendientes de venta.

La [auditoría de lanzamiento del 23 de noviembre](auditorias/AUDITORIA_LANZAMIENTO_LEOGIN_2026-11-23.md) contrasta la oferta pública con el código desplegado, reúne el checklist de salida por flujo y prepara el piloto para los primeros tres clientes de pago.

La [reestructura de planes del 25 de noviembre](planes/PLAN_REESTRUCTURA_PLANES_2026-11-25.md) fija las tarifas Q0, Q75, Q149 y Q299, la prueba gratis de 14 días y lo que trae cada plan; registra lo implementado y lo pendiente.

La [propuesta de cuatro planes del 20 de diciembre](planes/PLAN_CUATRO_PLANES_LEOGIN_2026-12-20.md) incorpora Emprendedor a Q99, revisa los módulos nuevos y documenta qué falta para ofrecer los cupos y funciones de cada plan.

La [prueba de fuego del 29 de diciembre](auditorias/AUDITORIA_PRUEBA_DE_FUEGO_2026-12-29.md) recorre todo Leogin antes del lanzamiento: veredicto, lo corregido, el orden de las migraciones 233 a 239 y lo que falta comprobar con aparatos reales.

La [auditoría de recta final del 24 de noviembre](auditorias/AUDITORIA_RECTA_FINAL_LEOGIN_2026-11-24.md) reúne las pruebas recientes, los bloqueos de salida y las condiciones del primer piloto.

La [auditoría de experiencia de la web pública del 24 de noviembre](auditorias/AUDITORIA_EXPERIENCIA_WEB_PUBLICA_2026-11-24.md) evalúa cómo un dueño entiende la oferta, compara, prueba y se registra desde distintos dispositivos.

La [auditoría funcional para el piloto del 25 de noviembre](auditorias/AUDITORIA_FUNCIONAL_PILOTO_2026-11-25.md) clasifica y corrige los hallazgos de caja, demo, alta y planes, y trae el mapa de dependencias del plan Básico.

Para mejorar la carta del comensal como vendedora del restaurante, consulta la [auditoría «La carta que vende»](auditorias/AUDITORIA_CARTA_QUE_VENDE_2026-11-18.md) y su [maqueta](diseno/MAQUETA_CARTA_QUE_VENDE_2026-11-18.html).

La [revisión de carga y consultas del 10 de diciembre](auditorias/AUDITORIA_CARGA_Y_CONSULTAS_2026-12-10.md) registra tiempos de producción de la carta y del panel, las consultas eliminadas y lo que falta medir después del despliegue.

La [revisión de programación y carga del 11 de diciembre](auditorias/AUDITORIA_PROGRAMACION_Y_CARGA_2026-12-11.md) vuelve a medir lo publicado y localiza el coste de generar los horarios de una semana al abrir la carta.

La [maqueta «El restaurante vivo» del 22 de diciembre](diseno/MAQUETA_PEDIDOS_RESTAURANTE_VIVO_2026-12-22.html) (**aprobada y construida**) define Ahora, Mesas, Cocina, Tomar pedido y Cobrar con el aspecto actual del panel y un plano que se dibuja solo; la versión retro se descartó por saturada y esta espera el visto bueno del dueño.

La [auditoría de Pedidos del 12 de diciembre](auditorias/AUDITORIA_PEDIDOS_PROFESIONAL_2026-12-12.md) mide Ahora, Mesas, Cocina y Tomar pedido (rendimiento, navegación, toques, accesibilidad) y ordena el arreglo por bloques; su [maqueta](diseno/MAQUETA_PEDIDOS_PROFESIONAL_2026-12-12.html) trae la propuesta visual.

## Convenciones de nombre

- `PLAN_<TEMA>_<AAAA-MM-DD>.md` — planes. La fecha es la de creación.
- `AUDITORIA_<TEMA>_<AAAA-MM-DD>.md` — auditorías.
- `GUIA_<TEMA>.md` — guías; sin fecha porque se mantienen al día.
- Los nombres no llevan espacios ni acentos.

## Cuando un plan termina

1. Marca todas sus fases como hechas y anota el commit de cierre.
2. Muévelo con `git mv docs/planes/PLAN_X.md docs/archivo/planes-cerrados/` (así se conserva el historial).
3. Si quedó algo pendiente, pásalo a [`registros/CHECKLIST_CORRECCIONES.md`](registros/CHECKLIST_CORRECCIONES.md) antes de archivar.
