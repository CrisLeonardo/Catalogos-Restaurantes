# Auditoría de las publicaciones de Atrae clientes (25 de diciembre de 2026)

Pregunta del dueño: ¿los restaurantes de verdad usarían estas publicaciones? Pidió calidad digna, profesional y creativa, que ayude a vender y que sirva a todo tipo de negocio.

**Respuesta:** hoy, pocas. La comida sale chica, todos los negocios publican el mismo cartel y las bromas no van con la mayoría de los platillos. De los doce formatos se quedan tres con arreglos, seis se rehacen y tres se quitan.

- **Estado:** maqueta aprobada por el dueño el 25 de diciembre. **Etapas 1 y 2 en producción** (PR #330 y #331, v0.60.0). **Etapa 3 en producción** desde el 26 de diciembre (PR #332, v0.61.0), con su propia maqueta aprobada.
- **Un solo tamaño (decisión del dueño, 26 de diciembre):** publicación y video, los dos en 4:5. Se quitó el tamaño de estado (9:16). Lo que esta auditoría dice del estado describe cómo era antes.
- **Maquetas:** `Leogin-Contenido/prospeccion/maqueta-atrae-2026-12-25/MAQUETA_PUBLICACIONES_ATRAE_2026-12-25.html` y, la de la etapa 3, `Leogin-Contenido/prospeccion/maqueta-atrae-etapa-3-2026-12-26/`. Están fuera del repositorio porque llevan fotos de prospectos y el repositorio es público. En la misma carpeta quedan los archivos que las generan.

## Cómo se revisó

Se dibujaron con el código de `main` (a7d9699e) los doce formatos y el diseño clásico para ocho negocios: café, comedor, pizzería, carnes, mariscos, postres, comida rápida y uno con malas fotos. Son 176 imágenes, vistas en publicación (1080 × 1350) y, para el comedor y el de carnes, también en estado (1080 × 1920). La parte del cartel que ocupa la comida se midió pintando la foto de un color puro y contando píxeles.

No se probó con dueños de restaurantes ni en un teléfono real. No hay datos de ventas por cartel: todavía no hay clientes.

## Hallazgos

| # | Hallazgo | Evidencia | Qué hacer |
|---|---|---|---|
| 1 | **La comida casi no se ve.** En 7 de los 12 ocupa 14 % del cartel o menos. | Camioneta 5 %, recibo 7 %, pizarra 10 %, servilleta 10 %, rótulo 11 %, hora 11 %, quedan 14 %. Duelo 28 %, noticia 26 %, lotería 39 %, portada 75 %, ¿qué es? 84 %. | Que la foto mande. En la propuesta va de 33 % a 76 %, y la mitad de las piezas pasa de 50 %. |
| 2 | **Todos los negocios publican lo mismo.** Colores, letra y frases son fijos. No sale el logo ni el color del restaurante. | `formatos-art.ts` no recibe logo ni color; `DatosFormato` no los trae. | Color según la foto o la marca, letra según el carácter, logo si lo hay. |
| 3 | **El cartel del día no mira qué se vende.** Lo decide una cuenta con la fecha y el identificador del platillo. | `formatoDelDia` en `formatos-atrae.ts:76`. Leogin tampoco guarda el tipo de negocio. | Elegir por tipo de platillo, sección de la carta y hora. El dueño puede cambiarlo. |
| 4 | **Las frases no pegan.** | «Vecinos dejan de cocinar: hoy hay capuchino», «6 porciones de capuchino», «0 ollas que lavar» en una malteada, «Almuerzo de hoy» con desayunos. | Frases por tipo de platillo y por hora. |
| 5 | **No se pueden cambiar las frases.** Solo la lotería deja; en las demás solo se cambian el nombre y la foto. | `Editor` en `atrae-redes.tsx`. | Toda frase editable, con dos o tres opciones listas. |
| 6 | **La foto no se puede acomodar ni mejorar.** Si el plato queda cortado o apagado, así sale. | No hay control de encuadre. «¿Qué es?» la acerca 2.15 veces y sale borrosa. | Mover y acercar con el dedo, y corregir la luz sola. Si la foto no alcanza, pedir otra. |
| 7 | **Faltan los motivos con que un restaurante vende.** | No hay pieza de combo, varios platillos, fecha especial, hora del horno ni fin de semana. Las fechas de Guatemala solo cambian el motivo escrito, no el cartel. | Las doce piezas de la maqueta. |
| 8 | **Los avisos son bloques café sin comida.** Premio, bienvenida, pide sin llamar y horario. | Diseño clásico, `estado-art.ts`. El horario parte «9 p. m.» en dos renglones. | Rehacerlos con foto. El renglón partido es un error aparte. |
| 9 | **Cuesta saber cómo pedir.** Los doce solo ponen la dirección, chica y al pie. | Función `pie` en `formatos-art.ts`. | Decir si hay domicilio o para llevar; en el estado, «Responde MENÚ». |

Sobre el hallazgo 1 hay respaldo externo: un estudio de la Universidad Estatal de Ohio encontró que la comida fotografiada de cerca se percibe más fresca, más rica y con más ganas de comprarla ([resumen](https://news.osu.edu/node/13181)). Se leyó el resumen, no el estudio completo.

## Los doce de hoy

| Formato | Decisión propuesta | Por qué |
|---|---|---|
| La lotería | Se queda, con arreglos | Foto grande y se reconoce. Para antojitos y comedores. |
| La portada | Se queda, con arreglos | La mejor. El nombre cae encima del plato y el precio casi no se ve. |
| ¿Qué es? | Se queda, con arreglos | Solo en estado y solo si el platillo no es obvio. |
| El rótulo | Se rehace | Buena idea para comedores, comida chica. |
| La pizarra del día | Se rehace | El menú del día es lo más útil para un comedor. |
| Quedan pocas | Se rehace | Mensaje útil; color y redacción no. |
| La hora del antojo | Se rehace | La oferta sirve; el reloj tapa el plato. |
| La servilleta | Se rehace | La reseña vende; medio cartel queda vacío. |
| El duelo | Se rehace | Votar funciona; el diseño no. |
| La camioneta | Se quita | 5 % de comida, igual para todos. |
| El recibo | Se quita | 7 % de comida, broma que no aplica a casi nada. |
| La noticia | Se quita | Siempre el mismo titular. |

## Lo que se propone

Doce piezas, cada una con un motivo: En redondo, Ya está (menú de la hora), Dos palabras, La mordida, Mitad y mitad, Con limón, Primero el postre, Viernes, Sale del horno, Lo dijo un cliente, ¿Cuál va hoy? y Las fechas. Las ofertas por hora y «quedan pocas» salen con La mordida y Dos palabras.

Reglas que se conservan: no prometer lo que no se sabe, nada de comida hecha con IA para un platillo real y nada de descuentos inventados. La hora del horno, las porciones, la oferta y la reseña las escribe el dueño o salen de Leogin.

### Etapas

1. **Lo que más se nota, sin migración. Hecha (PR #330).** Quitar los tres; construir En redondo, Ya está, Dos palabras y La mordida, en publicación, estado y video; elegir por platillo y hora; frases editables; encuadre y corrección de la foto; logo y forma de pedir. `/antojo` mejora a la vez porque usa los mismos dibujos.
2. **Las otras ocho** y los arreglos a lotería, portada y ¿qué es? **Hecha (PR #331).**
3. **Avisos con foto** (premio, bienvenida, horario, pide sin llamar) y combos. **Hecha (PR #332).** El dueño decidió que el combo se cree en la carta con ese precio.

### Cómo quedó la etapa 1

- Quedan trece carteles: los nueve que se conservan y los cuatro nuevos. Lo guardado con uno retirado pasa al que lo reemplaza: camioneta → La mordida, recibo → En redondo, noticia → Dos palabras. Los que ya se compartieron siguen contando y mostrando su nombre.
- «Ya está» necesita dos platillos más para el menú, así que se propone solo cuando la carta los tiene. «¿Qué es?» ya no sale solo: lo escoge el dueño.
- El tipo de platillo sale de su nombre y, si no lo dice, de su sección. Si tampoco se sabe, se usan frases que valen para cualquiera.
- Las frases y el encuadre se guardan en el aparato, como los demás cambios de Atrae clientes.
- **Arreglado de paso:** el primer video de cada sesión salía congelado de dos a tres segundos, en cualquier formato, mientras el navegador arrancaba su grabadora.

### Cómo quedó la etapa 2

- **Quedan dieciocho carteles, y a cada platillo se le ofrecen los que le quedan.** Un capuchino no ve «Con limón» ni «Sale del horno». A cualquiera le salen más de diez; una prueba lo vigila.
- **Las ocho nuevas:** Mitad y mitad (con otro platillo de lo mismo), ¿Cuál va hoy? (cuatro platillos), Con limón, Primero el postre, Viernes, Sale del horno (la hora la pone el dueño), Las fechas (ocho del calendario de aquí y la quincena) y Lo dijo un cliente.
- **Lo que reemplazan:** El duelo → ¿Cuál va hoy?, La servilleta → Lo dijo un cliente, La pizarra → Ya está. Lo ya compartido sigue contando con su nombre.
- **Rehechos con los dibujos de la etapa 1:** Quedan pocas usa el de Dos palabras y en video cuenta hacia atrás hasta lo que de verdad queda. La hora del antojo usa el de La mordida.
- **Arreglos:** la lotería lleva precio; en la portada el nombre ya no cae sobre la comida y el precio se lee.
- **El rótulo se rehízo sin pasar por la maqueta:** toldo a rayas, nombre pintado y la foto a todo lo ancho. El dueño autorizó publicar las dos etapas el 26 de diciembre, sin comentarlo aparte.
- **Tu semana** propone Las fechas cuando una se acerca, Viernes los viernes y, para variar, Mitad y mitad o ¿Cuál va hoy?
- **Una reseña sale solo con el platillo del que habla.** Las cinco estrellas se dibujan solo si el texto es el que dejó el cliente, sin cambios.
- **La frase que nombra un día o una comida no se guarda:** «Mamá no cocina el 10 de mayo» mentiría en junio.
- **En `/antojo` no está ¿Cuál va hoy?**, porque pide la foto de cuatro platillos. Cada ejemplo enseña un platillo distinto.

### Un solo tamaño, 1080 × 1350 (26 de diciembre)

- **Por qué:** la publicación sirve para todo. Subida al estado de WhatsApp deja lugar abajo para escribir; el tamaño de estado llenaba la pantalla y lo tapaba.
- **Qué queda:** Publicación y Video. En un aviso, o si el navegador no hace video, no hay nada que escoger y el selector no sale. ¿Qué es? sale en los dos.
- **El video mide lo mismo:** 1080 × 1350 en la computadora y 768 × 960 en el teléfono, la misma forma con menos trabajo para grabar.
- **Comprobado:** las publicaciones no cambiaron ni un píxel (504 dibujos de los 18 carteles y 48 avisos, antes y después). Los 18 videos se grabaron en Chrome. En la lotería, las cartas tapaban lo escrito al entrar: ahora el texto espera.

### Cómo quedó la etapa 3

- **Los cuatro avisos llevan foto, en publicación y en video.** La etiqueta (premio), Hola (primera vez), El letrero (horario) y ¿Aló? (pide sin llamar). Cada uno queda junto al clásico de antes, que se conserva.
- **La foto sale sola y se cambia en «Editar».** El premio usa la suya. Los otros toman un platillo de los más pedidos, uno distinto cada aviso y comida antes que bebida. Sin fotos sale el clásico.
- **Nada que no se sepa:** el precio tachado sale solo si el premio es un platillo con precio; «Hola» dice que se entra con Google; si no hay domicilio no se promete ver por dónde va.
- **El combo es un cartel más del platillo.** Se escoge con qué va (hasta dos cosas) y se escribe el precio. «Poner en mi carta» lo crea en la sección de combos que ya tenga («Combos y familiares»), o en una nueva, y recién entonces se puede compartir.
- **El precio que se anuncia es el que se cobra.** No se deja poner un combo que cueste lo mismo o más que por separado, y tocar dos veces no crea dos. Pide permiso de Platillos y precios.
- **Si una parte pide escoger** (tamaño, término), el comensal lo escoge en el combo. Las opciones que cuestan más quedan sin marcar, para que el combo abra al precio del cartel.
- **«Tu semana»** propone el combo recién puesto. Una fecha que se acerca se anuncia siempre con un platillo, nunca con el premio.
- **Lo que no hace:** al vender un combo no se descuentan por separado las existencias de cada platillo.
- **Comprobado con la base de datos local:** un combo de tres cosas a Q89 (Q105 por separado) salió en la carta a Q89 y el pedido se cobró a Q89.00.
- **Arreglado de paso:** quien tenía permiso de Platillos y precios, sin el de Cupones, no podía activar la oferta por horas.

### Riesgos

- Las tres etapas se revisaron en navegador a 390 y 1280 px, claro y oscuro. Falta probarlas en un teléfono real y con un dueño.
- El tipo de platillo sale de su nombre. Si está mal escrito o es un nombre inventado, se ofrecen todos los carteles y escoge el dueño.
- Las piezas de la maqueta están hechas en HTML; en Leogin se dibujan en el teléfono (canvas). Usan recursos que ahí también existen, pero hay que volver a compararlas una por una.
- La corrección de luz tardó entre 63 y 194 ms en esta computadora con fotos de 700 px. No se midió en un teléfono económico.
- Una foto quemada por el flash no mejora con la corrección.
- Los carteles ya compartidos con un formato que se quite deben seguir contando sus pedidos.
