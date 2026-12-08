# Plan · Atrae clientes: que el comensal pida por Leogin

**Fecha:** 2026-12-07 · **Estado:** ✅ **CERRADO** (2026-12-07). Maqueta aprobada por el dueño; las cinco fases fusionadas en `main` con los PR #243, #245, #246, #248, #249 y #250 (cierre en el PR #250). La migración 215 va en producción antes del código. Lo que falta probar en aparatos reales pasó a [`CHECKLIST_CORRECCIONES.md`](../../registros/CHECKLIST_CORRECCIONES.md).
**Maqueta:** [`docs/diseno/MAQUETA_ATRAE_CLIENTES_2026-12-07.html`](../../diseno/MAQUETA_ATRAE_CLIENTES_2026-12-07.html)

## 1 · El problema

El restaurante ya tiene Leogin, su carta en línea, sus puntos y sus premios, pero sus clientes siguen pidiendo como siempre: escriben al WhatsApp («¿me manda el menú?»), llaman o piden por una app con comisión. El dueño no tiene tiempo ni diseñador para convencerlos, y un enlace suelto no convence a nadie.

**La idea:** Leogin hace de equipo de marketing del restaurante. Le entrega tres cosas:

1. **La pieza lista**, con sus datos reales: su premio, su platillo, sus puntos de bienvenida y su dirección.
2. **El texto para acompañarla**, listo para copiar.
3. **La prueba de que funcionó**: cuántos pedidos le trajo (fase 4).

Y de paso nos hace publicidad: cada pieza lleva un «hecho con leogin» discreto. Si cien restaurantes publican su estado una vez por semana, son cientos de clientes de cada uno viendo la marca, sin que paguemos anuncios.

## 2 · Quién la usa y cuántos toques

- **El dueño o el encargado, desde el teléfono**, un rato antes de abrir o en un momento tranquilo. Viene a una sola cosa: «dame algo para publicar hoy».
  - Hoy: no existe. Tendría que diseñarlo en Canva o publicar el enlace seco.
  - Propuesta: **3 toques**. Abre Atrae clientes (ya muestra la pieza de hoy) → «Compartir en WhatsApp» → elige «Mi estado».
- **El cajero**, sin hacer nada: el ticket y la tarjetita de la bolsa trabajan solos.
- **El comensal**, que ve el estado: **un toque** para responder «MENÚ». Un QR en un estado no sirve, porque nadie escanea su propia pantalla.

## 3 · Decisiones

| # | Decisión | Estado |
|---|---|---|
| D1 | Va en **todos los planes**, también En línea y Básico. Nos sirve a nosotros tanto como al restaurante | **Decidido por el dueño (2026-12-07)** |
| D2 | Cada pieza lleva la marca **«hecho con leogin»** (logo chico) en el pie. No compite con la marca del restaurante: va pequeña, en un tono de su misma paleta | **Decidido por el dueño (2026-12-07).** Propuesta: que no se pueda quitar |
| D3 | La sección **«Código QR» pasa a llamarse «Atrae clientes»**. No se crea otra sección: el QR es una de sus herramientas. La dirección `/admin/qr` se conserva | **Aprobado con la maqueta (2026-12-07)** |
| D4 | Tres usos: **Redes · Imprimir · Mensaje**. «Solo el código» pasa a ser la tercera opción de Imprimir, porque es para la imprenta. Se cambia la pantalla aprobada el 2026-11-17 | **Aprobado con la maqueta (2026-12-07)** |
| D5 | Solo se promete lo que está encendido (misma regla que `frasesDelCartel`). Sin Lealtad no hay piezas de puntos; sin pedidos en línea, la pieza invita a ver la carta | Regla, no se discute |
| D6 | «Invita a un amigo» (referidos) **se deja para después**: es una mecánica nueva con su propio riesgo de abuso | Propuesta |

## 4 · Las piezas

### 4.1 Redes: el estado del día (1080 × 1920)

Leogin elige la pieza de hoy y el dueño puede pedir **«Otra idea»**. La rotación evita que el estado se vuelva invisible:

| Pieza | Cuándo sale | Qué dice (datos reales) |
|---|---|---|
| **Tu premio** | Lealtad con premios activos | «Horchata gratis con 100 puntos». Barra de ejemplo «70 de 100 · te faltan 30» y la regla «cada Q10 = 1 punto» |
| **Platillo estrella** | Siempre que haya un platillo con foto | Foto, nombre, precio y «+4 puntos» si hay Lealtad. Se elige entre los más vendidos de la semana (o los destacados) |
| **Bienvenida** | Lealtad con puntos de bienvenida mayores que 0 | «50 puntos de regalo en tu primer pedido». Tres pasos: abre la carta, entra con Google, pide y suma |
| **Pide sin llamar** | Pedidos en línea encendidos, con o sin Lealtad | «Sin esperar a que contesten: mira fotos, elige y pide». Es la pieza del restaurante sin puntos |

Todas terminan igual: **«Responde MENÚ y te mandamos el enlace»** + la dirección legible (`rincon502.distleogin.com`) + «hecho con leogin».

La publicación de 1080 × 1350 que ya existe se conserva y gana la frase de puntos (4.2).

**Compartir:** en el teléfono, «Compartir» abre la hoja del sistema (`navigator.share` con el archivo), desde donde el dueño elige WhatsApp › Mi estado. En la PC, o si el teléfono no lo permite, «Descargar».

### 4.2 Imprimir

- **Cartel QR (el de hoy) con frase de puntos.** Si hay Lealtad con premios activos, se suma la frase **«Pide aquí y junta puntos»**, con un subtítulo opcional del premio o de la bienvenida. *(Idea rescatada.)*
- **Tarjetitas para la bolsa** (8 por hoja carta, para recortar). Sirven para los pedidos que entraron por teléfono, mostrador o una app con comisión. El frente dice «Tu próximo pedido, directo con nosotros: sin llamar y ganas puntos», con el QR y la dirección. Aquí sí funciona el QR: la tarjetita está en papel. Es la herramienta más directa para pasar clientes de una app con comisión a la carta propia. *(Idea rescatada.)* **Ojo:** algunas apps de reparto prohíben en su contrato el material que desvía clientes. Lo avisamos en la ayuda, sin prometer nada.
- **Solo el código** (lo de hoy, sin cambios).

### 4.3 Mensaje para WhatsApp

Un texto listo para copiar, que el dueño guarda **una vez** como respuesta rápida en WhatsApp Business (por ejemplo, con el atajo `/menu`). Responde al «¿me manda el menú?» y cambia la conversación: ya no parece que el restaurante no quiso atender por chat, sino que al cliente le conviene pedir por el enlace porque ahí gana algo. *(Idea rescatada; coincidía con la nuestra.)*

> ¡Hola! Aquí está nuestra carta con fotos y precios: rincon502.distleogin.com
> Si pides desde ahí juntas puntos: con 100 te llevas una horchata gratis 🎁 Y en tu primer pedido te regalamos 50.

Sale con los datos reales; sin Lealtad, se queda en la carta y el «pide sin llamar». El mensaje **no** lleva «hecho con leogin»: lo escribe el restaurante con su voz, y una firma de terceros lo haría parecer publicidad. La dirección ya dice distleogin.com.

La maqueta trae también una guía de dos pasos para guardarlo como respuesta rápida y para ponerlo de mensaje de bienvenida.

### 4.4 El ticket impreso

Al pie del comprobante, y solo si Lealtad está encendida *(idea rescatada, mejora la nuestra)*:

- **Venta sin cliente con puntos** (mostrador, teléfono): «Pidiendo en línea, esta compra te habría dado 24 puntos» + mini-QR + la dirección. Usa la aversión a la pérdida de la [estrategia de atracción](../../negocio/ESTRATEGIA_ATRACCION_2026-10-25.md) sin que el cajero tenga que explicar nada.
- **Cliente con puntos**: «Sumaste 24 puntos · llevas 94. Te faltan 6 para tu horchata».

Los puntos se calculan con la regla real (`earn_rate` por cada `earn_amount`). La impresora ya imprime QR nativo (`GS ( k`, `lib/escpos.ts`). Sin conexión, el hub no conoce los puntos: el pie se queda en la invitación sin cifra.

## 5 · Fases

| Fase | Qué | Migración |
|---|---|---|
| **1** ✅ | **Atrae clientes con Redes y Mensaje:** renombrar la sección; las cuatro piezas del estado del día; «Otra idea», compartir y descargar; frase de puntos en la publicación **y en el cartel**; marca «hecho con leogin» en el estado, la publicación y el cartel; mensaje para copiar con su guía; **«Solo el código» dentro de Imprimir (D4)**, porque las tres pestañas llegaron juntas. Reglas en `lib/atrae-clientes.ts`, dibujo en `lib/documents/estado-art.ts` y `marca-art.ts` | No |
| **2** ✅ | **Imprimir:** hoja de tarjetitas para la bolsa (PDF, 8 de 95 × 60 mm con código de 30 mm), con el aviso de que algunas apps de reparto lo prohíben. Texto en `textosDeBolsa` (`lib/atrae-clientes.ts`), medidas en `BOLSA` (`lib/qr-material.ts`), dibujo en `dibujarHojaBolsa` (`lib/documents/qr-art.ts`). La frase de puntos del cartel y «Solo el código» ya entraron en la fase 1 | No |
| **3** ✅ | **Ticket:** pie con puntos y mini-QR en el recibo de caja que imprime la PC principal (`lib/escpos.ts`; el agente solo imprime lo que arma el servidor, no hubo que tocarlo). Tres casos: venta del personal sin cuenta («Pidiendo en línea, esta compra te habría dado X puntos»), pedido en línea sin cuenta («Con tu cuenta de Google…») y cliente con cuenta («Sumas X · llevas Y. Te faltan Z»). Interruptor «Invitar a pedir en línea» en Mi PC (antes Impresión), guardado en `module_settings.loyalty.pieRecibo`. Reglas en `pieDeRecibo` (`lib/atrae-clientes.ts`), lectura en `lib/db/pie-recibo.ts`. El recibo que se imprime desde el navegador, sin PC principal, todavía no lo lleva | No |
| **4** ✅ | **Medir:** cada pieza lleva su origen en el enlace (`?o=estado` en el texto y el QR de Redes, `?o=bolsa` en el QR de las tarjetitas, `?o=ticket` en el QR del recibo, `?o=mensaje` en el mensaje); el cartel de la mesa y «Solo el código» no, porque ahí el cliente ya está. La carta lo guarda siete días en el aparato y lo quita de la dirección (`lib/origen-cliente.ts`); el checkout lo manda y el servidor lo escribe en `orders.origen` después de crear el pedido, sin fallar nunca el pedido (los de prueba no cuentan). Atrae clientes dice al pie de cada pestaña «12 pedidos llegaron por tu mensaje en los últimos 30 días»; Métricas suma «Lo que trajo Atrae clientes» con pedidos y ventas del periodo. En cero no se muestra nada. Solo el nombre de la pieza va en la dirección, nada de la persona. Lectura en `lib/db/origenes.ts` | **Sí: 215** (`orders.origen` con su candado). Se aplica ANTES de desplegar el código |
| **5** ✅ | **Recordatorio:** una tarjeta en Hoy («Hoy toca: tu premio», con la pieza real en miniatura) los días que nadie del restaurante ha compartido nada. Maqueta aprobada el 2026-12-07 (`docs/diseno/MAQUETA_ATRAE_CLIENTES_FASE5_2026-12-07.html`). En el teléfono va después del dinero, con «Compartir» y «Otra idea»; en la PC arriba de la columna derecha, con «Descargar». Se va al compartir o descargar (aquí, en Atrae clientes o el platillo estrella de Hoy) o con «Hoy no», y vuelve mañana en todos los aparatos: el día se guarda en `module_settings.atrae.listoEl` (`marcarAtraeListo`, `lib/actions/atrae-clientes.ts`). Nunca en la etapa de primeros pasos ni sin permiso de Atrae clientes. Componente `components/admin/hoy/hoy-toca.tsx`; los datos de las piezas salen de `lib/db/atrae.ts`, que comparten Hoy y Atrae clientes. Sin notificaciones push | No |
| 6 | Invita a un amigo | Después (D6) |

**La fase 4 es la que convence.** El dueño ve que sus estados le trajeron pedidos sin pagar comisión, y entiende para qué paga Leogin.

## 6 · Lo que no se hace (y por qué)

- **QR en el estado:** no se puede escanear desde el mismo teléfono. Va «Responde MENÚ» y la dirección escrita.
- **Editor libre de diseño (tipo Canva):** satura y el resultado empeora. Las piezas salen bien solas; el dueño solo elige.
- **Publicar automáticamente en el WhatsApp del restaurante:** la API de WhatsApp no publica estados, y no queremos pedir la cuenta del dueño.
- **Prometer puntos que no existen:** si Lealtad está apagada, no hay piezas de puntos (D5).

## 7 · Cómo se comprueba

- Cada pieza con nombres largos («Restaurante y Cafetería La Esquina de Doña Mercedes»), precios `Q9.00` y `Q1,250.00`, sin foto, sin logo, y en las 26 paletas (contraste del texto sobre el acento con `--brand-on-accent`).
- Probar en un teléfono real: compartir a Mi estado, y que la dirección se lea en el estado a tamaño real.
- Tarjetitas y cartel impresos al 100 %: el QR de la tarjetita se lee a 30 cm.
- Ticket en impresoras de 58 y 80 mm.
- Pantalla a 390 y 1280 px, en claro y oscuro, siguiendo `leogin-diseno` §11.
