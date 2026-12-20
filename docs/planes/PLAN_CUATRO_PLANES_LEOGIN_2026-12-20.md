# Cuatro planes de Leogin

Revisión del 20 de diciembre de 2026. La [maqueta comparativa](../diseno/MAQUETA_PLANES_LEOGIN_2026-12-20.html) está pendiente de aprobación. La aclaración de Compras y Atrae clientes aprovecha las filas y los permisos de la comparativa actual.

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
- [ ] Aprobar la maqueta. La [guía de diseño](../guias/GUIA_DISENO_NADA_SATURADO.md) requiere el visto bueno del dueño para construir la nueva presentación.
- [ ] Definir el contrato común para portada, Planes, registro, selección tras el alta, Mi suscripción y superadmin. El código `EN_LINEA` está pausado y está ligado a Q75, al aviso de 300 pedidos, al cupo de 150 platillos y al bloqueo de comer en local. Si se reutiliza para Emprendedor, resolver todos esos caminos y conservar cualquier precio ya pactado. [Contrato de planes](../../plataforma/src/lib/plans.ts) · [Alta](../../plataforma/src/lib/alta.ts)
- [ ] Aplicar los cupos de mesas en configuración y en el servidor, incluidos QR, pedidos y reducciones de plan. La interfaz actual permite hasta 50 y el tema trae 20 de fábrica. En Premium hay que levantar el límite comercial y verificar el salón con más de 50. Emprendedor necesita servicio por mesa del dueño sin acceso propio de mesero. Para reducir un cupo, conservar las mesas y sus QR guardados y resolver las cuentas abiertas antes de desactivarlas. [Ajustes de salón](../../plataforma/src/components/admin/tables-panel.tsx) · [Guardado](../../plataforma/src/lib/actions/restaurant.ts) · [Validación del QR](../../plataforma/src/lib/mesa-valida.ts)
- [ ] Habilitar el acceso propio de mesero y su asignación en Estándar dentro de los tres usuarios, incluido el dueño. Separar la pantalla de cocina y la impresión de comandas del permiso general de Pedidos para que Emprendedor pueda recibir y preparar pedidos desde el panel. Verificar acceso directo, agentes de impresión y el modo local de Escritorio. [Navegación](../../plataforma/src/lib/admin-nav.ts) · [Pantalla de cocina](../../plataforma/src/app/admin/(kitchen)/cocina/page.tsx) · [Acceso de mesero](../../plataforma/src/app/admin/(waiter)/layout.tsx)
- [ ] Sincronizar tarifas, módulos y cupos con migraciones nuevas y los RPC de prueba, contratación y cambio de plan. Comprobar las bajas de plan y el vencimiento sin confirmación. Verificar en destino la migración 217 antes de presentar Compras como disponible allí. [Prueba y cambio](../../plataforma/supabase/migrations/205_prueba_por_dueno_y_cambio_en_prueba.sql) · [Verificación de migraciones](../../plataforma/supabase/verificar_migraciones.sql)
- [ ] Probar el registro y la prueba de cada plan de pago, los límites 150, 5 y 10, el pedido QR de mesa, el acceso de mesero, la preparación sin pantalla en Emprendedor, el registro de una compra y la confirmación con los precios correctos. Revisar que ninguna baja borre pedidos, mesas, miembros, recetas ni historial de compras.
