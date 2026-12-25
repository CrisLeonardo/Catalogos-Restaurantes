# Leogin (distleogin.com): correcciones de diciembre 2026

> **Para Claude Code.** Backlog de una revisión externa hecha el 22 dic 2026 sobre producción. Complementa a `LEOGIN_AUDITORIA_PARA_CLAUDE_CODE.md` (28 nov 2026) y no lo reemplaza. Los ID de este archivo empiezan con `D12-` para no chocar con los anteriores.

## Prompt para arrancar

Copia esto en Claude Code, dentro del repo:

```text
Lee LEOGIN_CORRECCIONES_DIC_2026.md completo antes de tocar código.
Trabaja en una rama nueva y en este orden: P0, luego P1, luego P2.
Para cada ID: ubica el código real, confirma que el problema sigue ahí,
corrígelo, agrega la prueba que se pide y márcalo en la tabla de estado.
No inventes datos legales, clientes ni cifras: donde diga TODO(leonardo), pregúntame.
No implementes la sección 5 (decisiones pendientes) ni despliegues a producción sin mi aprobación.
Empieza por darme el plan y la lista de archivos que vas a tocar en los P0.
```

---

## 0. Reglas

1. **No cambies precios, nombres de planes ni qué incluye cada plan.** Aquí solo se corrigen textos y enlaces que contradicen lo ya publicado en `/planes`.
2. **No inventes nada**: ni razón social, NIT, clientes, testimonios o cifras. Usa `TODO(leonardo)` y pregunta.
3. **No renombres los códigos internos de plan** (`BASICO`, `EN_LINEA`, `ESTANDAR`, `PREMIUM`). Solo cambian los textos visibles.
4. Las rutas y textos citados son los que se ven en el navegador. Busca en el repo el archivo que corresponde.
5. Si un punto ya está corregido o no se reproduce, anótalo en la tabla de estado y sigue.

### Alcance de la revisión

| Revisado | No revisado |
|---|---|
| Landing, `/planes`, `/registro` (solo la primera pantalla), `/login`, `/descargas`, `/terminos`, `/privacidad`, demo de la carta y demo de mesas | Panel del dueño, checkout real, impresión, modo sin internet, app de Windows instalada |

Las demos se probaron en Chromium con ventana de 500 px de ancho, no en un teléfono físico.

### Estado

| ID | Prioridad | Tema | Estado |
|---|---|---|---|
| D12-01 | P0 | La demo de mesas termina vendiendo Premium | ☑ 22 dic: `planDeLaDemo` e `invitacionDemo`. Prueba que recorre la demo |
| D12-02 | P0 | La landing contradice a `/planes` | ☑ 22 dic: `lib/planes-comparativa.ts`. El código coincide con `/planes` en las 8 filas |
| D12-03 | P0 | "Pedir de nuevo" falla sin avisar | ☑ 22 dic: `lib/menu/pedir-de-nuevo.ts`. También fallaba en las cartas reales |
| D12-04 | P1 | Pedido #128 fantasma en la demo | ☑ 22 dic: `lib/demo-en-curso.ts`. No hay pedido hasta que el visitante lo envía |
| D12-05 | P1 | La modalidad elegida no llega a cocina | ☑ 22 dic: `lugarDelPedido`. Una prueba por modalidad; el caso `mesas` abre en Mesa 4 |
| D12-06 | P1 | El aviso de demo tapa las categorías | ☑ 22 dic: el aviso publica su alto en `--m-aviso`. En PC también tapaba el riel y «Tu pedido» |
| D12-07 | P1 | La demo no muestra opciones de platillo | ☑ 23 dic: `supabase/actualizar_opciones_demo_rincon502.sql` aplicado en producción con aprobación de Leonardo y comprobado en la demo publicada |
| D12-08 | P1 | El registro no menciona los 14 días gratis | ☑ 22 dic: `signup-wizard.tsx` |
| D12-09 | P1 | Aclarar que Leogin no emite factura FEL | ☑ 22 dic: `PREGUNTA_FEL`, la misma en la portada, `/planes` y Leo. El recibo dice «Este recibo no es una factura» |
| D12-10 | P1 | Términos y privacidad desactualizados | ◐ 22 dic: «Gratis», días de gracia (los del código, 10 si no se cambian), facturas y guarda de compilación. Faltan los datos de Leonardo: responsable, NIT, dirección, reembolsos, IVA y correo de dominio |
| D12-11 | P1 | Etiqueta "Más popular" sin respaldo | ☑ 22 dic: «Más completo»; «Popular» quitado de Lealtad, también en el panel |
| D12-12 | P2 | Pantalla final vacía en la demo de mesas | ☑ 22 dic: `resumenDeMesa`, con los platillos y la división del visitante, y ayuda por WhatsApp |
| D12-13 | P2 | Datos de ejemplo que no cuadran | ☑ 22 dic: `lib/ejemplos-rincon502.ts`. #129 suma Q103 en todas partes; papas a 80 puntos. También #133 sumaba Q189 y son Q201 |
| D12-14 | P2 | "Todo" mezcla las categorías | ☑ 22 dic: no era intencional (NC-03 de octubre). Categorías con título y sección «Favoritos» de 2 a 4 platillos, en todas las cartas Clásicas; se quita apagando «Favoritos como tarjeta destacada» |
| D12-15 | P2 | La demo salta la entrega y el pago | ☑ 22 dic: `entregaDemo` y `envioDemo`. Va en la misma hoja; el envío se suma en cocina y en Pedidos |

---

## 1. P0: corregir primero

### D12-01 · La demo de mesas termina vendiendo Premium

- **Dónde:** `demo.distleogin.com/?caso=mesas`, pantalla final.
- **Pasos:** landing → tarjeta "Tengo mesas y meseros" (Estándar, Q149/mes) → "Probar la demo de mesas" → completar los 6 pasos.
- **Actual:** el botón final dice **"Empezar con Premium · Q299 / mes"** y enlaza a `/registro?plan=PREMIUM&caso=mesas`.
- **Por qué importa:** el visitante entró por Q149 y al final ve el doble. Además, la vista de carta del mismo caso (`?caso=mesas&vista=carta`) sí dice "Empezar con Estándar".
- **Esperado:** botón **"Probar Estándar 14 días gratis"** → `/registro?plan=ESTANDAR&caso=mesas`. Debajo, en texto secundario: "Q149 / mes después. Sin tarjeta."
- **Criterios:**
  - [x] Todos los CTA de `?caso=mesas` apuntan a `plan=ESTANDAR`.
  - [x] El plan y el precio salen de la fuente única de D12-02, no de un texto fijo.
  - [x] Hay una prueba que recorre la demo y valida el `href` final.

### D12-02 · La landing contradice a `/planes`

- **Dónde:** landing, sección "Todo lo que hace por ti" (`#incluye`), sus cuatro pestañas; sección "Tus clientes vuelven solos" (`#fidelidad`); bloque de Leogin Escritorio; `/descargas`.
- **Actual:**

| Función | Lo que dice la landing | Lo que dice la comparativa de `/planes` |
|---|---|---|
| Mesas, meseros y llamar al mesero | Plan Premium | Panel de mesero, plano y llamado desde **Estándar** (10 mesas). Emprendedor ya trae 5 mesas |
| Mostrador, llevar y domicilio | Plan Estándar | Desde **Emprendedor** |
| Encargos con galería y cupo | Plan Estándar | Desde **Emprendedor** |
| Cupones y promociones (aparece 2 veces) | Desde Estándar | Desde **Emprendedor**; reglas avanzadas en Premium |
| Caja y cortes de turno | Plan Estándar | Desde **Emprendedor** |
| Existencias por platillo | Desde Estándar | Desde **Emprendedor** |
| Acceso propio con permisos por trabajo | Plan Premium | Desde **Estándar** (3 usuarios); ilimitados en Premium |
| Leogin Escritorio | "Incluido" y "Gratis, incluido en tu cuenta" | Desde **Estándar**; no incluido en Gratis ni Emprendedor |

- **Por qué importa:** la fila de mesas le dice a la mayoría de restaurantes con meseros que necesitan pagar Q299 cuando les basta Q149.
- **Antes de corregir:** compara ambas versiones con los permisos que el código aplica de verdad por plan. Se asume que `/planes` es la correcta. **Si el código no coincide con `/planes`, detente y pregunta a Leonardo.**
- **Esperado:** una sola fuente de datos de planes (nombre, precio, límites y plan mínimo por función) que consuman la landing, `/planes`, `/descargas`, las demos y la pantalla de suscripción.
- **Textos propuestos:**
  - Etiquetas siempre con la misma forma: `Gratis`, `Desde Emprendedor`, `Desde Estándar`, `Premium`.
  - Escritorio en la landing: "Incluido desde Estándar · Instalador liviano (~10 MB) · Sin permisos de administrador."
  - Escritorio en `/descargas`: indicar de forma visible que se incluye desde Estándar.
- **Criterios:**
  - [x] Ninguna etiqueta de plan está escrita a mano en los componentes de marketing.
  - [x] Una prueba compara el plan mínimo mostrado en la landing con el de `/planes` para cada función.
  - [x] Las 8 filas de la tabla quedan iguales en ambos lugares.

### D12-03 · "Pedir de nuevo" falla sin avisar

- **Dónde:** demo de la carta → Pedidos → Pedidos anteriores.
- **Actual:**
  - Pedido **#114** (Clásica Smash, Papas de la casa, Cold Brew): al tocar el botón no ocurre nada ni aparece mensaje.
  - Pedido **#97** (2× Doble Bacon, 1× Aros crujientes): el carrito abre solo con 2× Doble Bacon. Los aros desaparecen sin aviso.
- **Causa probable (por confirmar):** esos platillos no existen en la carta de Rincón 502 y se descartan en silencio.
- **Revisa también producción:** si la carta real usa la misma lógica, un cliente que repita un pedido con un platillo agotado o eliminado recibiría menos comida de la que cree.
- **Esperado:**
  1. Todos disponibles: se agregan y abre el carrito.
  2. Algunos no disponibles: se agregan los demás y se muestra "Ya no está disponible: Aros crujientes. Agregamos el resto."
  3. Ninguno disponible: "Estos platillos ya no están en la carta" con el botón "Ver la carta".
  4. Se usa el precio actual, no el del pedido anterior.
- **Criterios:**
  - [x] Los pedidos de ejemplo de la demo usan platillos que existen en su carta.
  - [x] Hay pruebas para los cuatro casos.
  - [x] El aviso se anuncia a lectores de pantalla (`role="status"`).

---

## 2. P1: demos

### D12-04 · Pedido #128 fantasma

- **Actual:** al abrir la demo por primera vez aparece "Recibido · #128 · Confirmando…", aunque el visitante no ha pedido nada. Al enviar un pedido de prueba propio (2× Doble Bacon, Q136), Pedidos sigue mostrando solo el #128 de Q139.
- **Esperado:** en la primera visita no hay pedido en curso. Al enviar el pedido de prueba, ese mismo pedido aparece en la barra y en Pedidos, con sus platillos y su total. "Simular avance de cocina" actúa sobre él.
- **Criterios:**
  - [x] Sesión nueva: sin barra de seguimiento.
  - [x] El total y los platillos enviados coinciden con los que muestra Pedidos.

### D12-05 · La modalidad elegida no llega a cocina

- **Actual:** con "A domicilio" seleccionado, la pantalla "¡Así le llegó a la cocina!" muestra **"Mesa 4"**. Además, `?caso=mesas&vista=carta` abre en "A domicilio".
- **Esperado:** la comanda muestra la modalidad elegida ("A domicilio", "Para llevar" o "Mesa 4"). El caso `mesas` abre en "En mesa · Mesa 4".
- **Criterio:** [x] Una prueba por modalidad compara lo elegido con lo mostrado en cocina.

### D12-06 · El aviso de demo tapa las categorías

- **Actual:** al bajar en la carta, la barra fija de categorías queda debajo del aviso superior y se ve cortada a la mitad (ventana de 500 px, aviso de unos 36 px de alto).
- **Esperado:** la barra se fija debajo del aviso. Usa el alto real del aviso (variable CSS), no un número fijo, y respeta `env(safe-area-inset-top)`.
- **Criterios:**
  - [x] Barra completa y tocable a 360, 390, 430 y 500 px, con y sin aviso.
  - [x] En las cartas reales, que no llevan aviso, no queda un hueco arriba.

### D12-07 · La demo no muestra opciones de platillo

- **Actual:** "Malteada varios sabores" dice "sabor a elección", pero no deja elegir sabor. Las pizzas llevan el tamaño en el nombre: "Margarita (mediana)".
- **Contexto:** la auditoría de noviembre confirmó que el panel sí maneja variantes y extras. Es solo un problema de datos de la demo.
- **Esperado:** cargar opciones en la demo para que se vea la función:
  - Malteada: sabor obligatorio (chocolate, fresa, vainilla).
  - Una pizza: tamaño, con la mediana en su precio actual.
  - Rincón Clásica: extras opcionales y "sin cebolla".
- **Criterios:**
  - [x] No se puede agregar la malteada sin elegir sabor.
  - [x] La opción elegida aparece en el carrito y en la comanda de cocina.

---

## 3. P1: registro, confianza y textos legales

### D12-08 · El registro no menciona los 14 días gratis

- **Dónde:** `/registro?plan=ESTANDAR&caso=mesas` (y los demás planes de pago).
- **Actual:** "Plan elegido: **Estándar · Q149 / mes**. Lo confirmas antes de crear tu restaurante." No recuerda la prueba gratis, que es la promesa que trajo al visitante.
- **Esperado:** "Plan elegido: **Estándar**. 14 días gratis, sin tarjeta; después Q149 / mes." Al pie del formulario: "¿Necesitas ayuda? Escríbenos por WhatsApp", con el número ya configurado.
- **Criterios:**
  - [x] Visible en los tres planes de pago y ausente en Gratis.
  - [x] El enlace de WhatsApp indica en el mensaje que la persona viene del registro.

### D12-09 · Aclarar que Leogin no emite factura FEL

- **Contexto:** Leonardo decidió no implementar FEL. El sitio no lo menciona, y es una pregunta previsible de cualquier restaurante en Guatemala.
- **Esperado:** una pregunta nueva en la landing y en `/planes`:

> **¿Leogin emite factura electrónica (FEL)?**
> No. Leogin lleva tus pedidos, tu caja y tus ventas, y tú sigues facturando con el sistema que ya usas. El recibo que imprime Leogin es un comprobante interno, no una factura.

- **Verifica además:** que el recibo impreso no use la palabra "factura" y que diga "Este recibo no es una factura". No se pudo revisar desde fuera.
- **Criterios:**
  - [x] La misma respuesta aparece en ambas páginas y en lo que responde "Pregúntale a Leo", si usa una base de respuestas.
  - [x] No se promete una integración futura.

### D12-10 · Términos y privacidad desactualizados

| Dónde | Actual | Esperado |
|---|---|---|
| `/terminos` | Habla de "Básico" en la prueba y la cancelación, y de "Gratis" en otra parte | Usar **Gratis** en todo el texto visible |
| `/terminos` | Menciona un período de gracia sin decir cuánto dura | Indicar los días que aplica el código; si no están definidos, `TODO(leonardo)` |
| `/terminos` | No aparecen responsable legal, NIT ni dirección | `TODO(leonardo)`: responsable, NIT y dirección |
| `/terminos` | No menciona reembolsos ni si el precio incluye IVA | `TODO(leonardo)`: definir ambos |
| `/privacidad`, sección 07 | "Las facturas electrónicas se conservan por ley." | Quitarla si Leogin no emite ni guarda facturas. Verificar en el código antes |
| Ambas | Contacto `leogin.gt@gmail.com` | Correo de dominio cuando exista, `TODO(leonardo)`. Centralizar en una constante |

- **Criterios:**
  - [x] Ningún `TODO(leonardo)` llega a producción: la compilación falla si queda alguno en las páginas legales.
  - [x] Se actualiza la fecha de última modificación.
- **Nota:** conviene que un abogado revise la versión final.

### D12-11 · Etiqueta "Más popular" sin respaldo

- **Dónde:** plan Premium en la landing (tarjeta "Comanda 03" y sección de planes) y en `/planes`. También la etiqueta "Popular" en "Lealtad / Puntos".
- **Actual:** afirma popularidad, pero el sitio no muestra clientes ni cifras.
- **Esperado:** cambiarla por **"Más completo"**, que es cierto por definición. Quitar "Popular" de Lealtad. Se puede restaurar si Leonardo confirma que los datos lo respaldan.
- **Criterio:** [x] No queda "popular" en las páginas públicas.

---

## 4. P2: pulido

### D12-12 · Pantalla final vacía en la demo de mesas
Al terminar solo hay un título, una línea y mucho espacio vacío. Agregar un resumen de lo que se acaba de ver (comanda con nota, cocina, cuenta dividida, mesa liberada), el CTA de D12-01 y un enlace secundario "Prefiero que me ayuden por WhatsApp".

### D12-13 · Datos de ejemplo que no cuadran
- Pedido #97: muestra Q152. Con los precios de la carta, 2× Doble Bacon (Q68) más aros (Q30) suman Q166.
- Pedido #129 en la landing: aparece como "1× Doble Bacon" en la lista, pero el ticket impreso trae también papas y suma Q103.
- Papas con Queso como premio: 200 puntos en la landing y 80 en la demo.

Lo ideal es que la landing y la demo tomen estos ejemplos del mismo archivo de datos.

### D12-14 · "Todo" mezcla las categorías
En la vista "Todo", los platillos se alternan sin títulos: pasta, ensalada, postre, pizza, bebida. Confirmar si es intencional del diseño Vitrina. Si no lo es, agrupar por categoría con encabezados y dejar los favoritos arriba.

### D12-15 · La demo salta la entrega y el pago
Al enviar el pedido solo se pide un nombre opcional. El dueño no ve cómo funcionan zona, costo de envío ni forma de pago. Agregar un paso simulado con datos ya llenos y no editables, sin pedir datos reales.

---

## 5. Decisiones pendientes de Leonardo: NO implementar

| Tema | Recomendación | Falta decidir |
|---|---|---|
| Prueba social | Conseguir de 3 a 5 restaurantes reales y publicar foto, frase y un dato medible, con su permiso | Qué restaurantes |
| FEL | No construirla ahora; evaluar más adelante la integración con un certificador | Si se integra y con cuál |
| Cobro de la mensualidad | Agregar enlace de pago además de transferencia con comprobante | Proveedor |
| Plan anual | Ofrecerlo con descuento para reducir cobros mensuales | Descuento |
| Correo de dominio | Reemplazar el Gmail | Proveedor y dirección |
| Firma del instalador | Terminar el trámite; mientras tanto, mantener la instalación acompañada | Fecha |

---

## 6. No tocar: funciona bien

- El mensaje principal de la landing y el gancho "sin comisión".
- El flujo de 6 pasos de la demo de mesas, incluida la división de cuenta exacta al centavo.
- El selector "¿Cómo te piden tus clientes?", que recomienda Estándar para mesas con mesero.
- La ficha de platillo: foto, descripción, nota para cocina y sugerencias.
- El aviso claro de que la demo no cobra ni prepara nada.

---

## 7. Verificación final

- [ ] Recorrer landing → demo de mesas → registro y confirmar que el plan y el precio no cambian en el camino.
- [ ] Recorrer la demo de la carta en una sesión nueva: pedir, ver la cocina, ver Pedidos y repetir el pedido.
- [ ] Buscar en las páginas públicas: "Básico", "Más popular" y `TODO(leonardo)`. Resultado esperado: 0.
- [ ] Pasan las pruebas existentes y las nuevas.
- [ ] Entregar a Leonardo la tabla de estado actualizada y la lista de preguntas abiertas.
