# Prueba de fuego de Leogin · 29 de diciembre de 2026

Auditoría completa antes del lanzamiento: web pública, super admin, dueños, los siete puestos del equipo, comensales, impresión, trabajo sin internet, carga y seguridad. Rama `audit/prueba-de-fuego`, sobre `main` en `7049b9cc`.

## Veredicto

**Lo que hoy está en producción no debe lanzarse todavía. Lo que hay en esta rama sí, acompañando a los primeros locales**, cuando se cumplan tres cosas:

1. Integrar la rama y aplicar sus migraciones en el orden de abajo.
2. Hacer las comprobaciones que piden aparatos o dinero reales (§ «Lo que no se pudo comprobar»).
3. Decidir sobre la propina obligatoria (§ «Decisiones del dueño», 1).

Se encontraron **cuatro problemas que impedían lanzar** y unos cincuenta importantes. Los cuatro están corregidos y probados en la rama; ninguno está todavía en producción.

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
| Pruebas unitarias | 2 893 en verde, 249 archivos (1 omitida desde antes) |
| Dinero contra Postgres real | 245/245 |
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

**Pedidos**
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

## Orden para ponerlo en producción

**Antes de nada: el repositorio es público y esta rama explica fallos que siguen vivos en producción.** Conviene cerrarlo antes de publicarla, o publicar, aplicar y desplegar el mismo día. La rama estuvo unos minutos en GitHub el 29 de diciembre, sin PR, y se retiró.

1. Aplicar **233, 235, 236, 237, 238 y 239**. La **236 es obligatoria antes** del código nuevo; las otras van en cualquier momento.
2. Integrar la rama y esperar a que el despliegue termine.
3. Aplicar la **234 después**: antes, un dueño con sesión no puede abrir la carta de otro local.
4. Correr `plataforma/supabase/verificar_migraciones.sql`. La 154, pendiente desde antes, seguirá saliendo.

## Decisiones del dueño

1. **Propina obligatoria.** Leogin la suma sin que el comensal pueda quitarla. Según la prensa, DIACO sostiene que en Guatemala es voluntaria ([2023](https://www.prensalibre.com/revista-d/propina-diaco-0-1280272233/), [distribución](https://www.prensalibre.com/economia/polemica-por-distribucion-de-propina/)). No se revisó el Decreto 06-2003 ni es asesoría legal: conviene consultarlo antes de vender. Hacerla opcional lleva maqueta.
2. **Descuento a una mesa con firma.** Existe en el código, pero ninguna pantalla lo abre. Recuperarlo o quitarlo; lleva maqueta.
3. **Pedido pendiente sin señal.** Quien confirmó sin señal, cerró y vuelve solo a la carta no ve ningún aviso hasta abrir el carrito. Lleva maqueta.
4. **Encargos entregados.** Su dinero no entra a Caja ni a Finanzas.
5. **Suspensión automática por falta de pago.** En producción está apagada.
6. **Local pausado.** El comensal lee «Este menú no existe».
7. **Repositorio público.** No tiene claves, pero todo el código está a la vista, y publicar esta rama daría la receta de lo que aún no está corregido en producción.

## Lo que no se pudo comprobar

- **Teléfonos reales**: iPhone y Android, con la app instalada, los avisos y su sonido.
- **Impresoras físicas** de 58 y 80 mm, y el certificado de la PC del local en una red de verdad. Se ensayó con el programa real, una impresora simulada y sin ese certificado.
- **Un pago real** con Recurrente, de principio a fin.
- **Recuperar la contraseña por correo.** No encontré el correo de Leogin conectado en el dominio, así que hoy depende de contestar un WhatsApp a mano. Conviene conectarlo antes de tener varios locales.
- **El instalador de Escritorio**, que sigue sin firma: Windows muestra una advertencia.
- **Velocidad en producción con carga.** No se hicieron pruebas de carga ahí a propósito.
- **Factura electrónica (FEL)**: está apagada.

## Pendiente, sin impedir el lanzamiento

- El mismo pedido puede imprimirse dos veces si la nube lo recibió, la respuesta se perdió y el programa del local también contestó. Es raro y no duplica el cobro.
- El entorno local no reproduce del todo producción: el almacén de fotos admite 10 MB allá y 5 aquí, y el de descargas solo existe allá.
- En modo kiosko, un carrito abandonado queda para la siguiente persona, y se pide teléfono.
- Mesero, Cocina y Reparto pueden leer directo en la base pedidos, cupones e ingredientes con su costo, solo de su local.
- Caja escribe siempre «Q», aunque el local use otra moneda.
- Los avisos de pedido nuevo apilados tapan la parte de arriba del teléfono (zona del PR #356).
- Quedan textos de 11 px y ajustes de accesibilidad en pantallas secundarias.
- `agente-impresion/package.json` dice 0.7.1 y el programa 0.8.1.
- Hay 20 PR abiertos, la mitad de actualizaciones automáticas.
