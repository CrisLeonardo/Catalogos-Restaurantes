# Cuatro planes de Leogin

Revisión del 20 de diciembre de 2026. El dueño aprobó la [maqueta reajustada](../diseno/MAQUETA_PLANES_LEOGIN_2026-12-20.html). La implementación y la [migración 220](../../plataforma/supabase/migrations/220_cuatro_planes_leogin.sql) se preparan en el [PR #299](https://github.com/CrisLeonardo/Catalogos-Restaurantes/pull/299).

## Oferta para la maqueta

| Característica | Gratis | Emprendedor | Estándar | Premium |
| --- | --- | --- | --- | --- |
| Mensualidad | Q0 | Q99 | Q149 | Q299 |
| Para quién | Quiere publicar su carta | Opera solo, café o cocina de entrega | Restaurante pequeño con salón | Restaurante consolidado |
| Platillos activos | 150 | Ilimitados | Ilimitados | Ilimitados |
| Usuarios, incluido el dueño | 1 | 1 | 3 | Ilimitados |
| Mesas | — | 5 | 10 | Ilimitadas |
| Menú QR con fotos y materiales para difundirlo | Sí | Sí | Sí | Sí |
| Pedidos digitales, ventas, gastos, corte de caja e inventario básico | — | Sí | Sí | Sí |
| Pantalla de cocina, comandas y usuarios de mesero | — | — | Sí | Sí |
| Recetas, ingredientes, costos y lista de compras | — | — | — | Sí |
| Fidelización, reservaciones y analítica avanzada | — | — | — | Sí |

Comisión por venta del 0 % en los cuatro planes y 14 días de prueba sin tarjeta en los tres de pago. La propuesta da el distintivo «Más popular» a Premium siguiendo la regla explícita de jerarquía visual. Los Q179, 4 usuarios y 15 mesas son una variante futura, sujeta a lo que se observe al vender.

El dueño entra para ver qué puede operar por cada mensualidad. Puede elegir un plan en un toque. El ajuste parte del encabezado, selector, tarjetas y tabla abierta de la web actual. En ambos lados de la maqueta, la primera tarjeta empieza a 632 px en móvil y a 531 px en escritorio. La comparativa conserva sus cuatro grupos y suma la columna Emprendedor y la fila de mesas. La web pública mantiene su paleta clara con el sistema en cualquiera de los dos temas.

## Inventario comercial

Se contrastaron la [comparativa publicada](https://distleogin.com/planes), la [navegación del panel](../../plataforma/src/lib/admin-nav.ts), el [catálogo de módulos](../../plataforma/src/lib/modules.ts) y los cambios recientes del [historial](../../CHANGELOG.md). Los permisos de un local también dependen de la configuración y del puesto de la persona. La revisión pública verifica la oferta anunciada. La revisión del código verifica la implementación disponible en el repositorio.

| Función | Qué encontramos | Asignación propuesta |
| --- | --- | --- |
| Atrae clientes | La web ya lo enumera en todos. El panel genera piezas con los datos, pedidos y puntos que el local tiene habilitados. Muestra los pedidos atribuidos si hay pedidos y se pudo leer el origen. [Pantalla del panel](../../plataforma/src/app/admin/(protected)/qr/page.tsx) | **Gratis y todos los planes de pago** para compartir la carta. Piezas para pedir y medición de pedidos desde Emprendedor. Piezas de puntos y premios con Lealtad activa en Premium. |
| Lista de compras | La web anunciaba Recetas e ingredientes. La lista nueva se abre con ese mismo módulo y la tarea «Proveedores y compras». Registra existencias y costo promedio al guardar lo comprado. [Pantalla de Compras](../../plataforma/src/app/admin/(protected)/compras/page.tsx) · [Migración 217](../../plataforma/supabase/migrations/217_lista_de_compras.sql) | **Premium**, junto al inventario de ingredientes y al cálculo de margen. Inventario básico de Emprendedor se refiere a existencias de platillos. |
| Proveedores y órdenes de compra | El directorio y la gestión de órdenes tienen un módulo separado. La lista de Compras ya permite asociar y crear proveedores. [Módulos](../../plataforma/src/lib/modules.ts) · [Panel de Compras](../../plataforma/src/components/admin/compras-panel.tsx) | Mostrar la lista y el registro de compras en **Premium**. La gestión formal de órdenes sigue en el plan interno Pro. |
| Pedidos programados | Implementados desde la migración 209, con un ajuste para activarlos. La comparativa los agrupa implícitamente con pedidos en línea. [Ajustes y gestión](../../plataforma/src/lib/actions/programados.ts) | **Desde Emprendedor**, dentro de Pedidos digitales. Útil para cocinas de entrega y ventas por encargo. |
| Kiosco de autoservicio | Existe un modo para el menú y el checkout en un dispositivo. La comparativa no lo nombra y la recepción sigue dependiendo de Pedidos. [Entrada al kiosco](../../plataforma/src/app/kiosko/page.tsx) | **Desde Emprendedor**, como modalidad de pedidos para mostrador. |
| Encargos y galería | La web sí enumera solicitudes, cotizaciones y cupo en los planes de pago. El escaparate puede existir sin recibir encargos. [Acciones de Encargos](../../plataforma/src/lib/actions/encargos.ts) | **Galería en Gratis** como parte de la carta. Solicitudes, cotizaciones y cupos **desde Emprendedor**. |
| Cupones, espera, reseñas y recuperación | Ya figuran en la web. Los cupones simples están en la entrada de pago del contrato interno actual. La web agrupa reseñas de Google con Encuestas y «Te extrañamos» con Puntos. [Planes](../../plataforma/src/lib/plans.ts) | **Cupones simples desde Emprendedor**. Llamada al mesero desde **Estándar** con QR por mesa. **Premium** para cupones avanzados, lista de espera, encuestas y reseñas, puntos y recuperación. |
| Escritorio y operación sin internet | Ya aparecen en la comparativa desde el primer plan de pago. Escritorio incluye funciones ligadas a cocina e impresión. [Comparativa](../../plataforma/src/app/planes/page.tsx) | Describir los modos por función. Puestos de cocina, comandas automáticas y operación local con ese equipo **desde Estándar**. Una impresora por estación en **Premium**. |
| Importación, diseños, Vitrina y varias sucursales | Ya están explicados en el sitio. Cada local elige su plan. [Planes públicos](https://distleogin.com/planes) | Mantener la carta, sus diseños y su importación desde **Gratis**. El panel consolidado conserva la oferta por sucursal. |
| Facturación FEL y canales de apps de entrega | FEL está condicionado a configuración de plataforma. Canales de apps externas está deshabilitado mientras sigue en pruebas. [FEL](../../plataforma/src/lib/modules.ts) · [Canales](../../plataforma/src/app/admin/(protected)/canales/page.tsx) | Fuera de la oferta pública de los cuatro planes. |

Las herramientas transversales de la cuenta, como ayuda, exportación y copia de datos, no necesitan ocupar espacio en las tarjetas. Las notas sobre el origen de los pedidos caben en la fila de Atrae clientes. El recuento de pedidos de cada pieza sirve para evaluar la difusión de la carta y es distinto de la analítica avanzada del negocio.

## Qué debe quedar conectado antes de publicar cuatro planes

- [x] Revisar la web oficial y cruzar las funciones nuevas con la implementación del panel.
- [x] Reajustar la maqueta sobre el marcado y los estilos de la web actual después de que el dueño rechazó el cambio de estética y comparativa. Verificar orden, tabla abierta, navegación con teclado y anchos de 320, 390, 768 y 1280 px.
- [x] Aclarar en la comparativa vigente que la lista de compras forma parte de Recetas y explicar cuándo Atrae clientes ofrece materiales de pedidos y puntos.
- [x] Aprobar la maqueta reajustada con el diseño de la web vigente.
- [x] Compartir nombres, precios y funciones entre portada, Planes, alta, suscripción y superadmin. Emprendedor usa el código de cobro `EN_LINEA` y conserva cualquier precio acordado. [Contrato de planes](../../plataforma/src/lib/plans.ts) · [Alta](../../plataforma/src/lib/alta.ts)
- [x] Aplicar los cupos en el salón, el menú QR y la base. Guardar la configuración al cambiar de plan. La baja espera si dejaría una mesa o pedido abierto fuera. Premium conserva el rango técnico de numeración de 1 a 999 de turnos y cobros. [Ajustes de salón](../../plataforma/src/components/admin/tables-panel.tsx) · [Reglas SQL](../../plataforma/supabase/migrations/220_cuatro_planes_leogin.sql)
- [x] Permitir que el dueño de Emprendedor tome pedidos. El mesero con su propio acceso, la cocina y la impresión automática empiezan en Estándar. Los cupos de equipo cuentan al dueño y conservan la política vigente para usuarios que ya tenían acceso. [Navegación](../../plataforma/src/lib/admin-nav.ts) · [Acceso al servicio](../../plataforma/src/app/admin/(waiter)/layout.tsx)
- [x] Probar en PostgreSQL los precios, el importe ya acordado, las pruebas voluntarias, el platillo 151, las mesas 5, 10 y 51, el rechazo de mesas fuera de cupo y el cambio de plan sin perder configuración. [Pruebas SQL](../../plataforma/supabase/pruebas/201_reestructura_planes.sql)
- [ ] Confirmar la 217 en producción y aplicar la 220 antes del código. [Verificación de migraciones](../../plataforma/supabase/verificar_migraciones.sql)
