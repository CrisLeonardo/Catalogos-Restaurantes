# Plan · Atrae clientes que dé ganas de usar, y premios con foto

**Fecha:** 2026-12-08 · **Estado:** 🚧 maqueta aprobada por el dueño (2026-12-08); fases 1 y 2 hechas (rama `feat/premios-con-foto`), fases 3 a 5 hechas (rama `feat/atrae-galeria`). Quedan las ideas I1–I4 (§3.3), cada una con maqueta propia.
**Maqueta:** [`docs/diseno/MAQUETA_ATRAE_Y_PUNTOS_2026-12-08.html`](../diseno/MAQUETA_ATRAE_Y_PUNTOS_2026-12-08.html)
**Antecedente:** [`PLAN_ATRAE_CLIENTES_2026-12-07.md`](../archivo/planes-cerrados/PLAN_ATRAE_CLIENTES_2026-12-07.md) (fusionado en `main`, 3d4425af, v0.49.0).

## 1 · Qué dijo el dueño

> Atrae clientes es muy simple, sale al azar, solo salen 2 imágenes y está horrible. El restaurante debería elegir qué publicar y editar las imágenes de forma sencilla.
> En puntos, a un premio no se le puede poner imagen, o debería poder elegirse uno de los platillos ya agregados.

## 2 · Revisión de lo que hay (2026-12-08)

### 2.1 En producción

- **El código de Atrae clientes ya está en producción.** Render despliega cada fusión a `main` (`render.yaml`, `autoDeploy: true`), y el código de la fase 4 (`leogin:origen:`) ya aparece en la carta pública de `rincon502.distleogin.com`. La memoria lo daba como «sin desplegar»: estaba desactualizada.
- **Migración 215 (`orders.origen`): no se pudo comprobar desde aquí.** El script `plataforma/supabase/aplicar_pendientes_208_a_215.sql` sigue sin commitear en la copia principal. Si no se aplicó, los pedidos se crean igual, pero no se guarda su origen y «X pedidos llegaron por…» nunca aparece. Se comprueba con `verificar_migraciones.sql`.
- Siguen pendientes las pruebas en aparatos reales de [`CHECKLIST_CORRECCIONES.md`](../registros/CHECKLIST_CORRECCIONES.md): compartir en el teléfono, QR impreso a 30 cm y térmicas de 58 y 80 mm.

### 2.2 Por qué se siente pobre (Atrae clientes › Redes)

| # | Hallazgo | Dónde |
|---|---|---|
| A1 | Solo hay 4 tipos de pieza, y cada uno sale una sola vez. «Platillo estrella» es **un** platillo: el más pedido, o el primero con foto | `piezasValidas`, `leerPlatillo` (`lib/atrae-clientes.ts`, `lib/db/atrae.ts`) |
| A2 | Sin premio activo, o con Lealtad apagada, solo quedan **2** piezas: platillo y «Pide sin llamar». Por eso el dueño ve solo dos | `hayPuntos` |
| A3 | En el teléfono no se ve la lista de ideas (`soloPc`): solo «Otra idea», que avanza a ciegas | `qr-display.tsx` |
| A4 | No se puede editar nada: ni texto, ni foto, ni color, ni estilo. Todas las piezas tienen el mismo diseño: foto o color liso con texto abajo | `estado-art.ts` |
| A5 | «Publicación» (4:5) no usa la pieza elegida: siempre es la tarjeta del QR con una de tres frases | `dibujarTarjeta` |

El plan anterior descartó a propósito el editor («tipo Canva satura»). El dueño ahora pide edición **sencilla**. Esta propuesta la limita a 5 cosas: frase, título, foto, estilo y color, y no deja tocar el pie (marca y dirección).

### 2.3 Premios (Puntos › Recompensas)

| # | Hallazgo | Dónde |
|---|---|---|
| P1 | Un premio que no es un platillo **no puede llevar foto**: no hay campo para subirla | `HojaPremio` (`loyalty-panel.tsx`) |
| P2 | Sí se puede elegir un platillo, pero de una lista de nombres sin foto, y no se ve que eso le pone la imagen | `Elegir` en `HojaPremio` |
| P3 | Al elegir el platillo **se copia** su foto en `image_url`. Si después cambia la foto en la carta, el premio sigue con la vieja. Si cambias de platillo, se queda la foto del primero | `elegirPlatillo` |
| P4 | La lista de premios es solo texto: no hay miniatura ni se sabe cuántas veces se canjeó cada uno | `loyalty-panel.tsx` |
| P5 | Sin premios, el programa no sirve (y Atrae clientes pierde sus piezas de puntos), pero el vacío solo dice «Crear el primero» | `EmptyState` |
| P6 | No hay puntos sugeridos: el dueño adivina cuánto cobrar | — |
| P7 | El orden en la carta (`sort_order`) existe en la tabla, pero no se puede cambiar desde el panel | — |

## 3 · Propuesta

### 3.1 Atrae clientes › Redes (maqueta §1–3)

1. **Galería en lugar de azar.** Todas las piezas a la vista en cuadrícula (3 columnas en el teléfono y 5 en la PC), con filtros **Todas · Platillos · Premios · Avisos** y su cuenta. La sugerencia de Leogin se queda como etiqueta «Hoy» en una de ellas, pero el dueño elige.
2. **Muchas más piezas, con sus datos reales:**
   - una por **cada platillo activo**, el que el dueño quiera dar a conocer y no solo el más pedido (aclaración del dueño, 2026-12-08). Los que tienen foto van primero, ordenados por los más pedidos de la semana; los que no tienen foto salen con el estilo «Color liso», y se les puede poner una desde el editor;
   - una por **cada premio activo**;
   - avisos: «Pide sin llamar», «Bienvenida» (si hay puntos de regalo), **«Hoy abrimos de … a …»** (del horario de atención; si no hay horario, no sale) y **«Nuevo en la carta»** (platillos creados en los últimos 14 días).
   - Se mantiene la regla de no prometer lo que está apagado.
3. **Pieza abierta:** se ve grande, con «Compartir» (acción principal), «Editar» y «Descargar». Estado y Publicación valen para **cualquier** pieza: la publicación 4:5 deja de ser solo la tarjeta del QR.
4. **Editar (hoja en el teléfono, columna en la PC):** frase de arriba, título, estilo (**Foto completa · Color liso · Foto en tarjeta**), 5 colores (el de la marca y 4 que combinan), foto (de la carta o del teléfono), y los interruptores «Mostrar precio» y «Mostrar puntos». Con «Restablecer» vuelve al original. El pie («Responde MENÚ», la dirección y «hecho con leogin») no se edita.
5. **Hoy toca** abre la galería con su pieza ya elegida.

### 3.2 Puntos › Premios (maqueta §4–6)

1. **Premio nuevo en dos caminos:** «Un platillo de tu carta» (cuadrícula con fotos y buscador) u «Otra cosa» (nombre y foto propia, con el `ImageUpload` que ya usan los platillos).
2. **Foto viva:** si el premio es un platillo y no tiene foto propia, usa la del platillo en cada lectura (`image_url` vacío). La carta del comensal ya hace ese respaldo. «Otra foto» la reemplaza solo para el premio. Arregla P3.
3. **Puntos sugeridos** según el precio y la regla del restaurante, con «Usar», y la frase «tu cliente gasta Qx».
4. **Así lo verá tu cliente:** una vista previa pequeña dentro de la hoja.
5. **Lista con miniatura**, el gasto que equivale y cuántos canjes lleva cada premio. *(Ordenarlos a mano se quitó al construir: la carta los ordena por puntos, del más barato al más caro, así que el orden manual no se vería.)*
6. **Resumen arriba:** canjes este mes, clientes con puntos y cuántos ya pueden canjear. Sin cifras en cero.
7. **Sin premios:** se proponen 3 platillos baratos y muy pedidos, con puntos sugeridos, y se crean con «Crear los tres». También está «Prefiero armarlo yo».

### 3.3 Otras formas de que los clientes pidan por Leogin (pedido del dueño, 2026-12-08)

Lo que ya existe (estados, cartel, tarjetitas, recibo y mensaje) depende de que el cliente vea algo. Estas ideas llegan a él en el momento justo, y casi todas usan los puntos, que son el gancho:

| # | Idea | Cuándo llega | Por qué funciona |
|---|---|---|---|
| I1 | **«Mandarle la carta por WhatsApp»** en un pedido por teléfono o de mostrador que tiene número: un botón abre WhatsApp con el mensaje y el enlace (`?o=mensaje`), y con los puntos que se habría ganado | Justo al terminar la llamada | Convierte al cliente que más cuesta atender (el del teléfono) sin que el cajero explique nada |
| I2 | **«Te extrañamos»**: en Clientes, la lista de quienes no piden desde hace 30 días o más, cada uno con un mensaje listo que trae **su saldo real** («Tienes 80 puntos: te faltan 20 para tu horchata»). Se envía uno por uno desde WhatsApp | Cuando el dueño tiene un rato | Los puntos que el cliente ya tiene son la mejor razón para volver, y nadie se los recuerda |
| I3 | **«Pon tu enlace donde te buscan»**: una guía de tres casillas para el botón «Pedir» de Google Maps (perfil de empresa), la biografía de Instagram y el botón de Facebook | Una vez | Ahí busca la gente que todavía no conoce el restaurante; cada enlace lleva su origen para medir |
| I4 | **«Invita a un amigo»** (referidos, el D6 del plan anterior): los dos ganan puntos cuando el amigo hace su primer pedido | Siempre | Es lo que más crece, pero tiene riesgo de abuso; va con límite por cliente |

I1 e I2 son las que más rinden por lo que cuestan, y no necesitan migración. Se proponen como fases 6 y 7, cuando el dueño apruebe sus maquetas.

## 4 · Decisiones para el dueño

| # | Pregunta | Propuesta |
|---|---|---|
| D1 | ¿Dónde se guarda lo editado de una pieza? | **En el teléfono** (hasta «Restablecer»). No hace falta migración ni guardar fotos ajenas a la carta. Si luego se quiere compartir entre aparatos, se pasa a `module_settings` |
| D2 | La foto «del teléfono» en una pieza, ¿se sube al servidor? | **No**: solo se usa para dibujar esa imagen en el aparato |
| D3 | ¿Se quita «Otra idea»? | Sí: la galería la reemplaza |
| D4 | ¿Los puntos vencen? | **No en este plan.** Es un cambio de reglas con clientes reales, así que va aparte |
| D5 | Premios sugeridos: ¿qué tan baratos? | Platillos de hasta el 25 % del ticket promedio, entre los 10 más pedidos de 30 días |

## 5 · Fases (ninguna necesita migración)

| Fase | Qué | Archivos principales |
|---|---|---|
| 1 ✅ | Premios: los dos caminos, foto propia, foto viva, puntos sugeridos, vista previa, lista con miniaturas y canjes. Reglas en `lib/lealtad-premios.ts`. De paso: el resumen contaba solo `REDEEM` (descuento a mano) y nunca `REDEEM_REWARD` (premios de la carta), y `saveReward` no comprobaba que el platillo fuera del restaurante | `loyalty-panel.tsx`, `lib/actions/loyalty.ts`, `lib/db/loyalty.ts` |
| 2 ✅ | Premios: resumen arriba (canjes en 30 días sin anulados, clientes con puntos, ya pueden canjear) y «Empieza con estos tres» | ídem |
| 3 ✅ | Atrae: catálogo de piezas (una por platillo, premio y aviso, más «Hoy abrimos…» el día que abre) y la galería con filtros, en el teléfono y la PC. Sin «Otra idea»: Leogin marca la de hoy y el dueño elige | `lib/atrae-clientes.ts`, `lib/db/atrae.ts`, `qr/atrae-redes.tsx` |
| 4 ✅ | Atrae: tres estilos de dibujo, colores, publicación 4:5 de cualquier pieza (la tarjeta del QR sale de Redes) | `lib/documents/estado-art.ts` |
| 5 ✅ | Atrae: editor sencillo, guardado en el aparato, foto del teléfono (no se sube); «Hoy toca» sale como se editó y «Más ideas» abre la galería con esa pieza | `qr/atrae-redes.tsx`, `hoy/hoy-toca.tsx`, `qr/page.tsx` |

Primero van los premios, porque las piezas de premio de Atrae clientes dependen de que tengan foto.

## 6 · Cómo se comprueba

- Restaurante con 0, 1 y 40 platillos con foto; sin Lealtad; con Lealtad sin premios; nombres largos; `Q9.00` y `Q1,250.00`.
- Teléfono a 390 px y PC a 1280 px, en claro y oscuro; compartir en un teléfono real.
- Un premio de platillo cambia de foto cuando cambia la del platillo en la carta.
- `typecheck`, `lint`, `vitest` (incluye `atrae-clientes.test.ts` y `type-scale.test.ts`).
