# Atrae clientes que vende: doce formatos, video y carteles gratis

- **Fecha:** 23 de diciembre de 2026
- **Origen:** el dueño pidió que Atrae clientes ayude de verdad a vender, con más variedad y más creatividad, y que sirva también para atraer restaurantes a Leogin. Pidió dejar de lado el sistema visual de Leogin en los carteles: son del restaurante, no del panel.
- **Maqueta aprobada:** [MAQUETA_ATRAE_CLIENTES_QUE_VENDE_2026-12-23](../diseno/MAQUETA_ATRAE_CLIENTES_QUE_VENDE_2026-12-23.html)
- **Estado:** etapa 1 construida en `feat/atrae-doce-formatos`. Etapas 2 a 4, sin empezar.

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
4. **«La hora del antojo» no lleva enlace**: en la carta el precio sigue siendo el normal, así que esa oferta la cobra el restaurante.
5. **Las reseñas salen sin nombre** hasta que el dueño diga que tiene permiso.
6. **El video es del navegador.** Si no sabe grabar MP4, la opción no aparece. En el teléfono son dos toques («Preparar» y «Compartir») porque el permiso para abrir la hoja de compartir vence mientras se graba.
7. **En `/antojo` nada se sube.** La foto y los textos se quedan en el aparato. Sin foto propia se ve un ejemplo y no se descarga.

Por comprobar en teléfonos de verdad: grabar y compartir el video en Android y en iPhone, y que WhatsApp lo acepte en el estado.

## Etapa 2 · Saber qué vende (lleva migración)

Un enlace propio por cartel, para que Atrae clientes diga cuántas visitas y pedidos trajo cada uno.

## Etapa 3 · El cartel de la mañana, con motivo

La sugerencia de Hoy explica por qué: hace días que no se pide, ayer se acabó temprano, hoy es quincena. Un toque para compartir.

## Etapa 4 · Que el cliente traiga a otro

Pedido entre amigos y «Te invito un plato». Son funciones de la carta y se presentan con su propia maqueta.
