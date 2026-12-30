# Prueba de fuego de Leogin · 29 de diciembre de 2026

Auditoría completa antes del lanzamiento: web pública, super admin, dueños, los siete puestos del equipo, comensales, impresión, trabajo sin internet, carga y seguridad. Rama `audit/prueba-de-fuego`, sobre `main` en `7049b9cc`.

## Veredicto

**Leogin puede lanzarse con esta entrega, acompañando a los primeros locales.** La versión anterior, la que estaba en producción hasta el 29 de diciembre, no debía lanzarse. Antes de crecer faltan las comprobaciones que piden aparatos o dinero reales (§ «Lo que no se pudo comprobar»).

Se encontraron **cuatro problemas que impedían lanzar** y unos cincuenta importantes. Los cuatro están corregidos y probados.

## Los cuatro que impedían lanzar

| # | Qué pasaba | Estado |
|---|---|---|
| 1 | **Un dueño podía dejar de pagar** marcándose él mismo como local de muestra, con una petición directa a la base. | Corregido (migración 233) |
| 2 | **El salón no se actualizaba en vivo en producción.** Una tabla faltaba en la publicación de tiempo real, el canal entero se rechazaba y nadie lo decía. | Corregido (233 y código) |
| 3 | **Descargar el respaldo con un año de ventas tumbaba el servidor**, y con él a todos los restaurantes. | Corregido: 20 000 pedidos en 19 s, y el servidor sigue respondiendo en menos de 0,5 s |
| 4 | **«Sigue tomando pedidos sin internet» no funcionaba**, y la web lo vende. La política de seguridad dejaba fuera el puerto de la PC del local y el navegador bloqueaba todos los pedidos. | Corregido y ensayado con el programa real: corte, comanda en papel, vuelta de la señal y cobro |

## Qué se probó y con qué resultado

Todo contra una base Postgres real en esta PC, con navegadores reales a 390 y 1280 px. A producción solo se le hicieron lecturas.

| Prueba | Resultado |
|---|---|
| Tipos, lint, compilación | Sin errores |
| Pruebas unitarias | 2 907 en verde, 251 archivos (1 omitida desde antes) |
| Dinero contra Postgres real | 249/249 |
| Pruebas SQL de migraciones | 15/15 |
| Navegador de punta a punta (Playwright) | 62/62 |
| Aislamiento entre restaurantes | 28/28, 0 fugas |
| Ataque con cada puesto: leer y escribir lo ajeno, subirse permisos, colarse en otro local | 107/107 |
| Peticiones mal formadas a las APIs | 72/72 |
| Precios y totales manipulados desde el teléfono | 31/31 |
| Ensayo de turno: dos paneles, dos teléfonos, respuestas perdidas, pausa y un despido a media jornada | Superado: cuadran registro, base y paneles |
| Última unidad, cupón con tope, mismo pedido diez veces, ráfaga desde un teléfono | Correcto |
| Comensal, mesero, cocina, caja y pedidos sin señal | Ningún pedido perdido ni duplicado |
| Corte de internet con el programa del local e impresora simulada | 9/9 |
| Carta con 150 visitas a la vez | 0 fallos; el 95 % en menos de 5,5 s. Con 50, en 1,4 s |
| 100 pedidos en el mismo instante | 100 aceptados, sin números repetidos |
| Un año de ventas (20 000 pedidos) | Finanzas 1,5 s, Analítica 1,1 s; los totales cuadran al centavo |

La carta y los pedidos se midieron en esta PC, no en el servidor de producción: sirven para comparar y para encontrar fallos, no como promesa de velocidad.

## Lo importante que se corrigió

**Dinero**
- «Q1,250» se guardaba como Q1.25 al escribirlo en un precio.
- Lo anulado seguía contando en ganancias, puntos, ticket, factura, seguimiento y exportaciones (236).
- Los reportes se cortaban en silencio a las mil filas; ahora suma la base (236).
- El cierre decía «no entró ninguna propina» con mesas aún abiertas, y se repartía propina ya devuelta.
- El cupón se borraba solo al elegir la zona de entrega.
- El efectivo de repartidores se contaba desde la medianoche UTC.
- Un doble toque en el super admin cobraba dos veces o creaba dos restaurantes.
- Si al anular un corte no se podía reabrir el turno, se perdía el fondo y la pantalla decía que todo salió bien.
- El cliente podía aceptar un encargo a un precio que no había visto.

- **La propina se podía esquivar:** bastaba con que el teléfono mandara «no la acepto», y el pedido compartido de la mesa nunca la llevaba. Ahora decide solo la configuración del local.

**Pedidos**
- Cuando un pedido no salía, en el teléfono el motivo quedaba debajo de la pantalla y parecía que «Confirmar» no hacía nada.
- Un platillo oculto se podía pedir desde un carrito guardado.
- Un pedido guardado sin señal entraba a cocina al día siguiente. Ahora, pasada media hora, pide confirmarlo de nuevo.
- Lo servido durante un corte y agotado mientras tanto nunca llegaba a la caja (237).
- **Lo que el comensal escribía se borraba** cuando llegaban sus datos recordados: un pedido para otra persona salía con el nombre y la dirección de la vez pasada.

**Permisos y datos**
- Caja, Recepción y Encargado podían cambiar datos del local; Cocina y Reparto veían ventas; cualquiera borraba fotos (235).
- Costos, existencias y PIN de entrada se podían leer con la llave pública (234).
- Una sola consulta sin filtro de cualquier persona con sesión ocupaba la base de 5 a 8 segundos con 27 000 pedidos en total. Leer lo de ocho personas pasó de 283 a 11 segundos, y las 80 lecturas comparadas dieron idéntico (238).
- Eliminar un local con un año de ventas tardaba 81 segundos y la base corta a los 8: el botón fallaba siempre. Ahora tarda menos de 4 (239).
- La prueba de aislamiento daba por buena una consulta que había fallado. Ya no.

**Acceso y alta**
- El puesto Reparto no tenía por dónde entrar.
- Quien aceptaba una invitación leía «ya se usó» en vez de entrar.
- Quien trabaja en dos sucursales caía en Mi cuenta al marcar su PIN.
- El alta anunciaba «vence el 28» a quien contrata del 29 al 31.

El detalle está en los commits de la rama, uno por problema.

## Un cambio de comportamiento que hay que contar

**Caja y Recepción ya no se autorizan solas las anulaciones y los descuentos.** Antes bastaba tener ese puesto; ahora hace falta el dueño o un encargado con su PIN. Un local que hoy trabaja sin encargado tiene que nombrar uno.

## Cómo se puso en producción

El 29 de diciembre, en este orden y sin caídas:

1. Migraciones **233, 235, 236, 237, 238 y 239**, con el código anterior todavía en línea.
2. PR #357, con el CI en verde, y espera a que el despliegue terminara.
3. Migración **234**: antes, un dueño con sesión no habría podido abrir la carta de otro local.
4. Migración **154**, pendiente desde noviembre. `plataforma/supabase/verificar_migraciones.sql` ya no reporta ninguna.

Después se abrieron la portada, los planes, la entrada y una carta, sin errores, y la llave pública ya no lee costos ni existencias. Más tarde ese día se vieron con sesión Hoy, Pedidos, Salón y Caja, en teléfono y PC, sin mover nada: el panel queda suscrito en vivo a pedidos y a llamadas de mesa.

## Decisiones del dueño

1. **Propina: decidido el 29 de diciembre.** Viene apagada y encenderla es opción del restaurante. Encendida, el comensal no puede quitarla. Queda dicho que, según la prensa, DIACO la considera voluntaria ([2023](https://www.prensalibre.com/revista-d/propina-diaco-0-1280272233/)); no se revisó la norma.
2. **Descuento a una mesa con firma: decidido el 29 de diciembre y construido** según la [maqueta](../diseno/MAQUETA_DESCUENTO_PENDIENTE_PAUSA_2026-12-29.html). Lo firma quien autoriza las anulaciones, no baja la propina y queda anotado. El código anterior rebajaba pedido por pedido, sin candado; ahora lo hace la base en un solo paso (migración 240).
3. **Pedido pendiente sin señal: decidido el 29 de diciembre y construido.** La carta avisa. Sale solo durante la primera media hora; después pregunta.
4. **Encargos entregados.** Su dinero no entra a Caja ni a Finanzas.
5. **Suspensión automática por falta de pago.** En producción está apagada.
6. **Local pausado: decidido el 29 de diciembre y construido.** Dice su nombre, sin el motivo.
7. **Recuperar la contraseña: decidido el 29 de diciembre.** Solo por WhatsApp. El tutorial y la ayuda prometían un enlace por correo que no llegaba; ya no.
8. **Repositorio público.** No tiene claves, pero todo el código está a la vista.

## Lo que no se pudo comprobar

- **Teléfonos reales**: iPhone y Android, con la app instalada, los avisos y su sonido.
- **Impresoras físicas** de 58 y 80 mm, y el certificado de la PC del local en una red de verdad. Se ensayó con el programa real, una impresora simulada y sin ese certificado.
- **Un pago real** con Recurrente, de principio a fin.
- **El instalador de Escritorio**, que sigue sin firma: Windows muestra una advertencia.
- **Velocidad en producción con carga.** No se hicieron pruebas de carga ahí a propósito.
- **Factura electrónica (FEL)**: está apagada.

## Pendiente, sin impedir el lanzamiento

- El mismo pedido puede imprimirse dos veces si la nube lo recibió, la respuesta se perdió y el programa del local también contestó. Es raro y no duplica el cobro.
- El entorno local no reproduce del todo producción: el almacén de fotos admite 10 MB allá y 5 aquí, y el de descargas solo existe allá.
- En modo kiosko, un carrito abandonado queda para la siguiente persona, y se pide teléfono.
- Mesero, Cocina y Reparto pueden leer directo en la base pedidos, cupones e ingredientes con su costo, solo de su local.
- Caja escribe siempre «Q», aunque el local use otra moneda.
- Los avisos de pedido nuevo apilados tapan la parte de arriba del teléfono (los avisos de #356 no cambian ese lugar).
- Quedan textos de 11 px y ajustes de accesibilidad en pantallas secundarias.
- `agente-impresion/package.json` dice 0.7.1 y el programa 0.8.1.
- Hay 20 PR abiertos, la mitad de actualizaciones automáticas.
