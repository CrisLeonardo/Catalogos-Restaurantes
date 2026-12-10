# Revisión de rendimiento de Leogin · 10 de diciembre de 2026

## Alcance y método

Consulta de las configuraciones y métricas visibles en Render y Supabase, lectura
del código desplegado en `8c610950`, y navegación de solo lectura por el panel
del restaurante de demostración. No se hicieron pedidos ni se modificaron datos
de producción. Las cifras siguientes son una instantánea, no una prueba de carga.

## Infraestructura

- **Render:** servicio Starter en Virginia, 0.5 CPU y 512 MB de RAM. La CPU en
  la gráfica de 12 horas fue generalmente baja, con picos breves. Antes del
  despliegue más reciente, la memoria llegó aproximadamente al 80–85 %; después
  bajó. No se ha demostrado una fuga ni saturación sostenida.
- **Supabase:** organización Free, proyecto Nano en Virginia. Al consultarlo:
  CPU 6 %, RAM 62 %, 22 de 60 conexiones; son cifras instantáneas. La base ocupa
  unos 55 MB de los 500 MB incluidos en el indicador del plan.
- **Memoria comprometida:** el panel de Supabase marca 1.45 GB como «severe»
  frente a un límite aproximado de 1.52 GB. Es memoria prometida por el sistema,
  no RAM física consumida. Hay que seguir la gráfica y correlacionarla con
  errores, swap y horas de uso; el dato aislado no prueba la causa de la lentitud.
  Algunas gráficas del informe de base de datos mostraron «Unable to load data».
- La antigua nota de Oregón ya no refleja la configuración observada: los dos
  servicios están en Virginia.

## Tiempos observados

En el navegador de esta computadora y con la sesión ya iniciada, una navegación
de Pedidos a Menú tardó 469 ms hasta mostrar la búsqueda de platillos; de Menú a
Pedidos tardó 652 ms hasta mostrar el encabezado de pedidos en vivo. Son una
muestra de cada recorrido, con cachés posiblemente calientes, y no garantizan
esos tiempos en otros dispositivos o redes.

Con `curl`, portada pública 1.32 s y carta de demostración 1.51 y 1.61 s hasta
descargar el documento. No mide el pintado completo ni el LCP. Falta medir en
teléfono físico, red móvil, carga fría y con usuarios concurrentes; no se midió
el tiempo de enviar un pedido o imprimir una comanda real.

## Hallazgos y prioridades

1. **Impresión: escritura duplicada corregida en esta rama.** Cada consulta
   actualizaba `hub_url` dentro del heartbeat y, si recibía una URL válida, la
   volvía a guardar en otra petición a la base. El agente la envía en el ciclo
   normal, por defecto cada tres segundos. Ahora la segunda escritura solo es
   un respaldo si falla la primera. No se modifica el intervalo de consulta ni
   el reclamo de trabajos. Las pruebas comprueban ambos caminos y la entrega
   de trabajos; falta comprobar una comanda con un agente e impresora reales.
2. **Tiempo real y seguridad por restaurante.** `useSalonLive` escucha cuatro
   tablas sin filtro explícito de restaurante y agrupa eventos antes de
   refrescar. Revisar si un usuario con acceso a varios restaurantes recibe
   eventos que provocan refrescos ajenos y, si se confirma, medir una solución
   filtrada con pruebas de RLS y cambios entre restaurantes. No se cambió: perder
   eventos en Caja o Mesas sería peor que una actualización de más.
3. **Políticas de acceso.** El asesor de Supabase señala políticas de las tablas
   de pedidos y perfiles que podrían optimizarse. Priorizar con planes de
   ejecución y pruebas de permisos, sin debilitar el aislamiento entre locales.
4. **Actividad acumulada.** El informe de consultas muestra 3.316.010 llamadas
   acumuladas de `realtime.list_changes` (82 % del tiempo total contabilizado)
   y muchas del agente de impresión. El panel no indicó el inicio del período:
   no se puede concluir cuántas ocurren por día ni atribuirles la lentitud.
5. **Capacidad.** No hay evidencia suficiente para recomendar un plan superior
   de Render. En Supabase, vigilar especialmente memoria comprometida y errores;
   comparar antes y después de las optimizaciones bajo la misma carga antes de
   decidir si el proyecto necesita más recursos.

## Validación pendiente

- Medir navegación y acciones habituales en un teléfono físico, con conexión
  representativa y cargas fría y caliente; registrar mediana y casos lentos.
- Probar impresión, funcionamiento sin conexión, PC revocada y reconexión con
  un entorno y dispositivos de prueba; no generar pedidos en producción.
- Seguir las métricas de memoria y errores de Supabase durante distintos turnos.
- Volver a medir después de desplegar el cambio y comprobar que no se retrase
  ninguna comanda. El PR no despliega ni fusiona este cambio por sí solo.
