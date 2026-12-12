# Pedidos en dos formas: Directo y Por etapas (2026-12-12)

Rama `feat/pedidos-dos-formas`, desde `main` (35448b1d). Maqueta antes/propuesta: [MAQUETA_PEDIDOS_DOS_MODOS_2026-12-12](../diseno/MAQUETA_PEDIDOS_DOS_MODOS_2026-12-12.html).

## Por qué

El dueño veía Pedidos confuso y repetido. Lo que estaba duplicado:

- **En vivo y Cocina** eran el mismo tablero de tres columnas con nombres distintos: «Por enviar a cocina» frente a «Por aceptar».
- **Mesas y Tomar pedidos** eran dos mapas del mismo salón.
- **Las dos formas de trabajar** existían, pero repartidas en interruptores sueltos de dos pantallas de Ajustes.

Hay dos públicos:

- el local grande, que quiere registrar cada paso;
- el chico, que quiere menos toques.

## Decisiones

| Tema | Decisión |
|---|---|
| Modo guardado | **No hay un campo «modo».** Directo y Por etapas son respuestas ya armadas a las preguntas de siempre. `formaDeTrabajo()` las reconoce y, si no coinciden con ninguna, dice «Personalizado». Los restaurantes existentes no cambian. |
| Revisar antes de enviar | **Se mantiene «Revisar pedido»** antes de mandar a cocina, siempre. El dueño rechazó el envío en un toque (fue lo de #276). |
| Entregar sin «Listo» | Es una pregunta nueva, `entregaQuienPrepara`. La migración 218 deja pasar de PREP a la entrega de cada tipo: SERVED en mesa, TRANSIT a domicilio y DELIVERED para llevar. `ready_at` queda NULL; los reportes ya ignoran los NULL. |
| Pantalla de cocina | Es una pregunta nueva, `cocinaConPantalla`. Si está apagada: no hay pestaña Cocina, y la tarjeta no espera estaciones, porque nadie las marcaría. |
| Nombre de la pestaña | Se llama **«Mesas»** y no «Salón», porque Ajustes › Salón ya es la pantalla del plano y los QR. |
| Mesas + Tomar pedidos | Una sola pestaña. Muestra la pantalla de servicio si el plan la trae y la persona tiene permiso `servicio`. Si no, muestra el tablero de Mesas: Estándar con local, o recepción. Tomar pedidos sigue con candado en Estándar, porque se vende. `/admin/mesas` sigue vivo, por los enlaces desde Hoy y desde los avisos, y marca la misma pestaña. |
| Barra del teléfono | La pestaña «Mesas» **no se esconde** aunque esté el botón «Tomar pedido». Esconderla fue parte de #276. Para la caja, «Mesas» ya es el botón, así que su barra queda: Hoy · Pedidos · Caja · Salón, sin «Más». |
| Sentar sin pedir | Ahora se hace desde Servicio, en la hoja de una mesa libre. Era lo único que solo hacía Mesas. |
| Saldo pendiente | Entregar ≠ cobrar ya existía (26-nov). Ahora «Cerrados hoy» dice «N por cobrar». |

## Encontrado al probar

**Segunda ronda rápida en la misma mesa.**

- **El fallo.** Una ronda enviada en el segundo en que la anterior se confirmaba se quedaba en el carrito sin aviso, y la hoja se cerraba como si hubiera salido.
- **La causa.** Un candado por mesa en `servicio-panel.tsx` duraba hasta releer la mesa.
- **El arreglo.** Ahora el candado es por platillos: frena el doble toque sobre lo mismo, no una ronda nueva.
- **Origen.** Es anterior a esta rama.

## Pruebas

- **Unitarias:**
  - `lib/pedido/forma-de-trabajo.test.ts`;
  - `lib/order-status.test.ts`, con el salto de «Listo» por tipo;
  - `lib/admin-nav.test.ts`, con las pestañas por plan y por puesto, y Cocina oculta.
- **E2E (`tests/e2e/pedidos-dos-formas.spec.ts`):**
  - elegir Directo y guardar;
  - pestañas Ahora · Mesas · Cocina, y sin Cocina;
  - llevar y domicilio sin «Listo», con el saldo por cobrar a la vista;
  - Por etapas sigue pidiendo «Listo»;
  - mesa sentada sin pedir, con alergia y dos rondas por «Revisar pedido».
- **Recorrido en local** (Rincón 502, 390 px y 1280 px):
  - Ajustes;
  - Ahora;
  - entregar y cobrar desde «En cocina»;
  - salió a entregar;
  - entregar sin cobrar;
  - sentar mesa 4;
  - segunda ronda en mesa 3;
  - Cocina con los nombres nuevos.

## Despliegue

1. Aplicar `218_entregar_sin_listo.sql` en producción, que reemplaza `leogin_operar_pedido`.
2. Desplegar el código.

Sin la migración, solo falla el avance directo desde «En cocina» cuando el local activó «Quien prepara también entrega».

## Pendiente

- **Pregunta en el alta.** No se hizo: el restaurante nuevo podría elegir su forma al registrarse. Hoy arranca con los valores de fábrica, que dan «Personalizado».
- **Tablero de Mesas con mesero activo.** Con el plan de mesero, el tablero (`/admin/mesas`) ya no sale en el menú. Asignar mesero a una mesa sigue solo ahí, y se llega desde Hoy › «Ver mesas» y desde los avisos. Falta decidir si pasa a Servicio.
