# Leogin frente a Colega POS: análisis completo, 29 de noviembre de 2026

> Encargo del dueño: analizar colegapos.com sin suavizar nada, desde la web hasta
> cada función, para igualarlo y superarlo. Se recorrieron todas sus páginas públicas
> (portada, 6 soluciones por rol, precios con la tabla completa, Colega IA, demo en
> vivo, soporte, versiones, anfitriones, distribuidores, registro y la agencia
> Colega Studio), y se contrastó con el código de Leogin en `main` (v0.42.0), no
> con lo que dicen nuestros documentos de venta.

## 0. Resumen en un minuto

- **Colega POS es más ancho que Leogin.** Anuncia unas 70 funciones agrupadas en 8
  áreas: caja, salón, tienda en línea, menú, inventario y CEDIS, finanzas con IA,
  clientes y reputación, y personal. Leogin cubre bien el núcleo (carta, salón,
  cocina, caja, en línea, reparto propio), pero le faltan bloques enteros:
  **IA**, **lealtad en Apple y Google Wallet**, **pago en línea integrado**,
  **personal (horarios y checador)** y **franquicias (CEDIS y regalías)**.
- **Es nuevo y no está probado.** Su historial público empieza el 4 de octubre de
  2026. Publicó 441 versiones en 8 semanas (14 solo hoy) y va en la v1.323.1. Dice
  «100+ restaurantes ya probaron», que no es lo mismo que «pagan». Fuera de su web
  **no aparece nada**: ni reseñas, ni prensa, ni fichas en Capterra o G2.
- **Hoy no compite en Guatemala.** Todo está hecho para México: pesos con IVA,
  CFDI 4.0, Mercado Pago Point, Uber Direct, Stripe México y distribuidores «en
  todo México». Para llegar aquí tendría que hacer FEL, quetzales, Recurrente o
  NeoNet y validar los teléfonos de Guatemala. No es difícil para un equipo que saca
  14 versiones al día.
- **Ellos ganan en amplitud y en IA. Nosotros ganamos en precio de entrada, en el
  local sin internet y en Guatemala.** Leogin tiene un plan gratis para siempre y
  uno de Q75. Colega arranca en MXN 499 (≈ Q200). Leogin tiene un hub local, un
  agente de impresión propio y Leogin Desktop. Colega solo ofrece «la caja cobra
  hasta 24 h sin internet».
- **Recomendación:** superarlo «en todo» copiando sus 70 funciones nos llevaría a
  una pantalla saturada, que es lo contrario de nuestra regla de diseño. Conviene
  **cerrar las 6 brechas que se notan en una demo** (sección 6, P0), **ganar
  claramente donde ya ganamos** y **dejar para después** lo de franquicias
  grandes.

Tipo de cambio usado para comparar: Q1 ≈ MXN 2.5. Es aproximado y hay que
confirmarlo antes de citarlo a un cliente.

## 0.1 Decisiones del dueño (29 de noviembre)

| Propuesta | Decisión |
|---|---|
| IA «Pregúntale a tu restaurante» y carta desde una foto | **Pronto: después de los primeros clientes de pago** (decisión del 30 de noviembre). El cálculo de costos está en la sección 6.1, y la prueba de 20 preguntas quedó diseñada pero sin correr. No se anuncia en la web mientras no exista. |
| Pago en línea | **No por ahora.** |
| Lealtad en Apple y Google Wallet | **En pausa.** Ya tenemos lealtad propia; Wallet sería otra forma de entregar la misma tarjeta, no un sistema nuevo. Se revisa si los clientes la piden. |
| Todo lo demás de P0 y P1 | **Aprobado.** |

---

## 1. Quién está detrás

| Dato | Lo que se ve |
|---|---|
| Empresa | **Colega Studio**, «estudio de sistemas» en **Puebla, México**. Hace CRMs sobre GoHighLevel, software a la medida y su único SaaS propio: Colega POS. Dice tener «+50 negocios en México» como agencia, y es Meta Business Partner y TikTok Marketing Partner. |
| Tecnología | Next.js con Turbopack, igual que Leogin. El sitio vive en `menus.colegastudio.com`: casi todas las páginas de `colegapos.com` **redirigen ahí**. La app está en `app.colegapos.com`. |
| Ritmo | 441 versiones del 4 de octubre al 29 de noviembre (261 en octubre y 180 en noviembre). Cada versión trae una nota escrita para el dueño y otra con «Detalles técnicos». Ese ritmo casi seguro sale de un equipo pequeño que trabaja con agentes de IA, como nosotros. |
| Tracción | «100+ restaurantes ya probaron». No dice cuántos pagan. Su restaurante de ejemplo es «La Brasa Taquería», que es ficticio. |
| Publicidad | Usa el píxel de Meta (`fbevents.js`), así que ya pauta en Facebook e Instagram. La imagen para compartir muestra el precio: «$499 al mes por sucursal». |
| Canales de venta | Prueba de 14 días sin tarjeta, «Agenda una demo» en cada página, referidos, anfitriones y distribuidores (sección 5). |

---

## 2. La web, detalle por detalle

### 2.1 Lo llamativo (y lo que vale copiar o superar)

1. **Portada con fichas flotantes.** Sobre el título aparecen avisos con avatares
   ilustrados: «Lupita · Caja, corte cerrado 23:31», «Memo · Reparto, pedido #118 en
   camino», «Pago aprobado $728», «Ventas de hoy $18,420 +12 %». La operación se
   siente viva desde el primer vistazo. *Leogin hace algo parecido en «Una noche
   normal», pero más abajo.*
2. **Carrusel de 13 tarjetas de colores** («01 / 13», con «Saltar ↓»). Hay una por
   cada función: cobro, cocina, comanda, roles, QR, tienda, ventas, reparto,
   lealtad, WhatsApp con IA, food cost, IA y sucursales. Cada tarjeta lleva una
   mini interfaz («Mesa 7 · nueva orden», «Taco al pastor · 14 %, te deja $24.07 por
   taco»). Es vistoso, pero son 13 cosas antes de entender el producto.
3. **Dos pestañas: «Caja y Comandera» y «Panel Admin».** Explican que hay una
   pantalla para el equipo y otra para el dueño, y que «cambias un precio en el
   panel y la caja lo cobra al momento».
4. **Selector «1 sucursal, 2 a 5, 6 a 20, 20 o más».** Muestra cómo crece el
   sistema según el tamaño del negocio.
5. **Cinta de preguntas para la IA**, que se mueve sola: «¿Cómo vamos hoy?»,
   «Arma el pedido de mañana para la Roma», «Sube 5 % las gringas en todas las
   sucursales», «Agota el volcán de bistec». **Es su gancho más fuerte.**
6. **Páginas por rol** (dueños, caja, meseros, cocina, reparto, franquicias). Cada
   una tiene cifras grandes, bloques de funciones y un recurso muy bueno: **«Así se
   entera todo el equipo»**. Con una acción («Cobras el pedido #1 · $205») muestra en
   cascada qué le pasa a cada rol: la comandera, la impresora, el inventario, el
   corte, las ventas y el ticket digital. *Explica la integración mejor que
   cualquier texto. Leogin no tiene nada igual.*
7. **QR para escanear un menú real de ejemplo**, con instrucciones: cambiar de vista
   (Clásico, Lista o Feed) y pasarlo a inglés.
8. **Demo en vivo guiada de 19 pasos.** Llega una llamada, se toma el pedido en la
   caja, pasa a la comandera, sale con el repartidor, se hace el corte y aparece en
   el panel. Tiene una flecha que señala dónde tocar y los botones «Reproducir solo»
   y «Hazlo por mí». *Nuestra demo por caso (mostrador y mesas) es parecida, pero no
   va paso a paso ni se reproduce sola.*
9. **Precios con calculadora** («Sucursales Complete / Escala»), complementos con
   su precio y **un comparador contra Parrot, Soft Restaurant, PoloTab y Fudo**. El
   comparador tiene casillas («Lo que necesitas»), el costo del primer año, la fuente
   y la fecha («tomadas de parrotsoftware.com.mx el 28 nov 2026»), y la frase «si
   algo cambió, escríbenos y lo corregimos». Ataca al competidor sin perder
   credibilidad.
10. **Tabla de los dos planes, función por función**, con «Abrir todas» y la etiqueta
    «Pronto» para lo ya construido y sin publicar.
11. **Centro de soporte público** con un artículo para cada módulo (unos 45),
    **changelog público** y Academia de videos «Conoce tu panel» dentro del panel.
12. **Registro en 3 pasos**: con Google, más el «código de quien te recomendó».

### 2.2 Lo flojo (donde no hay que imitarlos y podemos ganarles)

| Detalle | Por qué es débil |
|---|---|
| Cifras sin fuente: «−80 % diferencias en el corte», «+20 % clientes que regresan», «−30 % tiempo de salida», «+25 % pedidos directos», «8 s para cobrar» | No dicen de dónde salen. Un dueño desconfiado lo nota. Leogin ya decidió no prometer lo que no medimos; hay que sostenerlo. |
| Saturación | 13 tarjetas, 6 soluciones con 7 a 15 funciones cada una y una tabla de unas 70. Lo compensan con «Elige tus herramientas», un cuestionario que oculta módulos. Es decir, el panel entero agobia. |
| Dominio inconsistente | `colegapos.com` redirige a `menus.colegastudio.com`. Resta confianza y posicionamiento en buscadores. |
| Página pesada | La captura de pantalla de su portada y de su demo tardó más de 30 s y el navegador se congeló dos veces. La página de versiones pesa 500 mil caracteres. En un teléfono gama media de Guatemala se sentiría. |
| Costos que crecen | La IA se mide en tokens: 1,000 por cuenta y 1,600 por sucursal, y luego 500 por MXN 50. Cobran factura por factura (MXN 3 + IVA). El agente de WhatsApp cuesta **MXN 899, más que su propio plan**. Cada mensaje de WhatsApp lo cobra Meta aparte. «$499» es el piso, no el total. |
| Sin plan gratis | Solo hay 14 días de prueba. Leogin tiene Básico gratis para siempre y En línea a Q75. |
| Solo México | Pesos, CFDI, Mercado Pago, Uber Direct y RFC. |
| Sin prueba social real | Ningún logo de cliente, ningún testimonio con nombre, ninguna reseña externa. |

### 2.3 Diseño visual

- Fondo crema claro, títulos grandes y negros, acento **naranja** y degradados
  morados, botón principal negro.
- Tarjetas de colores saturados (morado, naranja, amarillo y verde) con mini
  interfaces dentro.
- Personajes ilustrados (Lupita, Memo) y tono muy mexicano: «Deja de apagar
  incendios», «Tu nuevo colega empieza hoy», «Tranquilo, es tu colega. Tú mandas».
- La voz es cercana y concreta: habla de tacos, gringas y la Roma. Leogin ya hace lo
  mismo con Rincón 502 y su contexto chapín. **Esa cercanía es su ventaja frente a
  Parrot y Soft Restaurant, y es la misma que tenemos nosotros en Guatemala.**

---

## 3. Precios

| | Colega POS | Leogin |
|---|---|---|
| Gratis | No (14 días de prueba) | **Básico Q0 para siempre** (carta con QR, 150 platillos) |
| Entrada | Complete **MXN 499 ≈ Q200**/mes por sucursal | En línea **Q75**, Estándar **Q149** |
| Completo | Escala **MXN 799 ≈ Q320** | Premium **Q299** |
| Prueba | 14 días sin tarjeta, con todo Escala incluido | 14 días sin tarjeta en los planes de pago |
| IA | Incluida con tope de tokens; se compra más | No hay |
| Agente IA de WhatsApp | **MXN 899 ≈ Q360**/mes adicionales | No hay |
| Factura electrónica | MXN 3 o 2 + IVA por factura | FEL con INFILE (G4S y Digifact sin conectar) |
| Comisión por pedido | 0 % | 0 % |
| Multisucursal | Cada sucursal paga su plan | Cada local paga su plan, más el panel de grupo |

**Lectura:** en precio Leogin gana en todos los peldaños. La diferencia es que
Colega mete en Complete (≈ Q200) cosas que nosotros no tenemos a ningún precio:
IA, Wallet, horarios y checador, pantalla de cliente y bandeja de WhatsApp. Si un
dueño compara «qué me dan por Q200», hoy pierde Leogin. Si compara «cuánto pago
por empezar», gana Leogin.

---

## 4. Función por función

Leyenda: ✅ lo tiene · 🟡 parcial o apagado · ❌ no lo tiene. La columna de Leogin
se comprobó en el código de `main`.

### 4.1 Caja y cocina

| Función | Colega | Leogin | Nota |
|---|---|---|---|
| Punto de venta para mostrador, mesa, teléfono y domicilio | ✅ | ✅ | |
| Cobro con métodos combinados (efectivo, tarjeta y transferencia) | ✅ | ✅ | Leogin ya separa entregar de cobrar (v0.40). |
| Terminal integrada (Mercado Pago Point) | ✅ | ❌ | En Guatemala el equivalente sería BAC, NeoNet o Recurrente. |
| Corte de caja | ✅ | ✅ | |
| **Corte ciego** (el cajero cuenta sin ver lo esperado) | ✅ | ✅ **«Arqueo ciego»** (migración 177) | Lo activa el dueño en Personal; quien no tiene «Ver cuánto debería haber» cuenta a ciegas. En Leogin el servidor ni siquiera manda lo esperado al aparato. *Corregido el 30 de noviembre: la primera versión de este análisis lo daba por faltante.* |
| Vincular la caja con un QR, sin contraseña | ✅ | 🟡 | Leogin tiene un aparato de confianza y entrada con PIN. |
| PIN por persona | ✅ | ✅ | |
| Propinas por persona con reporte | ✅ | ✅ | Leogin reparte propinas. |
| **Pantalla de cliente** (pedido en vivo, propina, banners) | ✅ | ❌ | |
| **Pedidos guardados** (aparcar uno y atender al siguiente) | ✅ | ❌ | |
| Notas por producto y por pedido | ✅ | ✅ | |
| Cupones y descuentos con PIN de encargado | ✅ | ✅ | |
| Direcciones con Google Maps al escribir | ✅ | 🟡 | Leogin usa un mapa con pin, sin autocompletar direcciones. |
| Escáner QR con la cámara | ✅ | ❌ | |
| Pantalla de cocina con tiempos y sonido | ✅ | ✅ | |
| Impresión por estación y cajón de dinero | ✅ en la nube | ✅ **agente local propio** | Leogin imprime sin depender de internet. |
| **Sin internet** | 🟡 la caja cobra hasta 24 h | ✅ **hub local, cola de pedidos, Desktop** | **Ventaja clara de Leogin.** |
| Deshacer y revisar antes de enviar | No lo anuncian | ✅ v0.42 | Ventaja de Leogin, pero hay que mostrarla. |
| Agotar un platillo o un ingrediente en un toque | ✅ | ✅ | Leogin además tiene cupo por tanda. |
| Tienda de artículos (playeras, café en grano) | ✅ complemento | ❌ | Poco relevante. |

### 4.2 Salón, mesas y reservaciones

| Función | Colega | Leogin |
|---|---|---|
| Plano del salón, mesas en vivo, 7 estados | ✅ | ✅ |
| QR de mesa: pedir, llamar al mesero y pedir la cuenta | ✅ | ✅ |
| Juntar, separar y cambiar mesas | ✅ | ✅ |
| Dividir por comensal, en partes iguales o por producto | ✅ | ✅ |
| Rotación y ticket por persona | ✅ | 🟡 |
| Reservaciones que juntan 2 o 3 mesas | ✅ | ✅ reservaciones (sin juntar mesas automáticamente) |
| Lista de espera con QR en la entrada | ✅ | ✅ |
| Etiquetas del comensal (VIP, alergias) | ✅ | 🟡 Leogin marca alergias en el pedido, no en una ficha del cliente |

### 4.3 Tienda en línea y reparto

| Función | Colega | Leogin |
|---|---|---|
| Tienda propia sin comisión | ✅ | ✅ |
| Zonas, costo de envío y pedido mínimo | ✅ | ✅ |
| **Pago en línea** | ✅ Mercado Pago y Stripe | ❌ **brecha abierta desde agosto** (Recurrente sin conectar) |
| Repartidores propios sin instalar app, efectivo por repartidor | ✅ | ✅ `/repartidor` y efectivo del día |
| Reparto de terceros con un clic (Uber Direct) | ✅ | ❌ (en Guatemala no hay Uber Direct; habría que buscar un equivalente local) |
| Uber Eats, Rappi y DiDi en la comandera | 🟡 «Pronto» | 🟡 construido y apagado (`CANALES_HABILITADO = false`) |
| **Pedidos programados** (día y hora, con el local cerrado) | ✅ | ❌ |
| Anticipo en pedidos para recoger | ✅ | ❌ |
| «Volver a pedir» | ✅ | ✅ «Lo de siempre» en la carta, y «Mis pedidos» |
| Seguimiento del pedido y aviso por WhatsApp | ✅ | ✅ |
| Ninguna orden se cancela sola | ✅ | ✅ |
| Una tienda para toda la marca que asigna la sucursal más cercana | ✅ | ❌ |
| Kiosko de autoservicio | ✅ (Escala) | ✅ `/kiosko` |

### 4.4 Menú digital

| Función | Colega | Leogin |
|---|---|---|
| Menú QR con fotos y cambios al instante | ✅ | ✅ |
| Tres formatos (Clásico, Lista y Feed) | ✅ | ✅ **8 estructuras × 22 paletas** (ventaja de Leogin) |
| Menús por horario | ✅ | ✅ |
| Español e inglés | ✅ traducido con IA | ✅ carta bilingüe (traducción manual) |
| Colores, logo y tipografía propios | ✅ | ✅ más profundo en Leogin |
| **Carta capturada desde una foto o un PDF con IA** | ✅ | 🟡 Leogin lee PDF con texto y Excel, sin IA; una foto no se puede |
| **Estudio de fotos con IA** | ✅ | ❌ |
| **Subir todas las fotos de una vez y que la IA las asigne** | ✅ | ❌ |
| **Asistente para el comensal** («¿qué me recomiendas?») | ✅ | ❌ |
| Reseñas por platillo; los contentos van a Google | ✅ | 🟡 Leogin tiene encuestas, pero no manda a los contentos a Google |
| Botón «Cómo llegar» | ✅ | ✅ |
| Dominio propio (`menu.turestaurante.mx`) | ✅ (Escala) | ❌ Leogin usa subdominio |

### 4.5 Inventario y franquicias

| Función | Colega | Leogin |
|---|---|---|
| Insumos, kárdex y conteos | ✅ | ✅ costo promedio ponderado |
| Recetas que descuentan solas y food cost por platillo | ✅ (amarillo si pasa de 35 %) | ✅ costo automático |
| Compras de emergencia | ✅ | 🟡 compras y proveedores, pausados en la venta |
| CEDIS, traspasos y remisiones | ✅ | ❌ |
| Precios de franquicia y regalías automáticas | ✅ | ❌ |
| Pedidos entre sucursales | ✅ | ❌ |
| Menú maestro con precios por sucursal | ✅ | 🟡 panel de grupo |

### 4.6 Ventas, finanzas e IA

| Función | Colega | Leogin |
|---|---|---|
| Ventas, horas pico, canal y corte | ✅ CSV | ✅ |
| Estado de resultados | ✅ | ✅ finanzas |
| Importar el historial del sistema anterior | ✅ | ❌ |
| **Asistente con IA que contesta con tus números** | ✅ | ❌ |
| **IA que prepara cambios y tú confirmas** («sube la gringa a $75») | ✅, con bitácora | ❌ |
| **«¿Ya estoy listo para abrir?»**, que revisa la configuración real | ✅ | 🟡 Leogin tiene `ajustes-estado` y una guía de alta, sin pregunta en lenguaje natural |
| **Asesor semanal por correo** cada lunes | ✅ | ❌ |
| Pódium entre sucursales con medallas | ✅ | ❌ |
| Factura electrónica | ✅ CFDI | 🟡 FEL con INFILE (G4S y Digifact sin conectar) |

### 4.7 Clientes y reputación

| Función | Colega | Leogin |
|---|---|---|
| **Lealtad en Apple y Google Wallet** (sellos, puntos o monedero) | ✅ | 🟡 Leogin tiene puntos con sesión de Google y su propia billetera del comensal (`/billetera`), sin Apple ni Google Wallet |
| Avisos por wallet (cumpleaños, «te extrañamos») | ✅ | ❌ |
| Importar el programa de lealtad anterior | ✅ | ❌ |
| Base de clientes por WhatsApp | ✅ | ✅ |
| Avisos por WhatsApp desde el número del local | ✅ | 🟡 Cloud API conectada en el código (avisos salientes) |
| **Bandeja de WhatsApp en la caja**, con conversaciones asignables | ✅ | 🟡 panel de WhatsApp básico |
| **Agente IA de WhatsApp** que toma pedidos 24/7 | ✅ MXN 899 | ❌ (también era la brecha número 1 frente a OlaClick) |
| Tarjetas NFC y QR físicas (Colega Cards) | ✅ | ❌ (Leogin tiene una tarjeta de presentación imprimible) |

### 4.8 Personal y administración

| Función | Colega | Leogin |
|---|---|---|
| Expediente de cada persona con documentos | ✅ | ❌ |
| **Horarios y turnos** arrastrables, con avisos de ley | ✅ | ❌ |
| Vacaciones con saldo de ley | ✅ | ❌ |
| **Checador** con PIN, celular o huella | ✅ | ❌ |
| Roles a la medida y «Ver como» | ✅ | ✅ 22 secciones por rol |
| Buscador ⌘K | ✅ | ✅ `command-search` |
| Cuestionario que muestra solo los módulos que usas | ✅ | 🟡 el plan define lo visible y existen módulos activables |
| Videos de cada sección dentro del panel | ✅ | 🟡 tutorial en el panel |
| Avisos para las sucursales con «Enterado» | ✅ | ❌ |
| Bitácora de actividad | ✅ | ✅ |

### 4.9 Donde Leogin gana hoy, sin discusión

1. **Precio de entrada:** Q0 y Q75 contra ≈ Q200.
2. **Sin internet de verdad:** hub en la red local, cola de pedidos, agente de
   impresión y Leogin Desktop. Ellos solo dicen que la caja cobra 24 h.
3. **Guatemala:** quetzales, FEL con INFILE, NIT, teléfonos de Guatemala y el
   tono local.
4. **Diseño de la carta:** 8 estructuras × 22 paletas y una carta que vende.
5. **Prevención de errores humanos:** revisar antes de enviar, deshacer en 4 s,
   aviso de pedido repetido y aviso de precios sospechosos (v0.42).
6. **Seguridad auditada:** RLS tabla por tabla, límites por IP desde Cloudflare,
   2FA del dueño y PIN que solo se usa en los aparatos del local.
7. **Simplicidad (nada saturado):** cuatro planes que se eligen por «cómo te
   piden». Ellos necesitan un cuestionario para esconder su propio panel.

---

## 5. Cómo venden (y lo que nos falta)

| Pieza | Colega | Leogin |
|---|---|---|
| **Refiere y gana:** el recomendado tiene 30 días de prueba y quien recomienda recibe un mes gratis como saldo a favor | ✅ | ❌ |
| **Anfitriones:** MXN 199 por sucursal al mes durante 12 meses y MXN 99 después, pagados por transferencia, con calculadora | ✅ | ❌ |
| **Distribuidores:** MXN 5,999 al mes, MXN 59 de regalía por sucursal, y el resto se reparte solo con Stripe Connect. El distribuidor tiene panel propio, cobra sus servicios y tiene su propia red de anfitriones | ✅ | ❌ |
| Agenda una demo | ✅ en cada página | 🟡 «Hablar con ventas» por WhatsApp |
| Comparador contra competidores | ✅ | ❌ (hay una tabla interna en `PRECIOS_VIGENTES.md`) |
| Centro de ayuda público y changelog | ✅ | 🟡 ayuda dentro del panel (`/admin/ayuda`, por intención) y CHANGELOG en el repo; nada público |
| Pauta en Meta | ✅ | Por confirmar |

**Lectura:** la mayor amenaza no es una función. Es **su máquina de distribución**.
Si encuentran a 10 distribuidores que venden en la calle y cobran la instalación,
crecen sin vendedores propios. Con el mismo modelo podrían abrir Guatemala sin
estar aquí.

---

## 6. Plan para superarlo (ordenado por impacto, no por cantidad)

Cada punto sigue la guía «nada saturado»: maqueta antes de construir y
comprobación en pantalla, en teléfono y en PC.

### P0. Lo que se nota en una demo de 5 minutos

Orden ajustado con las decisiones del 29 de noviembre: primero lo que no cuesta
nada mantener y después la IA, con su tope.

1. ~~**Corte ciego**~~ **Ya existe** como «Arqueo ciego» (migración 177). Lo que falta es mostrarlo en la demo y en la web.
2. **Demo guiada con flecha, «Reproducir solo» y «Hazlo por mí»** sobre la demo por
   caso que ya existe, más el recurso **«Así se entera todo el equipo»** en la web.
3. **Carta desde una foto con IA.** Ya existe el lector de PDF y Excel. Falta la
   foto (visión) y la asignación automática de fotos a platillos. Reduce el alta de
   horas a minutos, que es justo el punto donde se cae un prospecto. Se paga una
   sola vez por restaurante y cuesta centavos (sección 6.1).
4. **«Pregúntale a tu restaurante» con IA, solo lectura al principio.** Ventas de
   hoy, el platillo que más deja, la hora pico y qué falta. Con la API de Claude,
   sobre las mismas consultas de Ventas y Finanzas y respetando los permisos del
   rol. Después vendría «preparo el cambio, tú confirmas», con bitácora. *Lo
   superamos así:* incluida en Premium con un tope de preguntas al mes (no de
   «tokens») y con respuestas que citan de dónde sale cada número.
   «¿Ya estoy listo para abrir?» no necesita IA: sale de `ajustes-estado`, que ya
   existe, y no cuesta nada.

Fuera de P0 por decisión del dueño: pago en línea (no por ahora) y lealtad en
Wallet (en pausa, porque ya hay lealtad propia). Los puntos 3 y 4 (IA) quedan
como «Pronto», para después de los primeros clientes de pago (30 de noviembre).
Mientras tanto, el P0 se reduce a la demo guiada, porque el corte ciego ya existía.

### 6.1 Cuánto cuesta la IA

Precios de la API de Claude por millón de tokens (lista de Anthropic, noviembre de
2026; confirmar en la página de precios antes de decidir):

| Modelo | Entrada | Salida | Entrada en caché |
|---|---|---|---|
| Haiku 5.5 | USD 0.10 | USD 0.50 | — |
| Sonnet 5.5 | USD 2 | USD 10 | USD 0.10 |
| Opus 5.5 | USD 4 | USD 20 | USD 0.20 |

El modo Batch cobra la mitad, pero la respuesta tarda: sirve para el resumen
semanal, no para el chat. Conversión usada: USD 1 ≈ Q7.75.

**Carta desde una foto** (por restaurante, una sola vez). Supuesto: 3 fotos de una
carta de unos 60 platillos. Son unos 6,000 tokens de entrada (cada foto ronda los
1,600) y unos 5,000 de salida.

| Modelo | Por carta |
|---|---|
| Opus 5.5 | ≈ USD 0.12 ≈ **Q0.95** |
| Sonnet 5.5 | ≈ USD 0.06 ≈ **Q0.48** |
| Haiku 5.5 | menos de **Q0.03** |

Aunque el dueño la repita tres veces, cuesta menos de Q3 por restaurante. No
necesita tope.

**«Pregúntale a tu restaurante»** (por local, al mes). Supuesto por pregunta: dos
llamadas (consultar datos y responder), unos 4,000 tokens nuevos de entrada, 6,000
en caché y 1,500 de salida. Con 5 preguntas al día salen unas 150 al mes:

| Modelo | Por pregunta | 150 al mes | Parte de Premium (Q299) |
|---|---|---|---|
| Opus 5.5 | ≈ Q0.37 | ≈ **Q55** | 18 % |
| Sonnet 5.5 | ≈ Q0.18 | ≈ **Q27** | 9 % |
| Haiku 5.5 | ≈ Q0.01 | ≈ **Q1.40** | menos de 1 % |

El **resumen semanal por correo** cuesta menos de Q1.10 al mes por local, incluso
con Opus y con el descuento de Batch.

**Cómo se mantiene bajo control:**

- Tope de preguntas al mes por local (por ejemplo, 300), dicho en preguntas y no en
  tokens. Al llegar al tope, la IA avisa y vuelve el mes siguiente; nada se corta en
  la operación.
- El mensaje de sistema y las herramientas van en caché, así que se pagan a una
  vigésima parte desde la segunda pregunta.
- Las respuestas de datos salen de consultas propias, no de mandarle a la IA todo el
  historial.
- La elección del modelo se hace midiendo: unas 20 preguntas reales de un local de
  prueba, respondidas por cada modelo. Esa prueba cuesta menos de USD 2.
- Solo Premium al principio. Así el costo queda acotado por el número de locales de
  pago.

Son estimaciones con supuestos, no mediciones. La prueba de 20 preguntas da el
número real.

### P1. Lo que nos pone por delante en el día a día

7. **Reseñas:** los contentos van a Google y los inconformes escriben en privado,
   sobre las encuestas actuales.
8. **Pedidos guardados en la caja**, **pedidos programados** y **«Volver a
   pedir»**.
9. **Pantalla de cliente:** una tablet que muestra el pedido, la propina y la
   inscripción a lealtad.
10. **Bandeja de WhatsApp** en la caja, sobre la Cloud API ya conectada. El agente
    con IA iría después y se cobraría aparte, como ellos, pero más barato.
11. **Programa «Refiere y gana»** (un mes gratis por cada local que pague) y, más
    adelante, anfitriones.
12. **Centro de ayuda y «Novedades» públicos** en distleogin.com. Ya escribimos un
    CHANGELOG muy bueno, pero nadie de afuera lo ve.
13. ~~**Comparador honesto** en `/planes`~~ **Descartado por el dueño (30 de
    noviembre):** no se compara con otros sistemas en la web. Los precios que se
    verificaron para hacerlo quedan en la sección 8, para uso interno de venta.

### P2. Cuando haya grupos y franquicias pagando

14. Horarios, checador y vacaciones según la ley de Guatemala.
15. Una tienda para toda la marca con la sucursal más cercana, pedidos entre
    sucursales y menú maestro.
16. CEDIS, traspasos y regalías.
17. Pódium entre sucursales, dominio propio y tarjetas NFC.

### Lo que no hay que copiar

- El carrusel de 13 tarjetas y las cifras sin fuente.
- Cobrar la IA por tokens: el dueño no sabe qué es un token.
- Un complemento más caro que el plan (el agente de WhatsApp).
- Redirigir el dominio de la marca a otro dominio.

---

## 7. Qué vigilar

- **Si abren Guatemala o Centroamérica:** que aparezcan FEL, quetzales o
  distribuidores fuera de México. Conviene revisar su página de versiones una vez
  al mes.
- **Cuántos restaurantes pagan de verdad:** testimonios con nombre, logos o reseñas.
- **Su precio:** si bajan de MXN 499 o lanzan un plan gratis, nuestra ventaja de
  entrada se achica.

## 8. Precios de la competencia en Guatemala (30 de noviembre de 2026)

Uso interno, para cotizar y responder objeciones. No se publican en la web. Son
precios públicos de cada sitio; los dólares se pasan a Q7.75. Reemplaza la tabla
del 17 de agosto de `PRECIOS_VIGENTES.md`.

| Sistema | Planes | Implementación | Fuente |
|---|---|---|---|
| PosFile | Básico Q200 (1 administrador, 1 empleado) · Avanzado Q300 (3 empleados) · Plus Q475 (6 empleados). FEL: Q0.28 por factura, o Q45 al mes solo FEL | Q700 · Q1,200 · Q2,150 | [posfile.com/precios-posfile](https://posfile.com/precios-posfile/) |
| Vendty | Emprendedor Q315 al mes (5 usuarios, 20 mesas) · Profesional Q173 y Empresarial Q254 al mes **pagando el año** (tienda virtual, domicilios, caja sin internet). FEL con Digifact | No la publica | [vendty.com/gt](https://www.vendty.com/gt) |
| Sabor Suite | Sucursal Básica Q155 (1 empleado, 1 administrador, **sin pantalla de cocina**) · Sucursal Avanzada Q355 (usuarios ilimitados) | No la publica | [saborsuite.com](https://saborsuite.com/) |
| Fudo | Avanzado USD 35 · Pro USD 45. Aparte: mesas USD 5, pantalla de cocina USD 10, tienda en línea USD 30, apps de delivery USD 15, recepcionista con IA USD 40 | Sin costo | [fu.do/es/precios](https://fu.do/es/precios/) |
| OlaClick | Advanced USD 9.90 (75 pedidos al mes) · Premium USD 25 (400) · Elite USD 59 · Impulso USD 160, **todos pagando el año**. Ya no enseña plan gratis en su tabla | Sin costo de adhesión | [pricing.olaclick.app](https://pricing.olaclick.app/es) |
| Loyverse | Punto de venta, pantalla de cocina y pantalla de cliente gratis; personal USD 5 por empleado y otros complementos aparte. Sin carta ni pedidos en línea | — | [loyverse.com/es/pricing](https://loyverse.com/es/pricing) |

**Primer año por caso** (12 meses más implementación):

| Caso | Leogin | Los demás |
|---|---|---|
| Para llevar o a domicilio | En línea Q900 | Vendty Q2,076 (pagando el año) · OlaClick Q2,325 · Fudo Q6,045 |
| Mostrador | Estándar Q1,788 | OlaClick Q2,325 · PosFile Q3,100 · Vendty Q3,780 · Fudo Q4,185 · Sabor Suite Q4,260 |
| Mesas con mesero | Premium Q3,588 | **Vendty Q2,076 pagando el año** (Q3,780 mes a mes) · Sabor Suite Q4,260 · Fudo Q4,650 · PosFile Q4,800 · OlaClick Q5,487 |

**A tomar en cuenta:**
- **Sabor Suite es el rival local más parecido.** Opera en 6 países de Centroamérica y dice tener más de 300 locales. Anuncia arqueo ciego, modo sin internet, 39 permisos por empleado y una app para el dueño. Su Básica no trae pantalla de cocina.
- **Vendty** es más barato en mesas solo si se paga el año por adelantado. Leogin no tiene pago anual; esa decisión sigue pendiente.

Fuentes: colegapos.com (portada, /precios, /soluciones y sus 6 páginas,
/colega-ia, /demo-en-vivo, /soporte, /soporte/versiones, /anfitriones,
/distribuidores, /signup) y colegastudio.com, consultadas el 29 de noviembre de
2026. Las búsquedas web de «Colega POS» y de «Colega Studio» no devolvieron
reseñas ni menciones externas. El lado de Leogin se comprobó en el código de
`main` (v0.42.0, commit 17f99acf).
