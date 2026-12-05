# «Todo Leogin» — video de presentación (borrador para aprobar)

**Fecha:** 5 de diciembre de 2026
**Estado:** el dueño lo aprobó para la portada (5 dic.) con música de librería (`good-vibe`) y **sin voz**; la voz humana con vidIQ queda para después. Está en la portada de la web en lugar del video de 50 s del 2 de diciembre (`plataforma/public/un-lugar/`).
**Para qué:** que quien entra a la web entienda, con solo verlo, **qué es Leogin y todo lo que abarca**, y que se quede hasta el final.

## Qué cambia frente a los anteriores

- **No es la v2 «Un día entero» ni los borradores de HyperFrames.** Esos eran diapositivas con el teléfono chico y mucho vacío.
- Se construye con el **mismo lenguaje de «Puntos»** (el que le gustó): titular que entra palabra por palabra con subrayado ondulado, teléfono en 3D que se mece, pantallas que *actúan* (con toques, sellos, contadores) y cambios de capítulo con causa (círculo que sale del aparato, barridos). Pero en horizontal (1920 × 1080, 30 fps), con 13 capítulos y tres tipos de aparato: teléfono, tableta y portátil.
- Cada capítulo cambia de **color de fondo** (carbón, coral, crema, verde, mostaza) y arriba lleva un contador discreto («03 · EL SALÓN» + puntos de avance), para que se note cuánto abarca sin saturar.
- Hay **gancho** (el caos de las 8:14 p. m.), una **pregunta/dolor en cada capítulo** y un cierre que repasa todo («Todo esto. Un solo lugar.») antes de la invitación.

## Escaleta (3:43)

| # | Capítulo | Seg. | Qué se dice (texto en pantalla) | Qué se ve |
|---|---|---|---|---|
| 0 | Gancho | 16 | «Cinco canales. Una libreta. *Cero control.*» → «Todo tu restaurante, *en un solo lugar.*» | Sábado 8:14 p. m.: ocho avisos se amontonan (WhatsApp, Instagram, mesa, caja…) hasta que se cortan; el coral irrumpe con el logo y las 9 áreas. |
| 1 | Tu marca | 17 | «Tu carta. Tu marca. *Tu propia app.*» · «Elige tu *estilo.*» · «Un QR en la mesa. *Cero* descargas.» | Ícono en el teléfono → carta; 8 estructuras × 26 paletas; escaneo del QR. |
| 2 | Pedidos | 24 | «Mesa, mostrador, para llevar o *a domicilio.*» · «Con *mapa*…» · «Y lo siguen *en vivo.*» · «Programa tu pedido…» · «O haz un *encargo*…» | Carrito, mapa con zona de reparto, seguimiento, pedido programado, galería de encargos. |
| 3 | El salón | 20 | «Tu mesero entra con su *PIN.*» · «Ve sus mesas…» · «Toma el pedido. *Sin papel.*» · «Divide la *cuenta.*» | Teclado de PIN, plano, toma del pedido con nota, cuenta dividida, aviso «Enviado a cocina». |
| 4 | La cocina | 15 | «La cocina lo ve *al instante.*» · «Cada estación imprime *lo suyo.*» · «…el mesero lo sabe.» | Tableta de cocina, tres tickets que se imprimen (cocina, barra, caja), aviso «Listo para llevar». |
| 5 | La caja | 9 | «Cobra como *paga* tu cliente.» · «Cuentas tú. Leogin *compara.*» | Cobro por método, corte a ciegas, sello «Cuadra». |
| 6 | Inventario | 17 | «Cada pedido *descuenta*…» · «Sabes cuánto *cuesta* cada plato.» · «Y cuánto *ganas.*» | Un pedido baja las existencias, receta con costo, margen. |
| 7 | Clientes | 24 | «El primer pedido no es *el último.*» · puntos · cupones · reseñas · «Tú ves quién es tu *mejor cliente.*» | Recompensas, sello de puntos, cupón, estrellas y reseña en Google, panel de clientes. |
| 8 | Reservas | 13 | «Reservas sin *libreta.*» · «Lista de espera *sin gritos.*» | Agenda del día, reserva nueva, lista de espera con «Avisar». |
| 9 | Tu negocio | 27 | «Abre y ya sabes *cómo vas.*» · «Descubre cuándo *se llena*…» · «Cada quien ve *lo suyo.*» · «…*tu año.*» · «Excel, PDF y *respaldo.*» | Portátil con las pantallas reales (Hoy, Analítica, Personal) y teléfono con «Tu año» y exportar. |
| 10 | Sin internet | 12 | «Se cae el internet. *El local sigue.*» · «Una PC principal que *imprime* y te cubre.» | Wifi que se corta, pantalla «La PC del local». |
| 11 | Sin comisión | 11 | «Cero comisión *por pedido.*» · «Pagas una *mensualidad fija.*» | Gran «0 %» y tres pastillas. |
| 12 | Cierre | 18 | «Todo esto. *Un solo lugar.*» → «Pruébalo *hoy mismo.*» | Las 23 funciones en pastillas; círculo crema con logo, `distleogin.com`, QR de la demo. |

## Sonido

**Versión 2 (música de librería).** La banda sintetizada de la primera entrega se reemplazó por una pista de las que ya están en el repo (`public/chat-infinito/musica/`: `happy-vibe`, `good-vibe`, `soul-beat`; se generaron tres mezclas y **el dueño eligió `good-vibe`**, volumen 0,7). La pista entra en el golpe que corta el gancho a coral, se alarga con un bucle cruzado de su cola (duran 150–185 s y el video 223 s), **se calla de verdad cuando se cae el internet** y baja al empezar el cierre. Encima van los **efectos hechos con código** (tic-tac y avisos del gancho, riser, golpe, toques, ticket que se imprime, campana de cocina, sello de caja), que siguen sincronizados con `plan.json`.

> **BLOQUEA LA PUBLICACIÓN hasta confirmar** (revisado el 5 dic.): el origen y la licencia de esas tres pistas no están anotados en el repo (parecen del catálogo de HyperFrames/HeyGen). Si el video va a la portada o a redes, conviene verificar que se pueden usar comercialmente.

La banda sintetizada anterior sigue disponible (`node scripts/todo-leogin/sonido.mjs` → `banda.wav`; copia en `banda-sintetica.wav`).

## Lo que es real y lo que es ilustración (a revisar antes de publicar)

- **Capturas reales de la app** (la demo Rincón 502 del stack local, grabadas con `scripts/todo-leogin/grabar.mjs`): PIN del equipo, carta y carrito del comensal, mapa y confirmación del domicilio, plano de mesas, cuenta dividida, pedido programado, reservas, lista de espera, ingredientes, inventario, platillo con receta y costo, cocina, caja, galería de encargos, cupones, encuestas, Hoy, Analítica, Personal, Tu año, Exportar, La PC del local.
- **Siguen dibujadas en código** (datos ficticios de Rincón 502): la portada de la marca («Tu carta, tu marca»), el hook del menú, Recompensas, el pedido con sello y el panel de clientes. La de recompensas real exige iniciar sesión como comensal con Google, algo que no se puede hacer en la demo local.
- **Sin precios** y «gratis» solo para el plan Básico (carta QR). Pie del cierre: «Las funciones y cantidades varían según el plan.»
- **No se muestra el asistente Leo** (su estado de publicación sigue por confirmar).
- «Sin internet» promete solo lo que dice la pantalla real: con una PC principal en el local, imprime y recibe pedidos por WiFi sin internet. **No** se sugiere que la carta pública o los domicilios sigan sin conexión.
- «Reservas»: lo que sale (agenda que calcula cuántos caben por hora, avisar al grupo) viene de los textos reales de la app; falta confirmar el tono exacto de «Avisar».

## Versión vertical (9:16)

Se construyó **nativa**, no recortada: la composición `TodoLeoginV` (1080×1920) usa los mismos capítulos, el mismo `plan.json` y el mismo audio, así que las dos versiones duran igual y se mezclan con el mismo WAV. En vertical el titular va arriba, las notas y pastillas en una franja intermedia y el aparato (teléfono, tableta o portátil) abajo. Recortar el 16:9 dejaba los textos y el aparato partidos. La portada ya elige `horizontal.mp4` o `vertical.mp4` según la orientación de la pantalla.

## Cómo se genera

```powershell
cd promo-video
SOLO_EFECTOS=1 node scripts/todo-leogin/sonido.mjs     # public/todo-leogin/efectos.wav
node scripts/todo-leogin/mezclar.mjs good-vibe 0.7     # out/todo-leogin/audio-good-vibe.wav (música + efectos)
# Capturas reales (stack local levantado, `next start -p 3000`):
node scripts/todo-leogin/semilla.mjs                   # ingredientes, receta, reservas y espera en la demo local
node scripts/todo-leogin/grabar.mjs                    # public/todo-leogin/capturas/r-*.png
npx remotion studio                                    # composiciones «TodoLeogin» y «TodoLeoginV»
# Render SIEMPRE mudo (con <Audio> de un WAV largo falla) y se mezcla con ffmpeg:
npx remotion render src/index.ts TodoLeogin out/todo-leogin/mudo.mp4 --codec=h264 --crf=18 --timeout=240000 --concurrency=4
npx remotion render src/index.ts TodoLeoginV out/todo-leogin/mudo-v.mp4 --codec=h264 --crf=18 --timeout=240000 --concurrency=4
ffmpeg -i out/todo-leogin/mudo.mp4 -i out/todo-leogin/audio-good-vibe.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest out/todo-leogin/leogin-todo-leogin.mp4
ffmpeg -i out/todo-leogin/mudo-v.mp4 -i out/todo-leogin/audio-good-vibe.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest out/todo-leogin/leogin-todo-leogin-vertical.mp4
```

Código: `promo-video/src/todo-leogin/` (`plan.json` = tiempos; `capitulos.tsx` = los 13 capítulos; `pantallas.tsx` = pantallas dibujadas; `dispositivos.tsx` = teléfono, tableta y portátil en 3D; `base.tsx` = disposición horizontal/vertical).

## Falta

1. **Voz humana con vidIQ.** El conector de vidIQ aún no está autorizado en esta sesión (se autoriza con `/mcp`); no se ha verificado qué voces ofrece. Cuando esté, se escribe el texto por tramo ajustado a `plan.json`, se genera la voz y se mezcla con la música (bajándola al hablar).
2. Verificar origen y licencia de las tres pistas de música antes de publicar.

## En la portada

`plataforma/public/un-lugar/` (la ruta que ya usa `components/landing-intro.tsx`) lleva ahora este video: `horizontal.mp4` (1280×720, 14 MB) y `vertical.mp4` (720×1280, 13 MB) con la música, más `portada.jpg`, `portada-cuadrada.jpg` y los bucles `bucle.webm` / `bucle-cuadrado.webm` (el reloj 8:14 y los avisos que se acumulan). Se generan con `node scripts/todo-leogin/web.mjs <carpeta>` a partir de los dos MP4 de `out/todo-leogin/`. La tarjeta dice «Qué es Leogin · 3 min 43 s».

Al reemplazarlo se pierde la **voz de marca** del video de 50 s (`es-MX-DaliaNeural`): este va solo con música. Si la voz de vidIQ no convence, queda la opción de volver a esa.

## Licencia de la música (revisada el 5 de diciembre)

Las pistas `good-vibe`, `happy-vibe` y `soul-beat` no traen metadatos ni documento de licencia, y el repo no registra de dónde se bajaron (parecen del catálogo de música de HeyGen/HyperFrames). Los [Términos de HeyGen](https://www.heygen.com/terms) no tratan su biblioteca de música: solo dicen que el uso comercial del material generado es para planes de pago y que el plan gratis es personal y no comercial. **Sin la licencia de la pista, no se debe publicar con ella.** Opciones: confirmar la licencia en la cuenta donde se bajó, cambiar a una pista con licencia conocida, o usar la banda sintetizada por código del propio proyecto (`public/todo-leogin/banda-sintetica.wav`, sin problema de derechos). Hasta decidirlo, el PR de la portada **no debe fusionarse**.
