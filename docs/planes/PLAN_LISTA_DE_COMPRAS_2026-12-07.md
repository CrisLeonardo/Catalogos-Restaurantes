# Plan · Lista de compras («Compras») · 2026-12-07

Idea del dueño: algo parecido a la planificación de la Thermomix. Ahí se eligen los platos de cada día y sale **la lista de lo que hay que comprar**. Para un restaurante: saber qué comprar, ir marcando lo comprado y lo que falta, y cuánto se va a gastar más o menos.

> **Estado:** fase 1 construida (2026-12-07, rama `feat/lista-compras`, **migración 217** (antes 214; se renumeró el 2026-12-10 porque `main` ya tiene la 215 y la 216)). El dueño aprobó la [maqueta](../diseno/MAQUETA_LISTA_DE_COMPRAS_2026-12-07.html) y las seis decisiones de §6 tal como se recomendaron. Fases 2 y 3 pendientes.
>
> **Lo hecho en la fase 1.** Pantalla `Menú › Compras` (teléfono y PC), con el módulo «Recetas e ingredientes» (Premium y Pro) como puerta y el permiso `proveedores`. Lista por proveedor con «≈ total», marcar lo comprado, ajustar cantidad y precio, agregar algo a mano, contar con −/+ por presentación, «Tener siempre», «Se compra en», compartir por WhatsApp y «Guardar lo comprado», que crea una compra RECIBIDA por proveedor y sube la existencia. Lo marcado sin señal se guarda en el teléfono y se envía al volver la conexión. Comprobado en local a 390 px y 1280 px, en claro y oscuro.
>
> El puesto «Encargado» ya trae la tarea «Proveedores y compras» (§4, decisión del dueño 2026-12-07). Vale para quien reciba el puesto desde ahora; a los encargados ya guardados su ficha se la enseña como excepción («sin Proveedores») y el dueño la marca con un toque.
>
> **Pendiente.** Fase 2 (planear platos por día) y fase 3 (descuento por receta) siguen como están en §5.

## 1. Quién la usa y a qué entra

| Quién | Cuándo | A qué entra | Aparato |
|---|---|---|---|
| Dueño o encargado de compras | La noche antes o temprano, en la bodega | **«¿Qué tengo que comprar?»**: contar lo que hay y ver la lista con el total | Teléfono o PC |
| Quien va al mercado (a veces otra persona) | En el mercado o con el proveedor, con una mano y mala señal | **Ir marcando lo comprado** y anotar si costó distinto | Teléfono |
| Dueño | Al volver | **Guardar lo comprado** para que suba la existencia y quede el gasto | Teléfono o PC |

Un restaurante no planea «el martes cocino lasaña» como en casa: cocina lo que le pidan. Por eso la lista **no exige planear plato por plato**. Se arma sola con lo que ya sabe Leogin. El plan por días, como en la Thermomix, entra en la fase 2 para lo que sí tiene fecha: encargos, pedidos programados, plato del día y eventos.

## 2. Lo que ya existe (comprobado en el código el 2026-12-07)

| Pieza | Dónde | Sirve para |
|---|---|---|
| Insumos con existencia, unidad y costo promedio | `ingredients.stock`, `unit`, `cost_per_unit` (mig. 037 y 088) | Cuánto hay y cuánto cuesta |
| Recetas por platillo | `recipe_items` (mig. 037, 156) | Qué lleva cada plato (fase 2) |
| Proveedores y compras atómicas | `suppliers`, `purchase_orders`, `leogin_crear_compra` (mig. 040, 159) | Al recibir: suma existencia y recalcula el costo (kárdex) |
| Inventario de platillos con mínimo | `products` + mig. 180 y 199 | Lo que se revende (gaseosas, cervezas) |
| Pedidos programados y encargos con fecha | mig. 209 (`programado_para`) y 211 (`encargo_pedidos`) | Lo comprometido (fase 2) |
| «Se acabó» por ingrediente | `ingrediente-agotado.tsx` (ficha 1.10) | Ya avisa en Ingredientes |

**Límite importante:** la venta **no descuenta insumos**. El comentario de `ingredients.stock` en la mig. 088 lo dice y falta la ficha 4.1. La existencia de un insumo solo cambia al recibir una compra o al ajustarla a mano. Por eso la fase 1 **pide contar** antes de comprar. Así se hace en papel en cualquier cocina, y la lista no puede inventar cuánto queda.

Hoy, armar una compra es escribir una orden por proveedor, renglón por renglón, en Menú › Proveedores: descripción, cantidad, unidad, costo y vínculo. No hay nada que sugiera qué falta.

## 3. Propuesta

### Fase 1 · Lista con «Tener siempre» y conteo

- **«Tener siempre»** por insumo: cuánto debe haber en la bodega al empezar el día (el *par* de las cocinas). Junto a él, el **proveedor habitual** y, si se compra por presentación, **«Se compra en»** (caja de 20 lb, quintal, paquete de 8, garrafa de 5 L).
- **La lista se arma sola:** comprar = tener siempre − hay, redondeado a la presentación. Se agrupa por proveedor con su subtotal. Arriba va un solo número: **«12 por comprar · ≈ Q2,365»**. El precio sale del costo promedio y la última compra.
- **Contar** (botón visible, se hace en cada vuelta): la misma lista en modo conteo. Cada fila tiene «hay» con −/+, y lo que no se toca se queda igual. Guarda un ajuste «Conteo físico» en el kárdex, con el mismo motivo que ya usa Inventario. Si el último conteo es viejo, una línea lo dice y lleva a Contar. Si es reciente, no se dice nada.
- **En el mercado:** tocar el círculo marca «comprado» al precio estimado. Tocar la fila abre una hoja con el porqué del número («tener 30 lb − hay 12 lb = 18 lb»), la cantidad, el precio real y el proveedor. Lo marcado baja a «Comprado», que se pliega.
- **Guardar lo comprado** (pie fijo, solo cuando hay algo marcado): crea en un paso una compra **ya recibida** por proveedor. Usa la misma lógica de `leogin_crear_compra`, sube las existencias, recalcula el costo y deja el gasto real. Lo no comprado vuelve a salir en la próxima lista.
- **Renglón a mano** para lo que no es insumo, como bolsas, gas o servilletas. Si no tiene precio, el total lo dice: «≈ Q2,365 · 1 sin precio».
- **Compartir por WhatsApp:** texto agrupado por proveedor, para mandárselo a quien va a comprar. En el teléfono usa la hoja de compartir del sistema.
- **Lo que se revende** (gaseosas, cervezas, con control en Inventario) entra igual: junto al mínimo se pide «Tener siempre».
- **Sin señal:** las marcas se guardan en el aparato y se envían al volver la conexión. «Guardar lo comprado» necesita conexión y lo dice.

**Avisos que son filtros:** «5 insumos sin “Tener siempre”» es una píldora al final de la lista, no una tarjeta encima. Al tocarla se ve la lista para completarlos.

### Fase 2 · Lo que viene (el plan por días, como la Thermomix)

- Se elige **«Para: hasta el sábado»** y la lista suma lo comprometido en ese plazo: pedidos programados, encargos y lo que el dueño planee.
- **Planear un plato** para un día con sus porciones («Pepián · 30 porciones · sábado»), sea plato del día, evento o banquete. Con la receta se convierte en insumos.
- La hoja del porqué lo desglosa: «tener 30 − hay 12 + pepián sáb 4 lb + encargo vie 2 lb = 24 lb».
- **Platos sin receta:** «3 platos de lo que viene no tienen receta» como píldora. La lista se queda corta en esos platos y lo dice.

### Fase 3 · Que la lista se cuide sola

- **La venta descuenta insumos** (ficha 4.1, con unidades y conversiones). Con eso, «hay» se mantiene solo y contar pasa a ser una corrección ocasional.
- **«Tener siempre» sugerido** por historial y día de la semana: «los sábados usas unas 26 lb de carne».

### Fuera de este plan

Pedirle al proveedor desde Leogin (correo o WhatsApp automático), comparar precios entre proveedores, cuentas por pagar y crédito con proveedores, y merma con rendimiento (4.1).

## 4. Datos (fase 1, borrador)

Migración: la siguiente libre al implementar. Hoy `main` llega a la 212 y una rama remota ya usa la 213.

- `ingredients` + `nivel_surtido numeric(12,3)` (null = no entra a la lista), `supplier_id uuid references suppliers on delete set null`, `presentacion_nombre text`, `presentacion_cantidad numeric(12,3)` y `contado_at timestamptz`. Para lo que se revende, lo mismo en el inventario de `products`.
- `listas_compra`: `id`, `restaurant_id`, `estado` (`ABIERTA` | `GUARDADA` | `DESCARTADA`), `creada_por`, `created_at` y `guardada_at`. Una sola abierta por restaurante (índice único parcial).
- `lista_compra_renglones`: `lista_id`, `restaurant_id`, `ingredient_id` o `product_id` (o ninguno si es a mano), `descripcion`, `unidad`, `cantidad`, `costo_estimado`, `costo_real`, `supplier_id`, `comprado_at` y `comprado_por`.
- La lista se **congela al abrirla**: mientras se compra, los números no se mueven. «Recalcular» en «⋯» la vuelve a armar y conserva lo marcado.
- RPC `leogin_contar_insumos(p_restaurant_id, p_conteos jsonb)`: ajuste bajo bloqueo con motivo «Conteo físico» y responsable.
- RPC `leogin_guardar_lista_compra(p_lista_id, p_renglones jsonb)`: todo o nada. Crea una compra `RECIBIDA` por proveedor (renglones a mano incluidos), sube existencias, recalcula el costo y cierra la lista.
- Permiso: el mismo de Proveedores (`proveedores`), según los permisos por trabajo de la mig. 177. La propuesta es darlo también al trabajo «Encargado».

## 5. Pantalla (resumen de la maqueta)

- **Lugar:** Menú › **Compras**, en lugar de Proveedores. La lista de proveedores y el historial de compras pasan al «⋯» de Compras. Las subpestañas de Menú no crecen.
- **Teléfono:** una fila arriba con «12 por comprar · ≈ Q2,365», **Contar** y compartir. Debajo, la lista por proveedor. Cada fila tiene círculo, nombre, «hay 12 de 30 lb», cantidad a comprar y precio. La primera fila empieza a unos 215 px.
- **PC:** la lista a la izquierda con columnas (hay, tener, comprar, ≈) y a la derecha el resumen por proveedor con Contar, WhatsApp y «Guardar lo comprado».
- Estados: vacío (ningún insumo con «Tener siempre»: «Elige cuánto quieres tener siempre de cada insumo» con su acción), todo en orden («Tienes todo lo que necesitas», sin lista), sin precio, sin señal, error de lectura con la última lista válida y sin permiso.

## 6. Decisiones del dueño

1. **Lugar y nombre:** «Compras» en Menú, en lugar de «Proveedores», que pasa a su «⋯». La alternativa es una pestaña más. *Recomendado: reemplazar.*
2. **Fase 1 con conteo** en vez de esperar a que la venta descuente insumos (4.1). *Recomendado: conteo; la 4.1 llega en la fase 3.*
3. **Planes que la incluyen:** Premium y Pro, que ya tienen Ingredientes, o solo Pro, que tiene Proveedores. *Recomendado: Premium y Pro.*
4. **Guardar lo comprado = compra ya recibida**, sin pasar por Borrador ni Enviada. Las órdenes a proveedor con entrega siguen en «⋯ › Órdenes». *Recomendado: sí.*
5. **«Se compra en» (caja, quintal, paquete) en la fase 1**, para que la lista no diga «comprar 13.4 lb de tomate». *Recomendado: sí.*
6. **Fase 2 con «Planear un plato» por día** además de encargos y programados. *Recomendado: sí; es lo que pidió el dueño.*

## 7. Cómo se comprobará

- Maqueta aprobada y comparada pieza por pieza a 390 px y 1280 px, en claro y oscuro.
- Pruebas de base: conteo concurrente en dos aparatos, guardar dos veces la misma lista (debe ser idempotente), lista con renglón a mano sin precio, insumo sin proveedor y redondeo por presentación.
- Prueba de interfaz: marcar sin conexión, volver la señal y guardar.
- `npm run typecheck`, `npm run lint` y `npx vitest run src/lib/type-scale.test.ts`.
