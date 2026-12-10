# Simulación de operación · Rincón 502

Scripts para simular, sobre el restaurante real `rincon502`, que sigue trabajando y usa los módulos nuevos (cocina e insumos, compras, kárdex, caja por turnos, encargos, reservas, equipo y clientes). **No agregan platillos ni categorías**: las recetas se cuelgan de los 38 platillos que ya existen.

Se ejecutan a mano en el editor SQL de Supabase, en orden y una sola vez cada uno (son idempotentes). La simulación cubre desde el último pedido real hasta el momento de correrlos.

| Orden | Archivo | Qué siembra |
|---|---|---|
| 1 | `sim1_cocina.sql` | Estaciones, 7 proveedores, 70 insumos, recetas, existencias por unidad, zonas y repartidores |
| 2 | `sim2_equipo_y_clientes.sql` | 7 empleados ficticios (sin PIN), 25 clientes, cupones, tarjetas de regalo, lealtad |
| 3 | `sim3_pedidos.sql` | Pedidos de mesa, recoger y domicilio, con pagos, propinas, calificaciones y pedidos «en vivo» |
| 4 | `sim4_caja_y_agenda.sql` | Cortes de caja, turno abierto de hoy, reservas, lista de espera, llamadas, visitas, encargos |
| 5 | `sim5_compras_y_kardex.sql` | Órdenes de compra, consumo por receta, mermas y kárdex |
| — | `sim_deshacer.sql` | Quita solo lo sembrado y restaura lo que tocó (turno de prueba, costos, existencias) |

## Insumos: unidades y precios

Se compra y se cuenta como en Guatemala: carnes, quesos, verduras, harina y pastas por **libra**; leche, crema, aceite y salsas por **litro**; hierbas por **onza**; huevo, pan, masa y empaques por **unidad**. Los precios son referencias de mercado y distribuidora en quetzales, estimadas; no vienen de una lista de proveedor.

## Avisos

- Los empleados no pueden entrar hasta que se les asigne un PIN desde Personal (no se crea por SQL).
- Los encargos requieren `restaurants.encargos_activos`; si falta esa migración en producción, el módulo puede no mostrarse.
- La Parte 4 anula (no borra) un turno de caja abierto desde el 29 de noviembre; `sim_deshacer.sql` lo reabre.
- `sim_deshacer.sql` se probó en la base local, no en producción.
