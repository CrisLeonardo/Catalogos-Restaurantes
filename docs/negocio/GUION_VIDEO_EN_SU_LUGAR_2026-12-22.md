# «En su lugar»: nuevo video de presentación de Leogin

**Fecha:** 22 de diciembre de 2026 · **Estado:** aprobado por el dueño (imagen, voz y música). Reemplaza a «Todo Leogin» en la portada de la web y en `/video`.

> **Desde el 23 de diciembre, en la web va la versión ágil con página y app (1:57).** Las secciones de abajo describen la original de 2:04; lo que cambió está en [Versión ágil con página y app](#versión-ágil-con-página-y-app-23-de-diciembre).

**Archivo para ver:** `Documents/Leogin-Contenido/en-proceso/en-su-lugar/video/Leogin_En-su-lugar_con-voz-y-musica.mp4` · **Maestro:** `en-su-lugar_v4.mp4`, en la misma carpeta (sin voz: `en-su-lugar_v2.mp4`).

## La idea, en una línea

> En tu cocina hay una regla: **cada cosa en su lugar.** Leogin es esa misma regla para el resto de tu negocio.

Todo el que tiene un restaurante ya cree en esa regla. No hay que convencerlo de nada nuevo: solo mostrarle que su negocio, fuera de la cocina, no la cumple.

## Por qué este es distinto a los anteriores

| Lo de antes | Este |
|---|---|
| Caricatura, muñecos 3D o tipografía sobre fondo plano | Fotografía de producto: madera, acero, comida y luz de ventana, con cámara de cine |
| La pantalla de Leogin aparece poco o dibujada | Las pantallas son **capturas reales** de la app actual, sobre aparatos físicos |
| Una lista de funciones | Una sola frase que se repite y cambia: «X, en Y» |
| El final es el logotipo | El final cierra lo que se abrió al principio |

## El mecanismo del guion

Todas las líneas tienen la misma forma: **[cosa], en [lugar]**. Al principio todo está en el lugar equivocado; con Leogin, cada cosa llega al suyo. La línea que abre la herida la cierra:

- Antes: «Y tú… **en todas partes.**»
- Al final: «Y tú… **en casa.**» (unas llaves caen en su cuenco, junto a la puerta)

## Escaleta

| # | Tramo | En pantalla | Se ve |
|---|---|---|---|
| 1 | La regla | En tu cocina hay una regla. / Cada cosa en su lugar. | Verduras, tabla, cuencos: la cocina lista antes de abrir |
| 2 | El problema | ¿Y en tu negocio? / Los pedidos, en el teléfono. / Las cuentas, en una libreta. / El inventario, en tu cabeza. / Y tú… en todas partes. | La misma barra, de noche, con todo encima |
| 3 | El giro | leogin | La impresora saca una comanda coral con la marca; todo se ordena solo |
| 4 | Las funciones | Tu carta, en su teléfono. / El pedido, en la cocina. / Cada mesa, en el plano. / La cuenta, en partes iguales. / El domicilio, en tus manos. (Tus repartidores · 0 % de comisión) / La caja, en orden. / La bodega, en números. / Los clientes, de vuelta. / Las reservas, en la agenda. / Tu equipo, en lo suyo. / Tus números, en tu bolsillo. / ¿Se fue el internet? Tu negocio, en marcha. (Con Leogin Escritorio en tu PC) | Aparatos reales con pantallas reales, cada uno en su mundo |
| 5 | Todo lo demás | (cada objeto con su nombre) | Las 31 herramientas sobre una placa; la cámara sube y se descubre que forman el logotipo |
| 6 | El cierre | Y tú… en casa. | Las llaves caen en su cuenco |
| 7 | Firma | leogin · Cada cosa en su lugar. · distleogin.com · Pruébalo 14 días gratis, sin tarjeta. · O escríbenos por WhatsApp. | La comanda del logotipo, con luz de ventana, y un QR que abre la web |

## Cuidados

- Precios y funciones, según `plataforma/src/lib/plans.ts` al 22-dic-2026: Gratis Q0, Emprendedor Q99, Estándar Q149, Premium Q299; 14 días de prueba sin tarjeta; 0 % de comisión por venta.
- El domicilio siempre es **con los repartidores del restaurante**.
- «Sin internet» va junto a Leogin Escritorio en la PC del local.
- No se mencionan Proveedores ni factura electrónica (siguen en pausa).
- No se cuentan diseños ni paletas. Las cifras en pantalla son de ejemplo (Rincón 502, restaurante ficticio).

## Tiempos y guion de voz

Duración: 2:04 · 1920×1080 · 24 cuadros por segundo · pulso de 120 BPM (12 cuadros por tiempo; todos los cortes caen en tiempo). La firma se alargó 1,5 s para que el cierre hablado (web y WhatsApp) respire.

**Voz elegida: «Cristian – Neutral, Warm, Confident»** (`F1SMDtOTbvqlHI6wVNVa`), modelo `eleven_v4`. El dueño pidió no usar por fuerza la suya, sino la más adecuada. Se probaron siete voces con las mismas frases (Cristian, JC, ElAlejo72, Marto, Kate, Antonio y el clon «Leonardo (yo)»). Quedó Cristian porque habla con acento guatemalteco, es cálido sin sonar a locutor y fue quien más separó el cansancio del alivio. Reserva: «Marto» (`ojGau167OE7nUATM1xDa`).

Cerca del micrófono, sin tono de anuncio. Las pausas son parte del guion. `[softly]` hace que esta voz susurre sin tono: se usa `[low voice]`.

| Entra | Voz | Etiqueta usada |
|---|---|---|
| 0:00,6 | En tu cocina hay una regla. | `[calm, natural, close]` |
| 0:05,4 | Cada cosa… en su lugar. | `[warmly]` |
| 0:10,5 | ¿Y en tu negocio? | `[curious, low voice]` |
| 0:12,9 | Los pedidos, en el teléfono. | `[tired]` |
| 0:15,9 | Las cuentas, en una libreta. | `[tired]` |
| 0:18,5 | El inventario… en tu cabeza. | `[sighs]` el suspiro va antes del texto |
| 0:22,2 | Y tú… en TODAS partes. | `[weary, tense]` termina antes del silencio (0:26,3) |
| 0:26,5 | *(sin voz: la impresora)* | |
| 0:34,6 | La misma regla… para TODO tu negocio. | `[relieved, warmly]` |
| 0:39,8 | Tu carta, en su teléfono. | `[relaxed, conversational, low voice]` |
| 0:44,0 | El pedido, en la cocina. | |
| 0:49,0 | Cada mesa… en el plano. | |
| 0:53,0 | La cuenta, en partes iguales. | `[quietly amused]` |
| 0:57,5 | El domicilio, en tus manos. | `[warmly, low voice, sincere]` |
| 1:00,0 | Tus repartidores. Cero comisión. | |
| 1:02,5 | La caja… en orden. | `[satisfied, relaxed, low voice]` |
| 1:07,5 | La bodega, en números. | |
| 1:12,0 | Los clientes… de vuelta. | `[warmly, low voice]` |
| 1:16,5 | Las reservas, en la agenda. | `[relaxed, conversational]` |
| 1:20,5 | Tu equipo, en lo suyo. | |
| 1:25,5 | Tus números… en tu bolsillo. | `[quietly proud, low voice]` |
| 1:31,0 | ¿Se fue el internet? | `[curious, low voice]` justo después del apagón |
| 1:32,6 | Tu negocio, en marcha. | `[calm, confident, low voice]` con Leogin Escritorio en la PC del local |
| 1:36,2 | Todo lo que mueve tu restaurante… | `[slowly, with quiet wonder]` |
| 1:46,9 | …en su lugar. | `[warmly, satisfied]` al descubrirse el logotipo |
| 1:52,0 | Y tú… en casa. | `[tender, low voice, close]` |
| 1:55,6 | Leogin. Cada cosa en su lugar. | `[warmly, smiling]` |
| 1:59,0 | Pruébalo gratis en distleogin punto com. O escríbenos por WhatsApp. | `[friendly, inviting]` |

La mezcla la hace `promo-video/opus/lugar/voz.py`: corta cada toma, la nivela, la pone en su segundo y baja la música y los efectos hasta que la voz sobresalga unos 9 dB. Al publicar hay que activar la etiqueta de contenido con IA de cada plataforma.

## Música

Grabada con ElevenLabs Music (`eleven_music_v2_5`), 120 BPM, Re mayor: marimba, piano de fieltro, contrabajo, escobillas y cuerdas. Se pidieron tres pistas y se eligió `a2` (`musica/tomas/a2.mp3`); `b1` queda de reserva.

| Video | Qué hace la música |
|---|---|
| 0:00 | Motivo de marimba, con los golpes de la cocina |
| 0:10 | El motivo se apaga, como tras una puerta; el bajo desciende medio tono por escena |
| 0:19–0:26,5 | Las cuerdas suben y se cortan en seco |
| 0:26,5 | Silencio, la impresora y notas sueltas |
| 0:31,5 | Vuelve el motivo mientras todo se ordena |
| 0:37,5 | Entra el ritmo completo y corre sin empalmes; las cuerdas llegan en 1:09,5 |
| 1:30,75 | Apagón: la música se corta. Regresa en 1:31,75, seis compases más adelante, en el clímax |
| 1:46,4 | Acorde del logotipo; la última nota cae con las llaves (1:50) |
| 1:55 | Firma con el motivo de la cocina; remate después de «WhatsApp» |

El encaje está en `promo-video/opus/lugar/musica.json` y lo arma `musica.py`; se conservan pocos tramos de la pista guía (0:26,5–0:31,6, 1:47–1:50,5 y 1:51–1:55).

**Licencia:** según los términos de música de ElevenLabs (9 de octubre de 2026), el plan Starter permite uso comercial en línea y fuera de línea, sin atribución, **excepto cine, televisión, radio y videojuegos**, y no permite subir la música a plataformas de streaming. Está marcado «solo para uso individual»: si Leogin se inscribe como empresa, conviene confirmarlo con ElevenLabs. Fuente: <https://elevenlabs.io/music-terms>.

## En la web

`plataforma/public/en-su-lugar-agil/`, que usan la sección de video de la portada (`components/propuesta/video-presentacion.tsx`) y el enlace para compartir `distleogin.com/video` (`lib/seo/portada-metadata.ts`).

| Archivo | Para qué |
|---|---|
| `horizontal.mp4` | 1080p, 24 MB: PC y tableta |
| `telefono.mp4` | 720p, 17 MB: teléfono (el video es 16:9 en todos; no hay versión vertical) |
| `portada.jpg` | Imagen quieta en PC. Deja libre el centro para el botón |
| `portada-cuadrada.jpg` | Imagen quieta en el teléfono, sin letras: el botón cae bajo la L |
| `compartir.jpg` | 1200 × 630, la que enseña WhatsApp al compartir `/video` |
| `bucle.webm`, `bucle-cuadrado.webm` | Vista previa sin sonido de 9 s: el recorrido por la placa hasta el logotipo |

Las tres imágenes son la escena de la placa con la cámara corrida: `python src/cola.py +portada +portadac` en `Leogin-Contenido/en-proceso/en-su-lugar/` y `node render-lugar.mjs portada <carpeta>` en `promo-video/opus/`. Un video nuevo va en una **carpeta nueva**: el navegador guarda 31 días las imágenes optimizadas.

## Versión ágil con página y app (23 de diciembre)

La pidió el dueño: un poco más rápida, sin que se note, y con más énfasis en que el restaurante tiene **su propia página y su propia app**. Dura 1:57 (3264 cuadros a 28 por segundo).

**Dos escenas nuevas**, entre «La cuenta, en partes iguales» y «El domicilio, en tus manos»:

| Entra | En pantalla | Voz («Cristian») |
|---|---|---|
| 0:48,9 | **Tu propia página, con tu nombre.** · rincon502.distleogin.com. Se escribe la dirección, abre la carta y se desliza | Tu propia página… con tu nombre. |
| 0:52,3 | **Tu propia app, sin descargar nada.** · Tus clientes piden a domicilio desde su casa. El ícono del restaurante, su app, el carrito | Tu propia app… sin descargar nada. Y te piden a domicilio, desde su casa. |

- **«Sin descargar nada» no es opcional.** A los restaurantes no les gusta que sus clientes tengan que descargar cosas. Por eso tampoco se enseña el aviso real de la carta, que tiene un botón «Instalar».
- **Cómo se aceleró.** La imagen se compone a 24 cuadros y se muestra a 28: no se pierde ni se inventa ninguno. La música sube de 120 a 140 BPM sin cambiar de tono, los efectos suenan a su velocidad natural y la voz va solo un 6 % más rápida, con pausas más cortas.
- **Archivo:** `Leogin_En-su-lugar_agil_con-web-y-app.mp4`, junto al original. Existe otra sin las escenas nuevas (`Leogin_En-su-lugar_agil.mp4`, 1:48).
- **Para rehacerla:** `VAR=w`, con `lugar/agil.py` y `lugar/montaje-agil.sh`, desde `promo-video/opus/`.

| Capítulo | Empieza |
|---|---|
| La regla que ya usas en tu cocina | 0:00 |
| Carta, cocina, mesas y cuenta | 0:32 |
| Tu página, tu app y domicilio | 0:48 |
| Caja, inventario y clientes | 1:02 |
| Equipo, números y Leogin Escritorio | 1:17 |
| Todo Leogin de un vistazo | 1:30 |

## Cómo se hizo

- Escenas en 3D con Blender 5.3 (Cycles) y modelos, luces y texturas de Poly Haven (licencia CC0, uso comercial libre).
- Pantallas: capturas reales de la app, tomadas en la base local de ejemplo, colocadas sobre los aparatos con el mismo desenfoque de lente que la escena.
- Montaje, letras, color y grano: `promo-video/opus/lugar/` (`render-lugar.mjs`). Pista guía: `promo-video/opus/lugar/pista.py`. Voz y mezcla: `promo-video/opus/lugar/voz.py`. Música: `promo-video/opus/lugar/musica.py`. Para rehacer una toma y volver a unir: `bash lugar/montaje.sh f3` y `bash lugar/montaje.sh union salida.mp4`, desde `promo-video/opus/`.
- Escenas, texturas y tomas pesadas: `Leogin-Contenido/en-proceso/en-su-lugar/` (fuera del repo).
- Los dos QR en pantalla (mesa y cierre) llevan a `https://distleogin.com`; se comprobó módulo por módulo (`lugar/qr-comprueba.mjs`).
