# Auditoría de error humano · 2026-11-29

**Pregunta del dueño:** el sistema ya casi no falla; falta lo más difícil, que es el error de las personas. ¿Qué se pueden equivocar los meseros, la cocina, la caja, el dueño y el comensal, y cómo lo evitamos o lo hacemos fácil de corregir?

**Rama:** `audit/error-humano-2026-11-29` (desde `main` 3f3fd5db). **Maqueta:** [`docs/diseno/MAQUETA_ERROR_HUMANO_2026-11-29.html`](../diseno/MAQUETA_ERROR_HUMANO_2026-11-29.html).

## Cómo se revisó

Se recorrió el código de cada momento con dinero o comida de por medio: Tomar pedidos (`components/admin/servicio/`), Cocina (`kitchen-display.tsx`), Pedidos en vivo (`order-card.tsx`), cobro (`hoja-cobro.tsx`), cierre de caja (`caja/cash-close.tsx`), Catálogo (`product-form.tsx`, `hoja-agotar.tsx`, `pausa-pedidos.tsx`) y, del lado del comensal, la ficha del plato, el carrito, el pago y el seguimiento. Para cada error se pregunta lo mismo:

1. **¿Se puede evitar?** Que el error no quepa: un paso de revisión, un botón lejos del dedo, un valor que no se acepta.
2. **Si ocurre, ¿se ve a tiempo?** Que la pantalla diga qué pasó y dónde.
3. **¿Se puede deshacer?** Un toque, sin llamar al encargado, mientras no haya dinero o cocina de por medio.

Regla de la casa que se respeta: **la confirmación se gana su sitio**. Un «¿Seguro?» en una acción que se repite cien veces por turno se acaba tocando sin leer. Por eso se pide revisión solo donde el error cuesta comida o dinero; en lo demás se prefiere **deshacer**.

**Sin comprobar en pantalla:** la base local de Supabase estaba apagada al hacer la revisión, así que los hallazgos salen del código. El del aviso a media pantalla (EH-03) se deduce de cómo se calcula su altura y coincide con lo que vio el dueño en el teléfono. Antes de cerrar cada arreglo se comprueba en 390 px y 1280 px.

## Lo que ya está bien protegido (no se toca)

| Momento | Protección que ya existe |
|---|---|
| Anular un plato o pedido | Motivo obligatorio y PIN de encargado (mig. 079); queda escrito. El cuerpo del renglón abre la hoja, el botón de anular no está a un dedo de «Servido». |
| Rechazar un pedido del QR | Pasa por la misma hoja de anular, no es un toque suelto. |
| Cobrar antes de mandar a cocina | No se puede: «Cobrar» no aparece mientras hay platos sin enviar ni envío en vuelo. |
| Cobro en efectivo | Valida lo recibido, dice cuánto falta y calcula el vuelto; billetes sugeridos. |
| Cierre de caja | Conteo ciego, aviso si entró dinero mientras se contaba, firma del encargado, borrador guardado. |
| Pedido perdido sin señal | Se guarda en el aparato antes de salir, se reenvía solo y el `client_id` impide duplicarlo. |
| Alergia de la mesa | Se anota una vez y sale en cada comanda, arriba y en rojo. |
| «Otra ronda» | Va al carrito para revisarse, nunca directo a cocina. |
| Cocina | Deshacer marcado, confirmar anulación, «Marcar pedido listo» de una vez. |
| Agotar un platillo | Dice hasta cuándo; por omisión «hasta mañana», así no se olvida reactivarlo. |
| Pausar pedidos en línea | Con duración (15, 30, 60 min) y reanudación automática. |
| Borrar en el panel | `confirm-dialog` con lo que se pierde. |
| Comensal: opciones obligatorias | La ficha señala el grupo sin responder; no deja agregar a medias. |
| Comensal: pagar dos veces | Botón bloqueado mientras se envía y borrador del formulario guardado. |
| Comensal: dirección | Pin del mapa que hay que confirmar; teléfono validado con aviso junto al campo. |
| Comensal: llamar al mesero | Una vez avisado, no se vuelve a tocar hasta que lo atiendan. |
| Comensal: arrepentirse | Puede pedir cancelar desde el seguimiento, con confirmación. |

## Hallazgos

Prioridad: **P0** cuesta comida, dinero o bloquea el turno; **P1** pasa seguido y molesta o descuadra; **P2** raro o de bajo costo. «Maqueta» = cambio visual nuevo que espera visto bueno.

### Mesero (Tomar pedidos)

| ID | Error | Hoy | Propuesta | Prio. | Maqueta |
|---|---|---|---|---|---|
| **EH-01** | **Mandar a cocina por accidente**, a medias o con un plato tocado de más. | En el teléfono «Enviar a cocina · N» está justo debajo de la carta, donde el dedo está tocando platos; un toque y sale. En PC, igual en la comanda y con `Ctrl ⏎`. | El botón del pie pasa a **«Revisar pedido · N»**. Abre una hoja con la **mesa en grande**, la alergia si hay, cada plato con sus opciones y notas, y el total de esta ronda. Ahí, abajo, **«Enviar a cocina · Mesa 7»** (56 px). Desde la hoja se corrige cantidad o se vuelve a la carta sin perder nada. | P0 | Sí |
| **EH-02** | **Apuntar en la mesa equivocada.** | Se ve en la pestaña de la mesa, pequeño, arriba. | Lo resuelve la hoja de EH-01: el título es «Mesa 7» y el botón repite el destino. | P0 | Con EH-01 |
| **EH-03** | **Avisos flotantes que estorban.** | `Toast` de Servicio: en el teléfono se posa encima del pie de la comanda, que es alto (total, cobrar, acciones de mesa), y queda **a media pantalla, justo sobre los botones «Servido»** del siguiente plato. Dura 9 s si trae «Deshacer», 7 s si es error y 1.9 s si no; **no se puede cerrar** ni deslizar. Cada plato servido saca uno. | Reglas nuevas de avisos (ver abajo): **arriba**, en una línea, **se quita tocándolo o deslizándolo**, dura 4 s con deshacer y 2 s sin él, y **lo que ya se ve en la pantalla no se anuncia** (servir un plato lo mueve a «En la mesa»: ese es el aviso). | P0 | Sí |
| **EH-04** | **Servir plato por plato** cuando sale la ronda entera. | Un «Servido» por renglón y un aviso por cada uno. | **«Servir todo · N»** en la cabecera de «Falta servir». Un solo aviso «5 platillos en la mesa · Deshacer». El «Servido» por renglón se queda para cuando sale por partes. | P1 | Sí |
| **EH-05** | **Liberar la mesa y perder lo apuntado.** | «Descartar 3 sin enviar y liberar» lo hace de un toque. | `confirm-dialog` que lista los platos que se pierden; botón «Descartar 3 y liberar». | P1 | No (componente existente) |
| **EH-06** | **Borrar un plato configurado con «−».** | En cantidad 1, «−» quita la línea con sus opciones y nota, sin deshacer. | En cantidad 1 el botón se dibuja como **papelera** (se entiende qué hace) y quitar la línea deja «Deshacer» en el aviso. | P2 | Sí (pequeña) |
| **EH-07** | **Cobrar con el método equivocado.** Efectivo viene marcado; si pagó con tarjeta y no se cambia, la caja no cuadra al cierre. | El botón dice «Cobrar Q240.00 y cerrar», sin el método. | El botón **dice el método**: «Cobrar Q240.00 en efectivo». Quien pagó con tarjeta lo lee en el mismo lugar donde va a tocar. | P1 | No (texto) |
| **EH-08** | **Marcar servido en la mesa equivocada.** | Hay deshacer en el aviso y en la hoja del renglón. | Se conserva; con EH-03 el deshacer queda arriba y a mano. | — | — |

### Pedidos en vivo y Cocina

| ID | Error | Hoy | Propuesta | Prio. | Maqueta |
|---|---|---|---|---|---|
| **EH-09** | **Avanzar el pedido equivocado** (Listo → Entregado) en Pedidos en vivo. | Un toque, sin deshacer. Cocina sí lo tiene. | El mismo «Deshacer» que ya tiene Cocina, unos segundos tras avanzar. Entregar con cobro sigue pasando por su hoja. | P1 | No (patrón existente) |

### Dueño (Catálogo y configuración)

| ID | Error | Hoy | Propuesta | Prio. | Maqueta |
|---|---|---|---|---|---|
| **EH-10** | **Precio con un cero de más o de menos** (Q450 en vez de Q45) o **en Q0.00**. | Se acepta cualquier número ≥ 0. | Al guardar, si el precio **cambia más de 3×** o queda en **Q0.00**, aviso junto al campo: «Antes Q45.00, ahora Q450.00. ¿Es correcto?» con «Sí, guardar». No bloquea. | P1 | Sí (pequeña) |
| **EH-11** | **Pausa «Hasta reactivar» olvidada:** la carta deja de vender días. | Se puede pausar sin límite. | Comprobar si Hoy lo recuerda; si no, aviso en Hoy mientras dure la pausa sin límite. | P2 | Por ver |

### Comensal

| ID | Error | Hoy | Propuesta | Prio. | Maqueta |
|---|---|---|---|---|---|
| **EH-12** | **Pedir dos veces lo mismo** creyendo que no se mandó (volvió atrás, se fue la señal). | El candado es técnico (mismo envío); un segundo pedido igual entra como nuevo. | Si la misma mesa o teléfono manda **el mismo carrito en menos de 3 min**, preguntar: «Ya pediste esto hace 1 min. ¿Pedirlo otra vez?» con el enlace al seguimiento. | P1 | Sí (pequeña) |
| **EH-13** | **Pedir desde el QR de otra mesa** (foto del QR, se cambiaron de mesa). | Si el local acepta los pedidos del QR a mano, el mesero lo ve antes. Si entran directo, cocina lo prepara para la mesa equivocada. | Comprobar el caso «entran directo»: mostrar «Mesa 7» en grande en el pago y en la confirmación, para que el comensal lo lea. | P2 | Por ver |

## Reglas nuevas de los avisos flotantes (EH-03)

Valen para el `Toast` de Servicio y el turno de práctica; el `Toaster` general del panel ya tiene botón de cerrar y se alinea con ellas.

1. **Lo que se ve, no se anuncia.** Si la acción cambia algo que está a la vista (un plato pasa a «En la mesa», la mesa cambia de color), no sale aviso. Se anuncia lo que pasa **fuera de la vista**: «3 a cocina · Mesa 7» cuando la nube lo confirma, la cola sin señal, un error.
2. **Arriba y en una línea** en el teléfono, debajo de la barra superior. Abajo están el pie y los botones que se usan; arriba solo el nombre de la mesa.
3. **Se quita** tocándolo o deslizándolo hacia arriba.
4. **Duración:** 2 s sin acción, 4 s con «Deshacer». Los **errores no se van solos**: quedan hasta tocarlos, porque son lo único que hay que leer.
5. **Uno a la vez:** el nuevo reemplaza al anterior (como hoy).
6. En PC se queda abajo al centro (no tapa nada) con las mismas duraciones y cierre.

## Orden propuesto

1. EH-01 + EH-02 (revisar antes de enviar) y EH-03 (avisos): lo que el dueño vio y lo que más cuesta.
2. EH-04 (servir todo), EH-05, EH-07, EH-09.
3. EH-10, EH-12, EH-06.
4. EH-11 y EH-13 tras comprobarlos.

## Estado

Maqueta aprobada por el dueño el 2026-11-29 con las tres recomendaciones: el resumen también en PC (`Ctrl ⏎` dos veces), un plato servido suelto sin aviso y los errores se quedan hasta tocarlos.

| ID | Estado |
|---|---|
| EH-01, EH-02 | Hecho. `hoja-revisar.tsx`; el pie dice «Revisar pedido · N» en teléfono, PC y turno de práctica. Comprobado en 375 y 1280 px. |
| EH-03 | Hecho. `Toast` de Servicio: arriba en el teléfono, × / toque / deslizar, 2 s · 4 s con deshacer, errores fijos. Se corrigió además que el temporizador se reiniciaba con cada repintado del panel. Agregar un plato y servir uno suelto ya no avisan. |
| EH-04 | Hecho. «Servir todo» en la fila de «Falta servir», con deshacer. Comprobado en local. |
| EH-06 | Hecho (papelera en cantidad 1, en comanda y resumen). |
| EH-05 | Hecho. Liberar con platos sin enviar pide confirmación con la lista (`useConfirm`). No se pudo reproducir en local una mesa en limpieza con platos sin enviar; comprobado por tipos y lectura. |
| EH-07 | Hecho. «Cobrar Q136.00 en efectivo / con tarjeta / por transferencia / en pago mixto» en Tomar pedidos y en el cobro de Pedidos en vivo. Comprobado en 375 px. |
| EH-09 | Hecho sin migración. Deshacer después exigiría revertir puntos, existencias y factura (el servidor solo deja avanzar, mig. 176), así que el avance ESPERA 4 s con «Deshacer «Listo» · 4 s» y solo entonces sale; si la tarjeta desaparece antes, se envía en ese momento. «Entregar y cobrar» sigue por su hoja. Comprobado en local con el pedido #660: deshecho, siguió «En cocina». |
| EH-10 | Hecho. Ficha del platillo: aviso junto al precio si cambia 3 veces o más, o si queda en Q0.00; «Sí, guardar» o «Corregir». Comprobado en 375 px con Q68 → Q680 (no se guardó). |
| EH-11 | Hecho. Confirmado que la pausa solo se veía en Ajustes › Restaurante. Ahora sale en «Necesita tu atención» de Hoy: sin hora, «Tu carta no está recibiendo pedidos · Reanudar»; con hora, informativa. Comprobado en 375 px con la base local. |
| EH-12 | Hecho. Mismo carrito en menos de 3 min desde el mismo aparato: «Ya pediste esto hace N minutos» con «Ver mi pedido» y «Pedirlo otra vez». Nunca en kiosko. Pruebas en `lo-de-siempre.test.ts`; comprobado en local con el pedido #660. |
| EH-13 | Ya cubierto, sin cambio. El pago muestra la mesa en grande («Mesa 7 · Detectada al escanear el QR»), la confirmación la repite y el pedido aparece en esa mesa del mesero con «Aceptar» / «Rechazar» (también cuando cocina lo recibe directo, `kdsConfirmFirst` apagado). |
| EH-14 (nuevo) | Encontrado al probar: si el comensal pasa de «A domicilio» a «Para llevar» antes de que cargue el mapa, `delivery-map.tsx` lanza `Cannot read properties of undefined (reading '_leaflet_pos')` (llama a `invalidateSize` con el mapa ya desmontado). No rompía el pago. Hecho: las llamadas tardías del mapa miran si sigue montado; comprobado cambiando de tipo cinco veces seguidas sin errores. |
