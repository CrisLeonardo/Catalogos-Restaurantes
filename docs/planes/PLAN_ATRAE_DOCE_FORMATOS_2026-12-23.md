# Atrae clientes que vende: doce formatos, video y carteles gratis

- **Fecha:** 23 de diciembre de 2026
- **Origen:** el dueño pidió que Atrae clientes ayude de verdad a vender, con más variedad y más creatividad, y que sirva también para atraer restaurantes a Leogin. Pidió dejar de lado el sistema visual de Leogin en los carteles: son del restaurante, no del panel.
- **Maqueta aprobada:** [MAQUETA_ATRAE_CLIENTES_QUE_VENDE_2026-12-23](../diseno/MAQUETA_ATRAE_CLIENTES_QUE_VENDE_2026-12-23.html)
- **Estado:** etapa 1 fusionada (#313, `46c50760`). Etapas 2 y 3 construidas en `feat/atrae-que-vende`, con la migración 221. Etapa 4: maqueta por aprobar, [MAQUETA_ATRAE_ENTRE_AMIGOS_2026-12-23](../diseno/MAQUETA_ATRAE_ENTRE_AMIGOS_2026-12-23.html).

## Etapa 1 · Doce formatos, video y `/antojo` (sin migraciones)

| Pieza | Dónde vive |
|---|---|
| Reglas: qué formato sale, qué le falta, qué dice | `plataforma/src/lib/formatos-atrae.ts` |
| Dibujo de los doce, en 1080 × 1920 y 1080 × 1350 | `plataforma/src/lib/documents/formatos-art.ts` |
| Letras de los carteles | `plataforma/src/lib/documents/formatos-letras.ts` |
| Movimiento y grabación | `plataforma/src/lib/documents/formatos-video.ts`, `components/formatos/use-video-formato.ts` |
| Panel (Atrae clientes y Hoy) | `components/admin/qr/`, `components/admin/hoy/hoy-toca.tsx` |
| Página gratis | `app/antojo/`, `components/antojo/` |

Decisiones:

1. **Sale uno distinto cada día** entre los siete que no piden nada. Gana lo que elija el dueño. Quien ya había cambiado su cartel con el editor lo conserva.
2. **Ninguno promete lo que no se sabe.** Los cinco que piden un dato no se comparten sin él. Nada de «últimas unidades» inventadas ni comida hecha con IA.
3. **Lo que se contesta para hoy no se guarda** (cuántas quedan, la oferta, la reseña). El formato, la frase y los otros platillos sí, en ese aparato.
4. **«La hora del antojo» no lleva enlace** si la cobra el restaurante, porque en la carta el precio sigue siendo el normal. Desde la etapa 2 también se puede activar para que se cobre sola.
5. **Las reseñas salen sin nombre** hasta que el dueño diga que tiene permiso.
6. **El video es del navegador.** Si no sabe grabar MP4, la opción no aparece. En el teléfono son dos toques («Preparar» y «Compartir») porque el permiso para abrir la hoja de compartir vence mientras se graba.
7. **En `/antojo` nada se sube.** La foto y los textos se quedan en el aparato. Sin foto propia se ve un ejemplo y no se descarga.

Por comprobar en teléfonos de verdad: grabar y compartir el video en Android y en iPhone, y que WhatsApp lo acepte en el estado.

## Etapa 2 · Saber qué vende (lleva migración)

Migración `221_carteles_que_venden.sql`: **antes del despliegue y después de la 220**. Si falta, los carteles se comparten igual, sin cuenta ni oferta.

| Pieza | Dónde vive |
|---|---|
| Código del cartel, oferta por horas, qué formato funciona (reglas puras) | `plataforma/src/lib/cartel.ts` |
| Lo que lee el servidor | `plataforma/src/lib/db/carteles.ts` |
| Registrar, activar y quitar la oferta, contar la visita | `plataforma/src/lib/actions/carteles.ts` |
| Precio que se cobra | `verifyAndPriceItems` en `plataforma/src/lib/actions/orders.ts` |
| Precio que se ve en la carta | `components/menu/use-oferta-cartel.ts` |
| Pantalla del dueño | `components/admin/qr/que-vendio.tsx`, `use-publicar.ts`, `datos-formato.tsx` |

Decisiones:

1. **El código nace en el teléfono del dueño** (seis letras, sin 0, 1, i, l ni o) para que «Compartir» abra al momento. Si no hay señal, el cartel se anota después.
2. **Un cartel cuenta cada aparato una sola vez**, y el pedido que llegue en los siete días siguientes es suyo.
3. **El precio lo decide el servidor.** La oferta vale solo para ese platillo, por ese enlace y entre esas horas. Nunca sube un precio.
4. **Diez minutos de gracia** al terminar, solo para quien ya la tenía en pantalla. Después, el carrito vuelve al precio normal y lo dice antes de enviar.
5. **No vale desde el QR de una mesa**: ahí todos ven el mismo precio.
6. **Un combo cuyo precio sale de sus partes no la acepta**, porque rebajar el precio base mentiría.
7. **Activarla pide permiso de Menú o de Cupones**, además de Atrae clientes, y queda en la actividad del restaurante.
8. **«Es el que más pedidos te trae» necesita tres pedidos y ningún empate.** Los quetzales los ve quien puede ver Métricas.

## Etapa 3 · El cartel de la mañana, con motivo

La sugerencia de Hoy explica por qué y se comparte con un toque; «Otra idea» pasa a la siguiente (hasta seis). En Redes, «Tu semana» trae siete carteles sin repetir platillo, motivo ni formato mientras haya de dónde. Reglas en `plataforma/src/lib/ideas-atrae.ts`.

Motivos, todos de datos del propio restaurante:

- Ayer se acabó y a qué hora, o su inventario marca que quedan 8 porciones o menos (solo para hoy).
- El platillo que ese día se pide más que ningún otro.
- Dos horas en las que casi no entran pedidos: propone la oferta y pide el precio. Necesita diez días con ventas.
- Uno que se pedía y lleva seis días o más sin pedirse.
- Lo nuevo en la carta, lo que escribió un cliente con cinco estrellas y el formato que mejor le funciona.
- Una fecha de Guatemala a dos días o menos, o la quincena.

Si no hay datos suficientes, no se afirma nada de sus ventas.

## Etapa 4 · Que el cliente traiga a otro

Pedido entre amigos y «Te invito un plato». Son funciones de la carta y se presentan con su propia maqueta: no se construyen sin que el dueño la apruebe.
