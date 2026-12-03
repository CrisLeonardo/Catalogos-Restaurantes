# Guion del video «Tu restaurante, con su propia app» (41,4 s la versión A)

**Fecha:** 3 de diciembre de 2026
**Estado:** el dueño eligió la versión A (2026-12-03), sumó el domicilio y **decidió dejarla sin voz**: ninguna voz sintética le sonó humana (se probaron Dalia, nueve candidatas de edge-tts y la 4 pulida). El archivo final es `leogin-app-propia-A-sin-voz.mp4`. No está en la portada ni publicado
**Código:** [`promo-video/src/app-propia/`](../../promo-video/src/app-propia/) · sonido: [`promo-video/scripts/app-propia/`](../../promo-video/scripts/app-propia/)
**Punto de partida:** se ignoraron los guiones e ideas anteriores. Este video nace de las dos referencias del dueño y del producto real.

## Qué se quiere decir

Lo que Leogin tiene y los demás POS no: **el menú digital es la app del restaurante**. Se entra por QR, por Google o por un link en redes; y el comensal puede guardarla en su pantalla de inicio **con el logo y el nombre del restaurante**, sin pasar por ninguna tienda de apps. Todo se comprobó en el código:

| Afirmación del video | Dónde está en el producto |
|---|---|
| Ícono y nombre propios en el celular del comensal | `app/manifest.ts` y `app/api/icon/[slug]` (manifest dinámico por restaurante) |
| Te encuentran en Google | `lib/seo/restaurant-jsonld.ts` (restaurante, horario, carta y precios) |
| Entran con QR | QR por mesa y link estable |
| El pedido cae en la cocina | pedidos en línea (planes de pago; el Básico es solo carta) |
| Menú QR gratis para siempre | `PRECIOS_VIGENTES.md`: Básico Q0, hasta 150 productos, marca propia |

La pantalla de Google del video es un dibujo de lo que esos datos permiten, sin logos de terceros. La comisión de «hasta 25 %» es la cifra que ya usa el video de presentación aprobado.

## Qué se tomó de cada referencia

**Reel visual (el de las tarjetas de sellos, fondo azul):**
- Texto enorme a la izquierda que entra **palabra por palabra** con desenfoque; una palabra clave en color con subrayado ondulado.
- **Un objeto 3D** (teléfono) presente desde el cuadro 0 y que cambia de pantalla; nunca hay una pantalla vacía.
- **Una idea cada 2–2,5 s**, un solo mensaje por plano.
- Etiqueta de público arriba («Cafés · panaderías · heladerías» → aquí «Restaurantes · cafeterías · comedores»).
- Fondo de color fuerte y **giro a crema** en el cierre, con la dirección escribiéndose en una barra y un ✓.

**Reel informativo (guion de 30 s: engancha, palabras sencillas, termina con pregunta):**
- La primera frase promete algo concreto y desconocido.
- Frases cortas, vocabulario de calle, una frase por plano.
- El cierre da una acción única (la dirección), no una lista.

> Los dos archivos adjuntos venían con los nombres cambiados: «como crear un hook bueno» es el de las tarjetas de sellos y «ejemplo visual 1» es el del personaje 3D que explica el guion de 30 s. El de personaje 3D no se replicó (es animación 3D generada); se tomó su fórmula de guion. Si el que querías clonar era ese, dímelo.

## Ganchos (primeros 3,3–3,6 s)

| | Texto | Imagen | Por qué engancha |
|---|---|---|---|
| **A (recomendado)** | «Esta app no está en ninguna tienda.» | pantalla de inicio; un ícono nuevo aparece con ondas | curiosidad: ¿qué app? la respuesta es el producto |
| **B** | «Tus clientes no van a descargar tu app.» | tienda de apps que se descarga y se tacha | afirmación contraintuitiva que el dueño reconoce como cierta |
| **C** | «Las apps de delivery se quedan con el 25 % de cada pedido.» | un pedido de Q100 al que le muerden el 25 %, y abajo «Tu propia app: Q100» | dinero y pérdida: el motivo más fuerte para un dueño |

Las tres versiones comparten el cuerpo; solo cambian el gancho, el pivote y qué se salta (B no repite «nadie descarga»; C no repite la comisión). Conviene probarlas **como tres publicaciones** y quedarse con la de mayor retención a 3 s.

## Plano a plano (versión A)

| Tiempo | Texto | Pantalla |
|---|---|---|
| 0,0–3,3 | Esta app / no está en / **ninguna tienda.** | ícono de Rincón 502 aparece entre las apps |
| 3,3–5,9 | Es el **menú** / de un restaurante. | toque al ícono → se abre el menú real |
| 5,9–8,3 | Nadie descarga / una app / para pedir / una pizza. | tienda de apps: «Obtener» → ✕ |
| 8,3–10,2 | Aquí **no hace falta.** | el menú, al instante |
| 10,2–12,5 | Entran / con un **QR.** | cámara lee el QR de la mesa y abre el link |
| 12,5–14,8 | Te encuentran / en **Google.** | búsqueda → resultado con horario y precios |
| 14,8–17,1 | O con un link / en tus **redes.** | biografía con el link; toque |
| 17,1–19,6 | Y si les gusta, / la guardan / en su **celular.** | hoja «Añadir a inicio» |
| 19,6–23,6 | Con tu logo. / Tu nombre. / **Tu app.** | el ícono aterrizó en su pantalla de inicio |
| 23,6–27,6 | Piden sin descargar nada. / Y cae directo en tu **cocina.** | carrito → «Pedido enviado» → comanda «Mesa 4» |
| 27,6–31,9 | ¿A **domicilio?** También. Con mapa y seguimiento. | marca su casa en el mapa dentro de la zona de reparto → seguimiento hasta «En camino» |
| 31,9–35,3 | Sin comisión / **por pedido.** | Q100 con −25 % frente a Q100 completos |
| 35,3–41,4 | Tu restaurante merece su **propia app.** → logo, `distleogin.com` ✓, «Crea tu menú **gratis.**» | cierre crema |

Letra pequeña del cierre: «Menú con QR gratis para siempre · Pedidos en línea con planes de pago». No hay precios ni prueba gratis, igual que en las demás series.

## Decisiones

- Sin zoom sobre las pantallas de Leogin (regla del dueño); el teléfono solo se mueve y gira.
- El menú de las capturas es el **real** de `rincon502.distleogin.com`, tomado de la página pública sin hacer pedidos.
- Música y efectos sintetizados con código, sin material de terceros.
- **Dos versiones de A:** con voz y sin voz. La voz es la oficial de marca (`es-MX-DaliaNeural`, ver `voz-marca.json`); la música baja mientras habla. El texto en pantalla ya lleva todo el mensaje, así que la versión con voz se entiende también sin sonido. Conviene publicar la de voz y comparar retención contra la muda.
- **Domicilio (plan En línea):** mapa con zona de reparto, referencias y pago contra entrega, y seguimiento «Recibido → Aceptado → En preparación → En camino → Entregado». Las pantallas se dibujan en código con el estilo claro del menú, porque las capturas locales de domicilio son de tema oscuro. B y C todavía no incluyen domicilio ni voz.
- Pendiente: probar con el teléfono real que «Añadir a inicio» deje el ícono del restaurante (el código lo prevé; no se verificó en un aparato).

## Cómo se reproduce

```bash
cd promo-video
node scripts/app-propia/capturar.mjs   # menú real + ícono → public/app-propia/
node scripts/app-propia/qr.mjs         # QR hacia el menú
python scripts/app-propia/voz.py       # frases de la voz → public/app-propia/voz/ y src/app-propia/voz-A.json
node scripts/app-propia/sonido.mjs     # banda-A/B/C.wav
npx remotion render AppPropia-A out/app-propia/leogin-app-propia-A-con-voz.mp4 --crf=18
npx remotion render AppPropia-A-sin-voz out/app-propia/leogin-app-propia-A-sin-voz.mp4 --crf=18   # B y C: AppPropia-B, AppPropia-C
```

---

## Característica · Programa de lealtad (2026-12-03)

Video de 30,6 s para la serie de Destacados de Instagram. **Gancho elegido por el dueño: el 4, «Tus clientes comen una vez… y no vuelven»** (primero pensó en el 5, pero era el 4; «Premia con comida, no con descuentos» pasó a ser el segundo tramo). La razón: un restaurante quiere que sus clientes vuelvan, y el gancho debe vender al dueño. Sin voz, con música y efectos sintetizados. Texto y teléfono dentro de la zona segura de Instagram (de y=250 a y=1670). La etiqueta de la serie **no lleva número**; el nombre en el producto es «Programa de lealtad» (panel del dueño: «Lealtad»; pestaña del comensal: «Puntos»).

| Tramo | Texto | Pantalla |
|---|---|---|
| Gancho (3,6 s) | Tus clientes comen / una vez… y / *no vuelven.* | Campana de puerta; un local lleno entra de golpe, cae el sello «SOLO 1 visita» y todos se apagan |
| Premia (3,6 s) | Premia con *comida,* / no con / descuentos. | Recompensas, «−20 %» tachado, se toca «Canjear» |
| Pivote (3,0 s) | Un descuento / se olvida. / *Un premio no.* | Carrito con el premio a Q0.00 |
| Gana (3,4 s) | Cada pedido / suma / *puntos.* | Pedido enviado, sello «+26» |
| Sin tarjeta (3,6 s) | Sin tarjeta. / Sin descargar / *nada.* | La tarjeta de cartón cae; «Continuar con Google» |
| Vuelven (3,8 s) | Y los puntos / los traen / *de vuelta.* | 20 clientes que se encienden (respuesta al gancho) |
| Dueño (3,6 s) | Tú ves quién / es tu / *mejor cliente.* | Panel de Lealtad del dueño |
| Cierre (6,0 s) | Haz que tus clientes *vuelvan.* → «Activa los *puntos.*» | Crema, etiqueta «Característica · Programa de lealtad», distleogin.com, «Módulo de puntos desde el plan Estándar · incluido en Premium» |

Notas: el cierre **no dice «gratis»** (la lealtad es un módulo de pago). Las pantallas de lealtad están dibujadas con los textos y el estilo de la app real porque la demo de producción no tiene recompensas; nombres y cifras son de ejemplo.

Archivos: `promo-video/src/puntos/` (`Puntos.tsx`, `pantallas.tsx`, `tiempos.json`), sonido en `promo-video/scripts/puntos/sonido.mjs`.

```powershell
cd promo-video
node scripts/puntos/sonido.mjs
npx remotion render Puntos out/puntos/leogin-caracteristica-puntos.mp4 --crf=20
```

### Gancho reforzado y piezas para Destacados (2026-12-03)

El dueño sintió que al gancho «le faltaba algo». Diagnóstico: arrancaba con 24 íconos blancos casi quietos, sin comida ni personas, sin sonido propio y con tres clientes que «se quedaban» (contradecía «no vuelven»). Cambios: la multitud entra de golpe en los primeros 0,4 s con una campana de puerta, cae un sello «SOLO 1 visita» con golpe, y todos se apagan (ya no quedan 3). Lo que **no** se puede generar y sí subiría la atención: una toma real (mesa vacía, mano con el teléfono, un plato) o una voz humana.

- **Video 1 para Destacados:** composición `AppPropia-A-destacados` (`seguro: true`): texto desde y=290, teléfono al 80 %, etiqueta superior omitida, letra de 4 líneas a 92 px y letra chica del cierre subida a y=1480. Salida: `out/app-propia/leogin-app-propia-A-destacados.mp4` (sin voz).
- **Portadas** (`src/destacados/Portada.tsx`, composiciones `Portada-app`, `Portada-lealtad`, `Portada-leogin`): 1080×1920, dibujo dentro del círculo central que recorta Instagram. Salida: `out/destacados/portadas/portada-*.png`.

```powershell
cd promo-video
npx remotion render AppPropia-A-destacados out/app-propia/leogin-app-propia-A-destacados.mp4 --crf=20
npx remotion still Portada-app out/destacados/portadas/portada-app.png --frame=0
```
