# Registro de cambios

Cada versión es una etiqueta de git sobre un commit de `main` (`git show v0.7.0`). Las versiones de `v0.2.0` a `v0.10.0` se pusieron **retroactivamente** el 2026-10-09 sobre los hitos grandes que ya existían; desde aquí se etiqueta al cerrar cada hito. Reglas en [`docs/guias/FLUJO_GIT.md`](docs/guias/FLUJO_GIT.md).

Esto es la plataforma (`plataforma/`). El agente de impresión y Leogin Desktop llevan su propia versión (ver sus `package.json`).

## Sin publicar
Migración **240**, **antes** de desplegar el código. Maqueta aprobada: [`MAQUETA_DESCUENTO_PENDIENTE_PAUSA_2026-12-29.html`](docs/diseno/MAQUETA_DESCUENTO_PENDIENTE_PAUSA_2026-12-29.html).

### Íconos propios de Leogin
- **Una sola familia dibujada para Leogin** en la carta, el panel, el super admin y la web: línea pareja y una pieza sólida en tinta. Se retira la biblioteca pública de íconos. Maqueta aprobada: [`MAQUETA_ICONOS_LEOGIN_2026-12-30.html`](docs/diseno/MAQUETA_ICONOS_LEOGIN_2026-12-30.html).
- **79 íconos de comida, con nombre, grupos y búsqueda** (antes 12 sin nombre): pastas, tamales, caldos, elotes, postres, licuados… Buscar «pepián» encuentra la olla.
- **El automático sigue al nombre** de la categoría o del platillo. Las categorías que tenían el ícono que Leogin sugería se actualizan solas; las que el restaurante eligió se quedan igual. No hay migración.
- **«Sin gluten» y «Contiene gluten» ya no se ven igual**, ni «Sin lactosa» y «Contiene lácteos»: el «sin» va tachado, en la tarjeta, la leyenda y la ficha.
- **La nota del platillo sale como «NOTA: …»** en la comanda térmica: el signo de aviso no existe en esas impresoras.
- Siguen con emoji los textos de WhatsApp, los saludos, los avisos del teléfono y la hora del pedido programado.

### Después de pedir, la mesa sigue
- **Enviar un pedido en la mesa ya no la olvida.** Antes, al volver a la carta desaparecía «Mesero» y había que escanear otra vez para llamarlo o pedir la cuenta. La mesa sigue venciendo a las 3 horas del escaneo.

### Descuento a una mesa, con motivo y firma
- **Al cobrar, junto a «Dividir cuenta»:** 5, 10, 15 o 20 %, u otra cantidad en quetzales, y por qué.
- **Lo firma quien autoriza las anulaciones.** Dueño y encargado lo aplican solos; los demás piden el PIN de un encargado. También para quitarlo. Queda en la actividad del local con el motivo y quién firmó.
- **Baja la comida, no la propina**, y no puede pasar de lo que falta por pagar. Uno nuevo sustituye al anterior.
- **No se suma a otro beneficio:** un pedido con cupón, puntos o vale se queda como está.
- Límites: es para mesas, no para llevar ni a domicilio. Lo que se pida después del descuento no se rebaja solo; se toca «Cambiar descuento».

### Un pedido sin señal ya no se queda callado
- **Quien confirmó sin señal ve el aviso en la carta** aunque la cierre y vuelva: antes solo aparecía al abrir el carrito.
- **Al volver la señal sale solo durante la primera media hora.** Después pregunta «¿Todavía lo quieres?», por si ya comió en otro lado.
- Corregido el mismo día: en PC, si ya había vaciado la bolsa, «Tu pedido» salía en blanco en vez de mostrar el aviso.

### El local en pausa dice su nombre
- Quien escanea el código de un local que Leogin puso en pausa lee **su nombre, que por ahora no recibe pedidos por aquí** y «Volver a intentar». Antes decía «Este menú no existe» y le ofrecía crear un restaurante.
- Por falta de pago no cambia nada: la carta se sigue viendo, sin pedidos.

### Caja en el teléfono usa todo el ancho
- La tarjeta de billetes y monedas dejaba un hueco a la derecha en teléfono y tableta. Ahora ocupa el ancho completo.

### La contraseña se recupera solo por WhatsApp
- El tutorial, la ayuda y el registro ya no prometen un enlace por correo: dicen que se pide por WhatsApp.
- Conectar un correo para otros avisos ya no cambia esa pantalla por su cuenta; haría falta pedirlo con `RECUPERAR_POR_CORREO=1`.

## v0.66.0 · 2026-12-29 · Prueba de fuego antes de lanzar, avisos que insisten y sesiones que no se cierran
PR #346, #347, #348, #350 a #357. Migraciones **229** a **239**: todas antes de desplegar el código, salvo la **234**, que va después.

### Avisos que insisten hasta que alguien atienda
Maqueta aprobada: [`MAQUETA_AVISOS_SONIDO_2026-12-29.html`](docs/diseno/MAQUETA_AVISOS_SONIDO_2026-12-29.html).
- **Una sola campana arriba** abre «Avisos»: un volumen para el aparato, un interruptor por aviso y «Avisar con Leogin cerrado». El punto rojo sale solo cuando el sonido está apagado.
- **Pedido nuevo, llamada de mesa y comanda en cocina** suenan cada 20 s hasta que alguien atienda, con tope de 30 minutos. Cada uno se puede dejar en «solo suena al llegar». Los tres vienen encendidos.
- **Cocina:** aviso fijo con **«Recibida»** para callar una comanda sin empezar a prepararla. Las anulaciones insisten hasta «Confirmar anulación», y ahora también suenan las parciales.
- Corregido: en Pedidos, **aceptar no callaba el aviso**; seguía hasta 10 veces y sin botón para pararlo.
- Cambia: ya no hay un volumen por tipo de aviso (se conserva el más alto que tenías) ni «1× 2× 3×». Para no oír un tipo se apaga su insistencia; el primer sonido llega igual.
- Límite: insiste con Leogin abierto. Con la app cerrada o la pantalla del teléfono apagada llega la notificación del sistema, una sola vez.

### La sesión ya no se cierra sola
En la PC de caja se cerraba a los 30 minutos sin tocarla, y con ella se iban los pedidos de la pantalla: el escritorio dejaba de sonar sin que nadie se diera cuenta.
- **Nadie de un restaurante tiene que volver a entrar** por haber dejado el aparato quieto, ni con correo, Google o PIN. El control total de Leogin sí sigue cerrándose a los 30 minutos.
- **Para sacar a alguien:** «Salir», «Cambiar de usuario», quitarlo del equipo, o **quitarle o cambiarle el PIN, que ahora cierra lo que tuviera abierto**. Cambiar la contraseña hace lo mismo.
- **Ojo:** quien tome un aparato con la sesión abierta actúa como esa persona. Para eso está el bloqueo de pantalla, abajo.
- Corregido: un toque en la pantalla después de vencida la sesión la revivía.

### Bloqueo de pantalla con PIN, sin cerrar la sesión
Viene apagado. Maqueta aprobada: [`MAQUETA_BLOQUEO_CON_PIN_2026-12-28.html`](docs/diseno/MAQUETA_BLOQUEO_CON_PIN_2026-12-28.html).
- **Ajustes › El equipo › Bloqueo de pantalla:** nunca, o al minuto, a los 5, 15 o 30. Vale **solo para ese aparato**: la caja se bloquea y tu teléfono ni se entera.
- **Los pedidos siguen llegando y sonando** con la pantalla bloqueada, y se ve cuántos esperan, sin nombres ni dinero.
- **Volver son 4 toques** y todo queda donde estaba, también lo escrito a medias. Recargar la página no la abre.
- **El equipo usa su PIN de entrar.** El dueño o quien no tenga uno lo crea al encenderlo.
- **«Soy otra persona»** deja entrar a otro del equipo con su PIN, y **«Bloquear ahora»** está en el menú de la cuenta.
- **Ajustes › Tu cuenta › Cerrar sesión en otros aparatos**, para un teléfono perdido: se van esas sesiones y sus avisos; este aparato sigue igual.
- La pantalla de Cocina nunca se bloquea, y sin internet no se bloquea sola: no habría cómo desbloquear.
- Es un bloqueo de pantalla: frena a quien llega al aparato, no a quien sabe usar las herramientas del navegador.

### Avisos de pedidos: al local correcto, y ya no a quien salió del equipo
- **Quien tiene dos locales se apuntaba siempre al primero.** La campana vale ahora para el panel donde está, y al pasar al otro local se apunta también a ese.
- **Al quitar a alguien del equipo, o suspender su cuenta, su teléfono deja de recibir pedidos**, que llevan el nombre del cliente. Los aparatos apuntados antes de la 230 quedan a nombre de su dueño cuando vuelven a abrir el panel; hasta entonces no se pueden quitar solos.

### Acceso de muestra: entrar al panel de cada demo
Para enseñarle a un negocio su panel en vivo mientras pide desde su carta. Maqueta aprobada: [`MAQUETA_ACCESO_DE_MUESTRA_2026-12-28.html`](docs/diseno/MAQUETA_ACCESO_DE_MUESTRA_2026-12-28.html).
- **En la hoja de cada prospecto, «Para enseñarle»:** su carta y su QR, el usuario `demo@…`, la contraseña y «Entrar a su panel», que copia la contraseña y abre sus Pedidos con el usuario ya puesto.
- **Ventas avisa cuántas cartas de muestra están sin acceso** y las crea de un toque. Las nuevas lo traen desde que se arman.
- **Tu Excel, con los accesos:** subes tu lista y baja igual, con las columnas Panel, Usuario y Contraseña llenas. Solo se escriben esas celdas; listas desplegables, fechas, colores y fórmulas quedan como estaban.
- **Al crear el acceso, el local queda como carta de muestra:** no cuenta como cliente ni sale en buscadores.
- **La llave se muere sola** al empezar la prueba, al quitarle «muestra» o al borrar el local. Esa cuenta no administra el equipo ni ve el cobro del plan, y su contraseña no se cambia.

### Códigos QR: todos en un solo lugar, con diseño y del tamaño que se necesite
Los de las mesas estaban en Ajustes › Salón y el del mostrador en Atrae clientes, y ninguno decía cómo iba a quedar impreso. Maqueta: [`MAQUETA_CODIGOS_QR_2026-12-28.html`](docs/diseno/MAQUETA_CODIGOS_QR_2026-12-28.html). Los códigos ya impresos siguen sirviendo: los enlaces no cambian.
- **Atrae clientes › Códigos QR** (antes «Imprimir»): Mesas, Mostrador, Bolsa y Solo código.
- **Cada mesa sale con su número**, todas o solo las que se escojan, y el pedido llega con esa mesa.
- **Se dice cómo va y de qué tamaño:** de pie y doblado, en acrílico, pegado, carta o media carta. Se ve la pieza y también la hoja, con cuántas caben, dónde cortar y dónde doblar, y a qué distancia se lee.
- **Los diseños de «Pide en línea», adaptados a cada tamaño**, más uno de poca tinta. Se escogen viéndolos, no en una lista.
- **El logo del restaurante va al centro de todos los códigos**, no solo en «Solo código». El marco toma la forma del logo, y uno blanco lleva fondo oscuro para que se vea. Sin logo, el código sale limpio.
- **Se editan como las publicaciones:** frase, foto, encuadre y color, más un renglón propio, como el Wi-Fi. Se recuerda en ese aparato.
- **Imprimir directo desde la computadora**, o descargar el PDF. «Solo código» baja las imágenes para la imprenta, juntas en un archivo.
- **Ajustes › Salón quedó corto:** una fila lleva a los códigos y, al agregar mesas, ofrece imprimir solo las nuevas. En el plano, cada mesa tiene el suyo. Quien solo tiene permiso de Mesas los sigue imprimiendo.

### El código de la mesa funciona también dentro de la app, y desde la mesa se pide para llevar
- **La mesa se detecta aunque el teléfono abra el código en la app instalada** (la de Leogin o la del restaurante). Antes, ahí se ignoraba y la carta ofrecía domicilio.
- **La mesa vence a las tres horas del escaneo**, también si el teléfono recarga la carta o la vuelve a abrir sola: antes recargar la alargaba.
- **«Comer aquí» y «Para llevar» a la vista al pagar desde una mesa.** «A domicilio» queda en un enlace, para quien ya no está en el local.
- **Elegir «Para llevar» en la carta se respeta al pagar.** Antes volvía solo a «Comer aquí». Enviado ese pedido, lo siguiente vuelve a ser de la mesa.

### El panel ya no muestra «‹ Ver todos» arriba de cada pantalla
Con más de un restaurante salía una línea con flecha, «‹ Nombre · Ver todos», que parecía el botón para retroceder. Se quitó. Para cambiar de restaurante sigue «Cambiar de restaurante»: en la barra lateral en PC y dentro de «⋯» en el teléfono.

### Atrae clientes: los diez que llevan un dato también salen con la estética de cada carta
Maqueta aprobada por el dueño el 2026-12-27 (con fotos de clientes: no se guarda en el repositorio). Con estos, todas las publicaciones del panel nacen de la carta de cada restaurante.
- **Diez diseños nuevos, en imagen y en video**, con su letra, sus colores, su logo y sus fotos:
  - Ya está: las fotos van entre las palabras del menú.
  - Mitad y mitad: dos platillos y una «y» enorme que los une.
  - ¿Cuál va hoy?: cuatro fotos con su número, para que contesten.
  - Sale del horno: la hora tiembla con el calor.
  - Las fechas: el platillo se ve por dentro del número del día.
  - Lo dijo un cliente: la frase rodea el plato.
  - Quedan pocas: una foto por cada porción que queda.
  - La hora del antojo: la foto solo tiene color en el tramo de la oferta.
  - El combo: cada cosa en su lugar de la caja, y el precio en el último.
  - El letrero: una puerta abierta, con el horario en la luz.
- **En video cada uno cuenta su dato** y termina exactamente en la imagen que se publica: los números caen, las porciones se cuentan, la franja recorre el día, la puerta se abre.
- **El cartel del horario cambia de frases:** «Pasa adelante.», «Te esperamos.» y «Aquí estamos.».
- **«Mitad y mitad» y «La hora del antojo» ya no llevan frase** en el panel: lo dicen con el dibujo, y el campo no aparece en Editar.
- **Para editarlos se escogen los colores de la carta**, y «Mover y acercar» respeta el marco de cada uno, también en los que cambian según lo que digan.
- **«Puyazo e hilachas»:** la «y» cambia a «e» cuando le toca.
- **Un nombre largo ya no pierde su última letra** al repartirse en dos renglones, y el texto del horario ya no sale con dos puntos seguidos («10 p. m..»).
- En `/antojo` siguen los dibujos generales, porque ahí no hay una carta de la cual tomar la estética.

### Prueba de fuego antes de lanzar
Informe: [`AUDITORIA_PRUEBA_DE_FUEGO_2026-12-29.md`](docs/auditorias/AUDITORIA_PRUEBA_DE_FUEGO_2026-12-29.md). Migraciones **233**, **235**, **236**, **237**, **238** y **239** antes del despliegue (la 236, obligatoria) y **234** después. Aplicadas en producción el 29 de diciembre, junto con la **154**, pendiente desde noviembre.
- **Cambia quién autoriza:** Caja y Recepción ya no se aprueban solas anulaciones ni descuentos; hace falta el dueño o un encargado.
- **Sin internet funciona de verdad** con la PC del local: el navegador lo bloqueaba. Lo servido durante el corte siempre llega a la caja.
- **El salón se actualiza en vivo**, y descargar el respaldo de un año ya no tumba el servidor.
- **Propina:** sigue apagada de fábrica y encenderla es opción del restaurante. Encendida, se cobra siempre: el comensal no puede quitarla, ni en el pedido compartido de la mesa, donde nunca se sumaba.
- **Cuando un pedido no sale, el motivo queda a la vista** en el teléfono.
- **El dinero cuadra** con anulaciones, con más de mil pedidos y con cantidades como «Q1,250».
- **En el checkout**, lo que escribe el comensal ya no lo pisan sus datos de la vez pasada, y un pedido guardado sin señal no entra solo al día siguiente.
- **Permisos:** cada puesto toca solo lo suyo también en la base, y los costos dejan de ser legibles con la llave pública.

## v0.65.0 · 2026-12-27 · Publicaciones con la estética de cada carta y control total para alguien de confianza
PR #342, #343 y #344. Sin migraciones.

### Atrae clientes: Platillo, Premio y Bienvenida salen con la estética de cada carta
Maqueta aprobada por el dueño el 2026-12-27 (con fotos de clientes: no se guarda en el repositorio).
- **Trece diseños nuevos, en imagen y en video**, con la letra, los colores y las fotos de la carta de cada restaurante, como los de «Pide en línea». Platillo: De película, Lo que trae, El cruce, Ya es hora, Dos palabras, Tres tomas y De galería. Premio: La casa invita, Ya vas aquí y Se destapa. Bienvenida: Tu lugar, Mucho gusto y Primera vez.
- **Reemplazan a los generales** (En redondo, La mordida, El rótulo, La etiqueta, Hola…). Lo que alguien dejó guardado pasa a su equivalente, y lo ya compartido conserva su nombre en las cuentas. En `/antojo` siguen los generales, porque ahí no hay una carta de la cual tomar la estética.
- **Los que piden un dato siguen igual** (Quedan pocas, La hora del antojo, Lo dijo un cliente, Las fechas, Mitad y mitad…).
- **Cada uno sale solo si es cierto y se va a ver bien:** «Lo que trae» pide que la descripción enumere ingredientes; «Ya vas aquí», un platillo que lo acerque al premio; la hora de «Ya es hora» es una a la que ese día está abierto; una foto chica va a «De galería».
- **Premio y Bienvenida ya no necesitan foto:** sin ella salen la campana o la mesa puesta.
- **La luz de la foto se corrige solo si le falta.** Antes se corregían todas y las que ya estaban bien salían quemadas.

### Control total para alguien de confianza
Maqueta: [MAQUETA_CONTROL_TOTAL_2026-12-27](docs/diseno/MAQUETA_CONTROL_TOTAL_2026-12-27.html).
- **Una opción más en «¿Qué trabajo hace?»**, debajo de los puestos, que solo ve el dueño: todo el trabajo del local, incluidas la caja, las ventas, los clientes y agregar personal. En la lista del equipo sale como «Control total».
- **Sigue siendo solo del dueño:** el plan de Leogin, encender funciones, las impresoras, crear accesos con contraseña y cambiar a encargados.

### Entrar con PIN: salen los nombres en cualquier teléfono
- **«¿Quién eres?» en cualquier teléfono o tablet**, con nombre y puesto: tocas el tuyo y marcas tu PIN. Se quitan «escribe tu nombre», la casilla «Es la tablet o la PC del local» y el «Hola, Carlos» que recordaba el teléfono. El enlace de WhatsApp sigue abriendo directo en esa persona.
- **Un teléfono donde entran varios del equipo pide el PIN a los 30 minutos**, como los aparatos del local, sin registrarlo.
- **Como los nombres se ven sin entrar**, un teléfono desconocido tiene 20 intentos de PIN al día por persona. Con «El PIN solo funciona en estos aparatos» encendido, los nombres salen solo en ellos.

## v0.64.0 · 2026-12-27 · El personal entra con su PIN y Atrae clientes en la portada
PR #338, #339 y #340. Sin migraciones.

### El personal entra más fácil
Diagnóstico y maqueta: [MAQUETA_COMO_ENTRA_CADA_QUIEN_2026-12-27](docs/diseno/MAQUETA_COMO_ENTRA_CADA_QUIEN_2026-12-27.html); el dueño decidió que el PIN lo cree el sistema y que se entre desde cualquier teléfono.
- **El PIN lo crea el sistema, al azar.** Al agregar a alguien sale su PIN con un mensaje listo para WhatsApp. Se ve una sola vez; si lo olvida, se le crea otro desde su ficha.
- **Desde cualquier teléfono, sin registrarlo.** El enlace del mensaje ya sabe quién es: «Hola, Carlos» y solo marca su PIN. Las siguientes veces, igual.
- **En su teléfono, el PIN se vuelve a pedir a las 12 horas sin usarlo**, un turno. Mientras tanto, el enlace lo deja directo en su trabajo. En los aparatos del local siguen siendo 30 minutos, porque ahí hay dinero.
- **La tablet del local se registra al entrar**, marcando «Es la tablet o la PC del local». Ya no hace falta que el dueño ponga su contraseña en ella.
- **«¿Quién eres?» enseña nombre completo y puesto**, y en la tablet de Cocina o de Caja salen primero los de ahí.
- **También puede tener PIN quien entra con usuario o correo**, para salir en la tablet y firmar anulaciones.
- **Un encargado solo le crea el PIN a quien no hace más que él.** A los demás se lo crea el dueño.
- **Corregido: la pantalla de Cocina se cerraba sola a los 30 minutos** sin tocarla, y el siguiente pedido no se veía ni sonaba. Ahora aguanta 8 horas desde el último toque; Caja y lo demás siguen en 30 minutos.
- **Corregido:** al salir de una sesión de PIN, su marca se quedaba en el navegador. Quien tuviera PIN y contraseña no habría podido entrar con la contraseña.
- **Corregido:** quien volvía después de un día libre podía entrar sin que se le pidiera el PIN.
- **Corregido:** si el dueño entraba con su correo en la tablet del local y nadie la usaba por más de un día, al abrirla volvía a estar dentro sin contraseña. En su teléfono pasaba después de ocho días. Ahora la sesión vencida sigue vencida.
- **Corregido:** en Personal, los textos de «Dispositivos del local» decían que los aparatos se apuntaban solos, y no era cierto.

### Atrae clientes en la portada de la web
Maqueta aprobada por el dueño el 2026-12-27: [MAQUETA_ATRAE_EN_LA_PORTADA_2026-12-27](docs/diseno/MAQUETA_ATRAE_EN_LA_PORTADA_2026-12-27.html).
- **«Tu platillo, listo para publicar»**, una sección nueva después de «Qué es Leogin». Se ve la foto de un postre y, al llegar, se convierte en anuncio; las miniaturas la enseñan en cinco diseños de «Pide en línea».
- **Lleva a crear la carta gratis** y aclara desde qué plan se reciben pedidos.
- El postre es de Rincón 502, el restaurante de ejemplo, y está modelado en 3D: no es la foto de un cliente.

## v0.63.0 · 2026-12-27 · «Pide en línea» en video y Atrae clientes en la computadora
PR #336. Sin migraciones.

### «Pide en línea»: un solo cartel, también en video
- **El mismo cartel sirve en WhatsApp, Instagram y Facebook.** Dice «Escríbenos MENÚ o toca el enlace de nuestro perfil». Se quitó escoger la red, que confundía; el texto que lo acompaña es uno y lleva el enlace.
- **Los ocho salen también en video**, y cada uno termina en la imagen que se publica. En los del teléfono se ve la carta adentro.
- **Debajo dice lo único que falta hacer:** poner el enlace en el perfil una sola vez y mandarlo a quien escriba MENÚ.

### Atrae clientes en la computadora
Maqueta aprobada: [MAQUETA_ATRAE_CLIENTES_PC_2026-12-26](docs/diseno/MAQUETA_ATRAE_CLIENTES_PC_2026-12-26.html).
- **Redes, en tres columnas:** a la izquierda se elige, al centro se ve el cartel en grande y a la derecha se publica. En una laptop de 1440 × 900 ya no hay que bajar la página para llegar a «Descargar».
- **Los siete días de la semana a la vista**, en lista y con el que está abierto marcado. Los diseños van en cuadrícula, y «+7» abre los demás.
- **«Descargar» y «Copiar imagen»**, para pegarla en WhatsApp Web. El texto con el enlace queda siempre a la vista. En el teléfono sigue «Compartir».
- **«Editar» se abre junto al cartel**, sin perderlo de vista.
- **Imprimir** enseña cada hoja en chico junto a su nombre, y **Mensaje** pone al lado cómo guardarlo.
- **Las pestañas van en gris**, también en el teléfono: antes la elegida casi no se notaba.
- **Corregido:** al volver a Imprimir, la vista previa podía salir rota un momento.
- **Corregido:** en pantallas anchas la página de Imprimir se corría de lado.

## v0.62.0 · 2026-12-26 · «Pide en línea», con la estética de cada carta
PR #334. Sin migraciones. Idea y maqueta aprobadas por el dueño el 2026-12-26; la maqueta usa cartas reales y no se sube al repositorio.
- **Ocho carteles para que se sepa que ya se pide en línea**, armados solos con la letra, los colores, las fotos y los precios de la carta de cada restaurante. Uno es el teléfono con su carta adentro. «¿Aló?», el de «pide sin llamar», queda como el noveno.
- **Dicen cómo llegar según dónde se publican:** en WhatsApp, «Escríbenos MENÚ»; en Instagram, «El enlace está en nuestro perfil»; en Facebook, «Toca el enlace de esta publicación». El texto que los acompaña cambia igual, y debajo dice lo único que falta hacer.
- **Se editan sin empezar de nuevo:** la frase, la foto, el color y dónde se publica valen para los ocho, y cambiar de diseño no los borra.
- **Solo se ofrecen los que se van a ver bien** con las fotos que hay, y ninguno promete pedir si los pedidos en línea están apagados. «En camino» sale solo si se lleva a domicilio.
- **Para imprimir:** el mismo cartel con el código QR, en hoja carta, en la pestaña Imprimir.
- **Ningún cartel de Redes lleva ya la dirección escrita.** Nadie la copia de una foto: en su lugar dice cómo pedir. Lo impreso de antes no cambia.

## v0.61.0 · 2026-12-26 · Avisos con foto y combos en Atrae clientes
PR #332. Sin migraciones. Etapa 3 de la [auditoría](docs/auditorias/AUDITORIA_PUBLICACIONES_ATRAE_2026-12-25.md).
- **Los avisos llevan foto, en publicación y en video:** el premio, los puntos de la primera vez, el horario de hoy y «pide sin llamar». El diseño de antes queda a la par.
- **El combo:** un platillo con una o dos cosas más y su precio. «Poner en mi carta» lo crea en la sección de combos y quien lo pida paga eso.
- **Una fecha que se acerca se anuncia con un platillo**, nunca con el premio.
- **Corregido:** el personal con permiso de Platillos y precios ya puede activar la oferta por horas.
- **Corregido:** el cartel de un combo que ya estaba en la carta dice el mismo precio que la carta, con lo que suman sus partes.

## v0.60.0 · 2026-12-26 · Carteles nuevos en Atrae clientes
PR #330 y #331, en ese orden. Sin migraciones. Auditoría y etapas: [AUDITORIA_PUBLICACIONES_ATRAE_2026-12-25](docs/auditorias/AUDITORIA_PUBLICACIONES_ATRAE_2026-12-25.md).
- **Cuatro carteles nuevos con la foto en grande:** En redondo, Ya está (el menú de esa hora con precios), Dos palabras y La mordida.
- **Ocho más, cada uno con su motivo:** Mitad y mitad, ¿Cuál va hoy?, Con limón, Primero el postre, Viernes, Sale del horno, Las fechas y Lo dijo un cliente.
- **A cada platillo se le ofrecen los que le quedan:** más de diez, sin los que no van con él.
- **Las fechas de aquí tienen su cartel:** Día de la Madre, del Cariño, Nochebuena, fin de año, la quincena y otras. «Tu semana» lo propone cuando se acercan.
- **Rehechos:** Quedan pocas, La hora del antojo y El rótulo. La lotería ya lleva precio, la portada no tapa la comida y las cartas de la lotería entran sin tapar lo escrito.
- **Un solo tamaño, el de publicación (1080 × 1350), en imagen y en video.** Se quita «Estado»: la publicación también se sube al estado y ahí deja lugar abajo para escribir. Vale para los carteles, los avisos, «Hoy toca» y «Carteles gratis».
- **Una reseña sale solo con el platillo del que habla.**
- **Se quitaron la camioneta, el recibo, la noticia, el duelo, la pizarra y la servilleta.** Los que ya se compartieron siguen contando sus pedidos.
- **El cartel del día va con lo que se vende.** Un café no recibe lo mismo que un puyazo, y a las siete de la mañana se anuncia el desayuno.
- **La frase se cambia:** dos o tres listas para ese platillo, o la propia.
- **La foto se mueve y se acerca con el dedo**, y su luz se corrige sola.
- **Color, logo y cómo pedir.** Cinco colores y el de la marca; sale el logo si lo hay y si se lleva a domicilio o se pasa a recoger.
- **«Carteles gratis» en la web** usa los mismos dibujos y también deja cambiar la frase.
- **Corregido:** el primer video de cada sesión salía congelado dos o tres segundos.

## v0.59.0 · 2026-12-25 · Leogin Control, la mensualidad en línea y el pedido programado
PR #317, #319 a #322 y #324 a #328. **Migraciones 224, 225, 226, 227 y 228**, en ese orden y antes del despliegue.

### Leogin Control: el super admin nuevo
PR #324 a #328. **Migraciones 225, 226, 227 y 228**, en ese orden y antes del despliegue, después de la 224. Cómo se usa: [LEOGIN_CONTROL](plataforma/docs/LEOGIN_CONTROL.md).
- **Cinco lugares:** Hoy, Ventas, Clientes, Cobros y Ajustes. Las direcciones de antes llevan a su lugar nuevo.
- **Hoy** dice qué atender primero, en frases y con un botón por asunto.
- **Ventas:** a quién se le quiere vender, en qué va y qué día toca volver. La lista se trae del Excel. La carta de muestra se vuelve la del cliente con el mismo menú, dirección y QR.
- **Las cartas de muestra ya no cuentan como clientes**, no se cobran y no salen en buscadores.
- **Entrar al panel de un cliente es solo mirar** hasta que se pide cambiar algo y se confirma la identidad. Privacidad y términos lo dicen.
- **Un cobro se anula con su motivo; ya no se borra.** Cada cambio deja su nota en la bitácora.
- **Seguridad:** ver y cerrar las sesiones abiertas, quitarle el control a otra cuenta y confirmar con el código lo delicado.
- **Leogin avisa si algo suyo se detiene.** La revisión de cada hora se enciende en Ajustes › Estado del sistema; nace apagada.
- **Leogin Control, su propia app** en `control.<dominio>`, con su ícono, sus avisos y su sesión aparte, sin descargar nada.
- **Se quitaron** visitantes únicos, conversión, «Tus mejores clientes» y la evaluación de precio.

### La mesa en «Comer aquí» y el pedido programado
PR #320. Sin migraciones. Maqueta aprobada: [MAQUETA_PEDIDO_PROGRAMADO_Y_MESA_2026-12-24](docs/diseno/MAQUETA_PEDIDO_PROGRAMADO_Y_MESA_2026-12-24.html).
- **Comer en el local pide la mesa.** Se escribe el número o se escanea el QR sin salir de la carta. El servidor también la exige.
- **Elegir la hora, en dos opciones:** «Lo antes posible» o «Programar». Se quitaron los atajos.
- **El pedido programado enseña su hora en grande** y en qué va; al aceptarlo dice desde cuándo se prepara.
- **El aviso de instalar ya no tapa «Ver carrito».**
- **Arreglos:** la confirmación y el mensaje de WhatsApp dicen la hora programada, el botón de WhatsApp se ve al pedir desde el carrito y, con ratón, la rueda avanza de una en una.

### La mensualidad se paga en línea
**Migración 224** (`224_pago_en_linea.sql`): antes del despliegue, después de la 223. El botón aparece al poner `RECURRENTE_SECRET_KEY` en Render; mientras, todo sigue como hoy. Maqueta aprobada (opción A): [MAQUETA_PAGO_EN_LINEA_RECURRENTE_2026-12-23](docs/diseno/MAQUETA_PAGO_EN_LINEA_RECURRENTE_2026-12-23.html). Cómo encenderlo: [PAGOS_INTEGRACION](plataforma/docs/PAGOS_INTEGRACION.md).
- **Un botón en vez de tres pasos.** «Pagar Q149.00» lleva a la página segura de Recurrente, con tarjeta o transferencia. Se confirma solo, sin comprobante, y si el restaurante estaba en pausa se reactiva. La transferencia directa a la cuenta de Leogin sigue ahí, plegada debajo.
- **Se sabe en qué quedó.** Al volver dice si se recibió el pago, si la transferencia va en camino o si todavía no se ve.
- **No se cobra dos veces.** Hay una sola página de pago por restaurante, y con un comprobante en revisión no se abre ninguna. Si aun así entra dinero que no cuadra, no se pierde: aparece en Super › Finanzas › Comprobantes para devolverlo.
- **Super › Configuración › Soporte** dice si Recurrente quedó conectado y qué falta.
- **La tarjeta no pasa por Leogin.** Se escribe en Recurrente; la página de privacidad ya lo dice.
- **Corregido:** la primera vez abría la página de pago, pero al volver a tocar «Pagar» decía «No se pudo abrir la página de pago», y un pago hecho no se confirmaba.

## v0.58.0 · 2026-12-24 · Atrae clientes que vende, pedido entre amigos, Pedidos más claro y cuatro planes
PR #294 a #302, #304, #307 a #309 y #311 a #316. **Migraciones 220, 221, 222 y 223**, en ese orden y antes del despliegue.

### Pedido entre amigos
PR #316. **Migración 223** (`223_pedido_entre_amigos.sql`): antes del despliegue, después de la 222. Sin ella la carta sigue igual y no ofrece la función. Maqueta aprobada: [MAQUETA_ATRAE_ENTRE_AMIGOS_2026-12-23](docs/diseno/MAQUETA_ATRAE_ENTRE_AMIGOS_2026-12-23.html).
- **Un enlace y cada quien pone lo suyo.** En el carrito, «Pedir con más gente»: se escoge hasta qué hora pueden agregar y se manda al chat del grupo. Quien lo abre escoge de la carta y escribe su nombre, sin cuenta ni descargar nada. Quien pide solo hace los mismos toques de siempre.
- **Paga una persona.** Quien lo abrió ve la lista de todos separada por nombre, la envía y la paga. Después Leogin le dice cuánto le debe cada quien y arma el mensaje con la cuenta.
- **Al restaurante le llega un solo pedido**, «Marcos y 2 más», con los platillos separados por persona en Pedidos, en Cocina y en el papel. Mientras escogen no le llega nada.
- **Se cuida solo.** Si alguien cambia algo justo antes de enviar, se avisa y no se manda; dos toques no lo duplican; los precios los decide el servidor. Es para domicilio y para llevar: en la mesa ya existe el pedido por QR. Los enlaces se borran a los 7 días.
- **Interruptor** en Ajustes › Pedidos y cobro, encendido.
- **La nota del platillo ya no se pierde.** «Sin cebolla» desaparecía del carrito al recargar la página.
- **La carta ya no se ensancha.** Con cinco o más etiquetas de dieta, el último renglón no se partía y toda la carta quedaba más ancha que el teléfono.
- **El recibo del navegador** escribe tal cual lo que puso el cliente en su nombre, dirección y notas, sin interpretarlo como código.

### Atrae clientes dice qué vende y qué publicar cada día
PR #314. **Migración 221** (`221_carteles_que_venden.sql`): antes del despliegue, después de la 220. Plan: [PLAN_ATRAE_DOCE_FORMATOS_2026-12-23](docs/planes/PLAN_ATRAE_DOCE_FORMATOS_2026-12-23.md), etapas 2 y 3.
- **Cuánto vendió cada cartel.** Cada uno lleva su propio enlace; en Redes se ve cuántos lo abrieron, cuántos pedidos trajo y, para quien ve Métricas, cuánto vendió en 30 días.
- **Una oferta que se cobra sola.** En «La hora del antojo» se activa el precio por horas: quien entra por ese enlace lo ve puesto, con el normal tachado, y se quita solo al terminar. El precio lo decide el servidor. No vale desde el QR de una mesa. Quien prefiera cobrarla a mano puede seguir haciéndolo.
- **Hoy toca, con motivo.** La sugerencia dice por qué: quedan pocas, ayer se acabó, a esa hora casi no entran pedidos, hace días que nadie lo pide, se acerca una fecha. «Otra idea» pasa a la siguiente.
- **Tu semana, ya pensada.** Siete carteles listos en Redes, uno por día.

### El cobro de Leogin, sin sorpresas
PR #315. Migración 222, **antes** del despliegue: sin ella no se puede cambiar de plan. No depende de la 221 ni toca cobros que ya existen.
- **El primer cobro nace al contratar.** Vence ese día y ese queda como día de cobro. Antes lo creaba el corte de la mañana siguiente, ya vencido, y quien venía de Gratis debía desde el día en que se registró. Vale para el alta, el cambio de plan y lo que se hace desde Super. Arrepentirse el mismo día sin pagar no deja deuda, y ninguna mensualidad nace vencida.
- **«Suspender ahora» suspende por impago.** Dejan de entrar pedidos, pero la carta y el QR siguen visibles, y el pago lo reactiva solo. Antes escondía la carta y no se deshacía al pagar. Cobranza solo lo ofrece cuando ya pasaron los días de gracia.
- **El dueño en pausa puede pagar.** Su panel le decía «No pudimos abrir ese restaurante»; ahora lo lleva a Mi cuenta › Pagos, con la cuenta, el código y el comprobante. A su personal se le dice que está en pausa, sin contarle la deuda.
- **Correos al dueño.** Tres días antes de vencer, una vez más si sigue pendiente, y cuando se aprueba o se rechaza su pago, con el motivo.
- **Una sola fecha.** Mi suscripción, Mi cuenta y Super dicen el mismo día de cobro, en hora de Guatemala, y hasta cuándo se puede pagar sin que se pausen los pedidos.
- **Super.** «Habilitar manualmente» ya no va dentro de otro formulario.

### El video dice «tu propia app, sin descargar nada»
PR #312. Sin migraciones.
- **Portada y `/video`.** El video de presentación «En su lugar» pasa de 2 min 4 s a 1 min 57 s: va un poco más ágil y suma dos escenas antes del domicilio. «Tu propia página, con tu nombre» y «Tu propia app, sin descargar nada»: el cliente abre la app del restaurante y pide a domicilio desde su casa. Aprobado por el dueño el 23 de diciembre.
- **Capítulos.** Siguen siendo seis; el tercero ahora es «Tu página, tu app y domicilio» y todos saltan a su tiempo nuevo.
- **Archivos en carpeta nueva** (`public/en-su-lugar-agil/`), para que nadie siga viendo el anterior. La portada, el bucle y la imagen de WhatsApp son los mismos. Se retira `public/en-su-lugar/`.

### Atrae clientes: doce formatos, video y carteles gratis
PR #313. Sin migraciones. Plan: [PLAN_ATRAE_DOCE_FORMATOS_2026-12-23](docs/planes/PLAN_ATRAE_DOCE_FORMATOS_2026-12-23.md).
- **Doce formatos para cada platillo.** El rótulo, la camioneta, la lotería, el recibo, ¿qué es?, la noticia, la portada, el duelo, la pizarra del día, quedan pocas, la hora del antojo y la servilleta. Se escogen deslizando debajo de la vista previa, ya con el platillo puesto. Si nadie escoge, sale uno distinto cada día; quien había cambiado la suya con el editor la conserva y «Clásico» sigue ahí. Los premios, los avisos y los platillos sin foto no cambian.
- **En video.** Cada formato se mueve y se descarga como MP4 vertical de unos seis segundos, sin sonido, donde el navegador sabe hacerlo.
- **Cinco formatos piden un dato** (el rival, el almuerzo, cuántas quedan, la oferta, lo que dijo un cliente) y no se comparten sin él. Las reseñas de cinco estrellas se ofrecen solo a quien puede ver Encuestas y salen sin nombre.
- **El texto que acompaña** abre ese platillo en la carta y cuenta como llegada desde el estado.
- **Hoy** sugiere el platillo en el formato del día.
- **`distleogin.com/antojo`.** Los mismos doce carteles para cualquiera, gratis y sin cuenta. La foto no sale del aparato y cada cartel dice dónde se hizo.

### Pedidos más claro: el plano se dibuja solo
PR #311. Sin migraciones. Maqueta aprobada: [MAQUETA_PEDIDOS_RESTAURANTE_VIVO_2026-12-22](docs/diseno/MAQUETA_PEDIDOS_RESTAURANTE_VIVO_2026-12-22.html).
- **El plano dibuja el restaurante.** Al agregar o mover una mesa, la cocina, la barra, la caja o los baños, las paredes, las ventanas y la puerta se acomodan solas alrededor. Una terraza se dibuja con piso de madera y plantas. Quien nunca acomodó su local ve sus mesas en un plano automático. «Acomodar» vive en la propia pantalla de Mesas; se retira el editor aparte de Ajustes.
- **Mesas abre en el plano.** Cada mesa dice cuánto lleva y qué le falta; «Te necesitan» junta lo pendiente, primero lo más urgente, con su botón al lado. Queda la vista de lista; se retiran las fichas.
- **Ahora.** Tres columnas (en el teléfono, una lista) con el pedido que más espera arriba. Se retira la gráfica «Quién espera más». Lo que va tarde y el filtro esconde se avisa en su propio filtro. Lo cerrado del día se abre con un toque, con lo que falta cobrar primero.
- **Cocina.** Comandas más grandes, casilla por platillo, «Por hacer» suma lo repetido y «Por salir» aparta lo que ya está listo. Con varias estaciones, cada una ve lo suyo.
- **Tomar pedido parte del plano.** Tocar una mesa libre abre la carta; tocar una ocupada, su comanda. Las acciones de cada platillo enviado (anular, mover) pasan a «···».
- **Cobrar.** El total en grande y «¿Con cuánto paga?» con los billetes a la mano; al terminar dice cuánto vuelto entregar. Dividir la cuenta es un botón, no cuatro pestañas. Ahora y Caja usan la misma hoja; al entregar un pedido desde Ahora, «Entrega Q23.00 de vuelto» se queda a la vista 10 segundos (antes desaparecía con la tarjeta). Al quedar pagada, se quita solo el aviso «Pide la cuenta».
- **Turno de práctica y Ayuda** describen las pantallas nuevas.
- El aviso de pedidos nuevos ya no tapa «Cobrar mesa» ni «Revisar pedido».

### Correcciones de diciembre (P0, P1 y P2)
PR #307, #308 y #309. Sin migraciones. Detalle y pendientes: [PLAN_CORRECCIONES_DIC_2026-12-22](docs/planes/PLAN_CORRECCIONES_DIC_2026-12-22.md).
- **Un solo dato por función.** La portada, `/planes` y `/descargas` leen de la misma fuente desde qué plan viene cada función: mesas y meseros desde Estándar; pedidos, encargos, cupones, caja e inventario desde Emprendedor; Leogin Escritorio desde Estándar.
- **La demo de mesas ofrece Estándar**, con los días de prueba y el precio vigentes, en vez de Premium.
- **«Pedir de nuevo»** conserva las opciones del platillo, cobra el precio de hoy y dice qué ya no está disponible. Antes lo quitaba sin avisar y podía agregar otro platillo de nombre parecido.
- **Demo.** Abre sin pedido en curso; el que envía el visitante es el que se ve en la barra y en Pedidos. La cocina muestra la modalidad elegida (a domicilio, para llevar o Mesa 4) y el aviso superior ya no tapa las categorías. Las opciones de la malteada, la Margarita y la Rincón Clásica se cargan en producción con `plataforma/supabase/actualizar_opciones_demo_rincon502.sql`.
- **Registro.** Recuerda los días de prueba y el precio de después en los planes de pago, y ofrece ayuda por WhatsApp.
- **Factura electrónica.** La portada, `/planes` y Leo aclaran que Leogin no emite FEL; el recibo impreso dice «Este recibo no es una factura».
- **Textos legales.** Usan el nombre Gratis y dicen cuántos días dura el período de gracia. La compilación falla si queda un `TODO(…)` en ellos.
- **«Más completo»** en Premium en vez de «Más popular».
- **Ejemplos de Rincón 502.** La portada, `/descargas` y la demo toman pedidos, totales y premios del mismo archivo.
- **Carta Clásica.** «Todo» agrupa los platillos por categoría con su título y empieza con los favoritos (de 2 a 4). Aplica a todos los restaurantes con esa estructura.
- **Demo.** La de mesas termina con un resumen de lo que hizo el visitante y ayuda por WhatsApp. Antes de enviar se ve un ejemplo de entrega, envío y pago; solo se puede escribir el nombre.

### Video «En su lugar» en la portada
PR #304. Sin migraciones.
- **Portada.** El video de presentación pasa de «Todo Leogin» (3 min 43 s) a «En su lugar» (2 min 4 s): la regla de la cocina, cada cosa en su lugar, llevada a todo el negocio, con pantallas reales de la demo Rincón 502. Voz y música de ElevenLabs aprobadas por el dueño. Guion y licencia: [GUION_VIDEO_EN_SU_LUGAR_2026-12-22](docs/negocio/GUION_VIDEO_EN_SU_LUGAR_2026-12-22.md).
- **El enlace propio sigue igual.** `/video` abre el reproductor al entrar y, al compartirlo por WhatsApp, enseña su portada: ahora una imagen hecha para eso (`compartir.jpg`, 1200 × 630) que dice que es un video de 2 minutos.
- **En el teléfono.** El video nuevo es horizontal: la ventana lo enseña a todo el ancho, invita a girar el teléfono y ofrece los seis capítulos; acostado ocupa el alto de la pantalla. Se descarga una versión más ligera (18 MB frente a 25 MB en PC). El botón de reproducir ya no tapa el logotipo de la portada.
- **Archivos en carpeta nueva** (`public/en-su-lugar/`), para que nadie siga viendo la portada anterior. Se retira `public/todo-leogin/`.

### Cuatro planes de Leogin
PR #299 a #302. **Migración 220** (`220_cuatro_planes_leogin.sql`). Aplícala antes de desplegar la web con la nueva oferta y verifica la 217 para Compras.

- **Gratis, Emprendedor Q99, Estándar Q149 y Premium Q299.** La portada y Planes conservan el diseño aprobado y muestran los tres planes de pago arriba de la franja Gratis. Se mantienen el 0 % de comisión por venta y los 14 días de prueba sin tarjeta sujeto a las reglas vigentes de elegibilidad.
- **Cupos y funciones por plan.** Emprendedor tiene un usuario, cinco mesas, pedidos, caja e inventario básico. Estándar añade cocina y meseros dentro de tres usuarios y diez mesas. Premium incluye lista de compras, recetas, fidelización, reservas y analítica sin cupo comercial de mesas o usuarios.
- **Cambios de plan.** Se conservan las tarifas ya pactadas y los datos del salón. Una baja con mesas o pedidos que quedarían fuera del nuevo plan pide cerrar esas operaciones primero.

### Leo, rediseñado
Sin migraciones. PR #298.
- **La mascota y el logo son una sola figura.** Leo toma la silueta de «La Comanda», en terracota, con guantes, zapatos y su timbre. Cambia en la web, en la ayuda y en los videos.

### La web se comparte mejor
Sin migraciones. PR #295, #296 y #297.
- **`distleogin.com/video`.** El video de presentación tiene su propio enlace: abre el reproductor al entrar y, por WhatsApp, enseña su portada en vez de la carta de la demo.
- **La carta con foto vuelve a verse al compartirla.** Con un platillo favorito con foto, la tarjeta pesaba entre 575 y 943 KB y WhatsApp la descartaba sin avisar. Ahora es un JPEG ligero de la misma medida.
- **Un enlace compartido muchas veces a la vez no satura el servidor.** Las tarjetas se dibujan de una en una y las últimas se guardan en memoria.

### El kiosko muestra el número de pedido
PR #294. Sin migraciones.
- **Al confirmar en el kiosko se ve el número de pedido.** Desde el rediseño de la carta (9-dic) la hoja se cerraba sola y saltaba a «Pedidos», que en el kiosko sale vacío («Aún no tienes pedidos»): el cliente no veía su número y la pantalla no volvía sola al menú. Ahora se queda la confirmación con el número y el aviso de que lo llaman al mostrador; a los 45 s vuelve sola al menú.
- **«Hacer otro pedido» deja el kiosko limpio.** Era un enlace a la misma página y no hacía nada; ahora recarga, como el regreso automático.
- En el kiosko la confirmación ya no dice «Te avisamos aquí»: ese aparato no sigue el pedido.

## v0.57.1 · 2026-12-16 · Auditoría externa: cola sin conexión segura y un cobro, una vez

### Un cobro, una vez (auditoría externa H99, H113 y H50)
Sin migraciones: usa la función de cobro único de la 207, ya aplicada en producción.
- **Servicio ya no cobra dos veces un pedido para llevar.** Si se guardaba el pago y fallaba la entrega, volver a tocar «Cobrar» anotaba otro pago (Q150 por una venta de Q75); dos toques a la vez, igual. Ahora cobra con la misma función que Pedidos: bloquea el pedido y solo cobra lo que falte.
- **El kiosko no deja confirmar dos veces el mismo pedido.** Tras un corte, el pedido pendiente se reenviaba a escondidas y el carrito seguía lleno, listo para confirmarlo otra vez. Si el carrito es justo el de ese pedido, ahora se retoma en pantalla («Aún no se envía» y luego la confirmación con su número), como en la carta.
- **La mesa compartida no suma dos veces la misma sopa.** Repetir «Sumar lo mío a la mesa» tras perder la respuesta duplicaba la línea. Cada intento lleva su identidad y el servidor ignora lo que ya entró; pedir otra sopa a propósito sigue funcionando.

### Agente 0.8.1: la cola sin conexión ya no se pierde
Sin migraciones. Solo el agente de impresión (`agent-v0.8.1`); hay que publicarlo para que llegue a las PC. Corrige los dos P0 de la auditoría externa del 16-dic (H1 y H84).
- **Una lectura fallida ya no borra los pedidos pendientes.** Si el antivirus o un respaldo tenían ocupado el archivo del hub un instante, el agente lo leía como vacío y al refrescar la carta guardaba una cola vacía. Ahora reintenta la lectura y, si sigue fallando, no escribe nada.
- **El hub ya no confirma un pedido que no guardó.** Si no puede guardarlo, responde «no se pudo» sin imprimir, y el teléfono del mesero o del comensal lo conserva en su propia cola para reintentarlo.
- **Archivo dañado.** Si el archivo del hub no se puede interpretar, se aparta una copia íntegra para recuperarla a mano y el hub sigue funcionando.
- `npm test` del agente suma 8 comprobaciones que repiten ambos fallos.

## v0.57.0 · 2026-12-15 · Programar pedido con rueda en la carta
Sin migraciones. Maqueta aprobada (versión B3): [MAQUETA_PROGRAMAR_PEDIDO_2026-12-15](docs/diseno/MAQUETA_PROGRAMAR_PEDIDO_2026-12-15.html).
- **Adiós a la sopa de horas.** «Programar» en el checkout ya no muestra pastillas de día que se salen de la pantalla ni hasta 54 casillas de hora en una caja con scroll propio. Ahora hay atajos de un toque («En 1 hora», «Cena de hoy», «Almuerzo mañana»), la semana en 7 columnas con los días cerrados tachados y una rueda compacta de hora y minutos.
- **El momento del día a la par de la hora.** Junto a la rueda dice 🌅 Desayuno, ☀️ Mediodía, ☕ Tarde o 🌙 Noche, y cambia solo al girar.
- **Sin pasos de más.** Al elegir «Programar» la rueda ya marca la primera hora libre; al cambiar de día se conserva la hora si existe, y los minutos que no se pueden pedir se saltan solos. Las horas siguen saliendo del horario del local y el servidor las vuelve a validar.

## v0.56.0 · 2026-12-15 · Sonidos de Leogin grabados
Sin migraciones. Maqueta para oír antes y después: [MAQUETA_SONIDOS_LEOGIN_OPUS_2026-12-14](docs/diseno/MAQUETA_SONIDOS_LEOGIN_OPUS_2026-12-14.html).
- **Una familia sonora propia.** Los avisos dejan de ser pitidos sintetizados: marimba, celesta, campana, taza y bloque de madera grabados con ElevenLabs y afinados en do mayor sobre el motivo de Leogin (do·sol·la). Pedido nuevo, llamar al mesero, comanda en cocina y pedido enviado del comensal suenan distintos entre sí pero de la misma casa.
- **Cocina distingue lo urgente.** Una comanda cancelada u olvidada tiene su propio aviso (bloque de madera y dos notas que bajan) en vez de reutilizar el del mesero.
- **Nunca se queda callado.** Si el archivo no carga a tiempo, suena la versión sintetizada con las mismas notas; los cinco archivos pesan unos 89 KB en total y el service worker los guarda.

## v0.55.0 · 2026-12-14 · Acento neutro, aviso nuevo y barra plegable
Sin migraciones. Maqueta aprobada: [MAQUETA_NEUTRO_AVISO_BARRA_2026-12-14](docs/diseno/MAQUETA_NEUTRO_AVISO_BARRA_2026-12-14.html).
- **Negro como color principal en todo Leogin.** Botones, pestañas activas y el «+» pasan a tinta (negro en claro, hueso en oscuro). El coral se queda en los detalles: la rayita de la sección activa, puntos, foco y todas las casillas. La carta del comensal y la web pública no cambian.
- **Un aviso que se lee.** El aviso de Cocina salía a media pantalla con letra verde oscura ilegible. Ahora todos los avisos del panel salen abajo, encima de la barra, en colores invertidos, con título, detalle y «Deshacer» grande; se pausan al pasar el puntero y se cierran con Escape o deslizando hacia abajo.
- **Barra lateral plegable en PC y tableta.** Se pliega a solo iconos con el botón junto al nombre o Ctrl/⌘+B; cada icono dice su nombre al pasar el puntero. Se recuerda en cada aparato y Tomar pedido aprovecha el espacio.

## v0.54.0 · 2026-12-14 · Pedidos estables al cargar (auditoría del 12-dic, bloque 4)
Sin migraciones.
- **Las pantallas ya no saltan al abrir.** Ahora, Mesas, Tomar pedido y Cocina llegan del servidor en su forma: la vista elegida, el ancho, el modo cocina y la hora ya vienen puestos. Cocina pasa de 0,022 de desplazamiento a 0, y Tomar pedido de 0,18 a 0 al cambiar de tamaño de ventana.
- **La conexión es un punto, no un bloque.** «En vivo» va junto a la hora; mientras conecta no se muestra nada, y el aviso de respaldo solo sale si pasan 10 s sin conexión.
- **Esqueletos con la forma de cada pantalla**, también en Cocina y Tomar pedido, que antes no tenían.
- **Todo se toca con el dedo.** En el teléfono y la tableta, cada control de Pedidos mide al menos 44 px, y 48 en Cocina. Con ratón, el panel conserva su tamaño. La comanda de Ahora no cambia de aspecto.
- **Los toques responden.** Los botones de Tomar pedido y Mesas se notan al presionar, las pestañas muestran que están abriendo y «Aceptar» de un programado ya no acepta dos veces.

## v0.53.0 · 2026-12-14 · Pedidos más rápidos, sólidos y con camino de vuelta (auditoría del 12-dic, bloques 1 a 3)

### Pedidos con camino de vuelta (auditoría del 12-dic, bloque 3)
Sin migraciones.
- **Ahora · Mesas · Cocina en las tres pantallas.** Tomar pedido y Cocina ya no se quedan sin pestañas; a pantalla completa, Cocina lleva «← Pedidos» (48 px), que además sale de ese modo.
- **«← Mesas» en Tomar pedido** cuando se llegó desde el tablero de Mesas, y «Agregar» abre directamente la carta de esa mesa.
- **Atrás cierra la hoja abierta** (Mesas en el teléfono, Tomar pedido y «Más») en vez de salir de la pantalla.
- **«+ Nuevo pedido» en la PC (tecla N)**, a la derecha de los filtros de Ahora, para quien puede tomar pedidos. En el teléfono sigue el «+» de abajo. Ctrl K encuentra «nuevo pedido» y «para llevar».

### Pedidos más sólidos (auditoría del 12-dic, bloque 2)
Sin migraciones.
- **Cocina no se queda callada.** Una comanda nueva suena aunque se haya caído la conexión en vivo, y la que nadie acepta se recuerda cada 45 s pasado el primer minuto.
- **Cocina no pierde toques.** Cada plato tocado se ve marcado al instante y se guarda en orden; la comanda ya no se bloquea entera mientras responde el servidor.
- **La cuenta de Mesas está al día.** Se vuelve a pedir cuando cambia el total o los platos, y ya no se queda en «Cargando la cuenta…».
- **Mesas aguanta la red caída.** Cada mesa lleva su propio «en curso» y, si una acción falla, avisa y libera el botón.
- **Asignar repartidor avisa si falla.** Si no se guarda, la tarjeta lo dice y vuelve al repartidor que tenía; antes se quedaba mostrando uno que no se había guardado.
- **Sin pedidos duplicados del mesero.** Si el mismo pedido llega dos veces, el segundo devuelve el que ya existe.
- **Los errores se ven.** Si no se pueden leer las mesas, la pantalla lo dice con «Intentar de nuevo» en vez de pintar el salón vacío; Cocina y Tomar pedido tienen su propia pantalla de error.

### Pedidos más rápidos (auditoría del 12-dic, bloque 1)
**Migración 219** (`219_indices_pedidos_vivos.sql`, solo índices). Se puede aplicar antes o después de desplegar. Auditoría: [AUDITORIA_PEDIDOS_PROFESIONAL_2026-12-12](docs/auditorias/AUDITORIA_PEDIDOS_PROFESIONAL_2026-12-12.md).
- **Ahora responde al instante.** «Marcar listo», «Servido» y los demás avances mueven la comanda en cuanto se tocan (antes, 5 s). «Deshacer» sigue igual: el cambio sale al servidor a los 4 s y, si se deshace antes, no sale nada. La comanda no cambia de diseño.
- **Menos peticiones.** Un toque en Ahora pasa de 30 peticiones a 1, en Mesas de 29 a 2 y en Cocina de 30 a 3. Los cambios que llegan en vivo se aplican sin volver a leer la pantalla, el eco de la propia acción ya no provoca otra lectura y los enlaces del menú se precargan al acercar el dedo o el puntero, no tras cada cambio.
- **Canales en vivo por restaurante.** Cada aparato recibe solo los eventos de su local.
- **La sesión ya no frena los toques.** La renovación de la sesión va por una ruta propia y no hace esperar a los botones.
- **El costo de los platillos ya no llega a la pantalla del mesero.**
- **Índices** para los pedidos abiertos, los entregados, las salidas de cocina y los anulados.

## v0.52.0 · 2026-12-12 · «El pase»: colores del panel y arreglos de comanda y riel
Sin migraciones. Pedidos, Mesas y Cocina se quedan con la forma del rediseño, pero vuelven a los colores y las letras del resto del panel (decisión del dueño).
- **Colores del panel.** Se quita la paleta de papel crema y tinta negra: el fondo vuelve al del resto del panel, las tarjetas son blancas, «Tomar pedido», los filtros elegidos y la mesa que pidió la cuenta usan el coral del panel, y los estados usan los colores de siempre (azul nuevo, ámbar en cocina, verde listo, rojo tarde). Se quitan también las letras Bricolage Grotesque e Instrument Sans y las pestañas propias. Cocina vuelve a sus propios colores.
- **Tema oscuro.** Todo sigue el interruptor claro/oscuro. Antes Pedidos salía en papel con las reglas del tema oscuro encima, y Cocina en claro salía oscura: la mezcla de colores. Cocina cambia en vivo, sin recargar.
- **Texto sobre rellenos.** Los rellenos con texto blanco (reloj y marcas en rojo o azul, botón de etapa) pasan AA en los dos temas.
- **La comanda.** Las muescas caen en la línea punteada (estaban a 62 px fijos y mordían el título) y vuelven la sombra y el aro rojo de «pasado de tiempo», que la máscara recortaba.
- **El riel.** Las marcas ya no se enciman: con nueve pedidos pasados del doble se veían tres. En el teléfono la pista es más alta para que los puntos no se pisen.
- **Mesas.** La mesa que pidió la cuenta muestra su número, y la mesa libre del plano se distingue en oscuro.
- Al navegar, la pantalla ya no sale un instante con el aspecto de la anterior.

## v0.51.0 · 2026-12-12 · Pedidos con «El pase» (piloto del rediseño)
Sin migraciones. Maqueta: [MAQUETA_PEDIDOS_REDISENO_2026-12-12](docs/diseno/MAQUETA_PEDIDOS_REDISENO_2026-12-12.html). Ignora a propósito el sistema visual de `leogin-diseno` (decisión del dueño); el plan para el resto de Leogin va aparte (PR #279).
- **Papel y tinta, un color por etapa** (los colores se retiraron en los arreglos de arriba; queda un color por etapa). Ahora, Mesas y Tomar pedidos pasan a papel cálido y tinta; cobalto = Nuevos, azafrán = En cocina, verde = Listos, tomate = pasado de tiempo. Letras Bricolage Grotesque e Instrument Sans, solo en el área de personal.
- **El riel del tiempo.** Arriba del tablero, cada pedido es una marca: más a la izquierda, más pasado del límite de su etapa. Tocar una marca lleva a su comanda. En el teléfono va en puntos.
- **La comanda.** Nombre grande («Mesa 4», «Para llevar · Carlos», «A domicilio · Zona 10»), reloj que se pone azafrán y luego tomate, barra de edad y un solo botón del color de su etapa. El número del pedido sigue abriendo el historial.
- **Mesas con un color por lo que le falta.** Libre punteada, por atender en cobalto, esperando comida en azafrán, comiendo en blanco y «Pidió la cuenta» en negro, lo más urgente del salón. Vale en la lista, las fichas y el plano, con una leyenda corta de los estados que hay en ese momento. Los montos van en la letra del mundo.
- **Cocina en oscuro**: se mira de lejos y con calor. El botón principal es verde «Listo». (Desde los arreglos de arriba sigue el interruptor claro/oscuro y vuelve a sus colores.)
- **Cómo se aísla:** `lib/mundo-pase.ts` dice qué rutas usan el mundo nuevo; el atributo va en `<html data-mundo>` para que hojas y diálogos también cambien. El resto del panel no cambia.

## v0.50.0 · 2026-12-12 · Pedidos en dos formas, carta rediseñada, lista de compras y puntos por platillo

### Pedidos en dos formas: Directo y Por etapas
**Migración 218** (`218_entregar_sin_listo.sql`). Aplícala **antes** de desplegar: sin ella, «Quien prepara también entrega» falla al avanzar un pedido desde «En cocina» («Ese paso no corresponde…»); lo demás funciona. Maqueta: [MAQUETA_PEDIDOS_DOS_MODOS_2026-12-12](docs/diseno/MAQUETA_PEDIDOS_DOS_MODOS_2026-12-12.html). Registro: [REGISTRO_PEDIDOS_DOS_FORMAS_2026-12-12](docs/registros/REGISTRO_PEDIDOS_DOS_FORMAS_2026-12-12.md).
- **Ajustes › Pedidos y cobro › ¿Cómo trabaja tu equipo?** Dos formas ya armadas, **Directo** (fondas, mostrador) y **Por etapas** (salón con meseros), que mueven juntas cinco respuestas: los pedidos en línea pasan solos a cocina, hay pantalla en la cocina, cocina solo ve lo confirmado, quien prepara también entrega y registrar la limpieza de la mesa. Si se cambia una a mano, dice «Personalizado». El paso de limpieza se mudó aquí desde Ajustes › Salón. Los restaurantes existentes quedan como estaban.
- **Entregar sin «Listo».** Con «Quien prepara también entrega», la tarjeta en «En cocina» ofrece directamente «Servido en mesa», «Entregar y cobrar» o «Salió a entregar». `ready_at` queda vacío: los tiempos de cocina solo cuentan lo que sí se marcó.
- **Pedidos: Ahora · Mesas · Cocina.** «En vivo» pasa a «Ahora». Mesas y Tomar pedidos son una sola pestaña «Mesas» (la pantalla de servicio si el plan la trae; si no, el tablero). Cocina desaparece si el local no tiene pantalla allá. Ahora y Cocina usan los mismos nombres de etapa: Nuevos, En cocina y Listos.
- **Servicio: sentar sin pedir.** Desde la hoja de una mesa libre se anotan las personas y la mesa queda «Sin pedir»: lo único que solo hacía el tablero de Mesas.
- **«Cerrados hoy» dice cuántos faltan por cobrar.** Lo entregado sin cobrar ya no se queda escondido en la sección plegada.
- **Arreglo: segunda ronda rápida.** Una ronda enviada en el segundo en que la anterior de la misma mesa se confirmaba se quedaba en el carrito sin aviso. Ahora sale.
- **Sin cambios:** «Revisar pedido» sigue antes de enviar a cocina (decisión del dueño).

### Programación sin recalcular la semana al abrir la carta
Sin migraciones ni cambios visuales.
- **Carta y checkout:** comprueban si existe una hora programable y terminan en la primera válida. Antes generaban todas las opciones y etiquetas de siete días solo para decidir si podían mostrar la programación.
- **Al confirmar:** se valida la hora elegida directamente contra los mismos límites, intervalos y horarios, con datos actuales. El selector conserva la lista completa.
- **Fechas:** se reutilizan hasta 64 motores de formato por idioma/zona/opciones; las fechas y la disponibilidad se recalculan siempre. [Mediciones y pruebas](docs/auditorias/AUDITORIA_PROGRAMACION_Y_CARGA_2026-12-11.md).

### Carga de la carta y del panel
Sin migraciones ni cambios visuales. [Mediciones y validación](docs/auditorias/AUDITORIA_CARGA_Y_CONSULTAS_2026-12-10.md).
- **Carta:** lee restaurante y tema juntos, comparte las lecturas de platillos/metadatos y empieza puntos, cupones, reparto y conexión local junto con la carta. La disponibilidad del campo de cupón pasa de dos consultas sucesivas a una.
- **Panel:** lee aparato, precios y membresías en paralelo. Pedidos reutiliza restaurante y tema del contexto de la petición; Catálogo reutiliza la configuración del restaurante. Se conservan controles de acceso y datos frescos.

### Lista de compras (fase 1)
**Migración 217** (`217_lista_de_compras.sql`). Aplícala **antes** de desplegar: sin ella la pantalla dice «Compras todavía no está lista» y no rompe nada más. Plan: [PLAN_LISTA_DE_COMPRAS_2026-12-07](docs/planes/PLAN_LISTA_DE_COMPRAS_2026-12-07.md).
- **`Menú › Compras`.** Para Premium y Pro (con «Recetas e ingredientes»). Arma la lista con lo que falta para llegar a «Tener siempre» de cada insumo y platillo con existencia, redondeado a como se compra (caja, bolsa, paquete), agrupada por proveedor y con el gasto aproximado.
- **En el mercado.** Se marca lo comprado con un toque, se corrige la cantidad o el precio, se agrega algo a mano y se comparte por WhatsApp. Sin señal, lo marcado queda en el teléfono y se envía al volver.
- **Contar y guardar.** «Contar» fija la existencia (queda en el kárdex como conteo) y rearma la lista. «Guardar lo comprado» crea una compra recibida por proveedor, sube la existencia y recalcula el costo promedio. «Proveedores» pasa al «⋯» de Compras.
- **Encargado.** El puesto trae ahora la tarea «Proveedores y compras», así que el encargado también lleva la lista. A los encargados ya guardados el dueño se la marca en su ficha.

### Rediseño nativo del menú digital y tema por defecto Leogin
Sin migraciones.
- **Navegación nativa y 3 columnas en PC.** Barra inferior fija de 4 pestañas (**Menú**, **Pedidos**, **Puntos**, **Cuenta**) cuyas etiquetas nunca se ocultan; cuando hay artículos en la bolsa, aparece una píldora flotante encima con cantidad, pronóstico de puntos y total. En escritorio, el riel izquierdo y **Tu pedido** (con miniaturas) permanecen visibles al cambiar entre pestañas, sin cortinas de pantalla completa.
- **Modalidad desde el segundo 1 e información del local.** Nueva cápsula superior para elegir A domicilio, Para llevar o Mesa (con el botón de mesero integrado al costado cuando hay QR) y botón `ⓘ` en la cabecera con horarios, dirección, Google Maps, WhatsApp e idioma. Carril unificado *Para pedir rápido* y stepper inline en tarjetas simples.
- **Bolsa unificada y Checkout Express en hoja.** Miniaturas, pronóstico de puntos, selector limpio `Mi pedido | Mesa N` en mesa compartida y confirmación de pedido dentro de la misma hoja sin recargar página (`/checkout` sigue como respaldo).
- **Pedidos (Comanda Viva), Puntos (Tarjeta del Club) y Cuenta limpia.** Seguimiento protagonista en vivo con riel horizontal, avance de platos, corte de ticket y *Pedir de nuevo* en 1 toque; tarjeta de club con barra hacia el próximo premio, reglas (`¿Cómo gano?`), separación de premios canjeables vs próximos e historial de movimientos; perfil personal con filas *tocar para editar* (mapa montado solo en su hoja) sin accesos de billetera Leogin.
- **Nuevo diseño insignia `Leogin` por defecto.** Nueva paleta `leogin` con la estética de la web pública («La comanda viva»: papel `#f5f0e6`, tarjetas `#fffcf5`, tinta `#17161a`, coral `#c2542f`, grano de papel y tipografía `Unbounded` + `Instrument Serif` + `JetBrains Mono`), aplicada por defecto a restaurantes nuevos y a la demo en vivo.

### Que pidan por Leogin: el regalo antes de pedir, Atrae en dos pasos y «Te extrañamos»
Sin migraciones. Maqueta aprobada: [MAQUETA_QUE_PIDAN_POR_LEOGIN_2026-12-08](docs/diseno/MAQUETA_QUE_PIDAN_POR_LEOGIN_2026-12-08.html) (§1, §2, §3 e I2).
- **El regalo, arriba de la carta.** Con Lealtad configurada, pedidos en línea y entrada con Google, quien no ha entrado ve «20 puntos de regalo · Entra y tu primer pedido suma el doble» (según lo que el restaurante tenga) con el botón de Google ahí mismo. La «×» la quita 7 días en ese teléfono. Quien ya entró ve solo su saldo, que abre los premios.
- **Al pagar, cuántos puntos da este pedido.** Encima de «Confirmar pedido»: sin cuenta, «Con tu cuenta, este pedido suma 4 puntos · si es tu primer pedido aquí: el doble y 20 de regalo (28 en total)» y el botón de Google (vuelve al pago con su carrito); con cuenta, una línea. Misma regla que acredita el servidor.
- **Se apaga en Lealtad › Reglas** («Invitar a entrar desde la carta y al pagar»), encendido por defecto; va en `module_settings.loyalty.regaloEnCarta`. Cambiar el doble del primer pedido ya refresca la carta.
- **Atrae clientes › Redes en dos pasos.** Primero «¿Qué quieres publicar?» (Platillo, Premio, Bienvenida, Pide sin llamar, Horario de hoy, cada uno con su muestra y «Hoy» en el que conviene); al tocar Platillo, «¿Cuál platillo?» con buscador, el sugerido de hoy, los más pedidos y toda la carta. La pieza abierta muestra el elegido con «Cambiar». En PC, dos columnas.
- **Clientes › Te extrañamos.** Quienes tienen puntos, teléfono y más de 30 días sin pedir, de más a menos puntos. Cada uno con WhatsApp y un mensaje con su saldo real y lo que le falta para el premio más cercano. Uno por uno, nada sale solo; al escribirle sale de la lista 30 días en ese aparato.

### Puntos por platillo en la carta y barra de navegación en la Vitrina
Sin migraciones. Maqueta aprobada: [MAQUETA_PUNTOS_POR_PLATILLO_Y_BARRA_VITRINA_2026-12-08](docs/diseno/MAQUETA_PUNTOS_POR_PLATILLO_Y_BARRA_VITRINA_2026-12-08.html).
- **Cuántos puntos da cada platillo.** Con Lealtad activa y configurada, cada platillo dice «+5 pts» junto al precio (sobre la foto, en la Vitrina) y al abrirlo, «Con este platillo sumas 5 puntos». Es la misma regla con la que se acredita el pedido: los puntos propios del platillo si los tiene, si no los de la regla general, hacia abajo; si no llega a 1 punto no se dice nada. Va encendido por defecto y se apaga en Lealtad › Reglas («Mostrar en la carta cuántos puntos da cada platillo»); se guarda en `module_settings.loyalty.puntosEnCarta`.
- **Vitrina con barra de abajo.** Menú, Pedidos, Puntos y Cuenta, la misma barra de la carta común; antes estaban detrás de los «⋯» de arriba y nadie las encontraba. El carrito no se mueve: «Bolsa · N» sigue arriba y la píldora «Ver carrito →» sube sobre la barra. El «⋯» queda solo con el idioma. Sin pedidos ni puntos no hay barra; en kiosko tampoco.

### Accesos del primer día: enlace de la carta, Atrae clientes e instalar
Sin migraciones.
- **Enlace de la carta en Hoy.** Quien acaba de crear su restaurante ve, en su primera pantalla, el enlace de su menú digital con «Copiar enlace» y «WhatsApp». Antes solo se podía copiar entrando a Atrae clientes.
- **Atrae clientes sale de Ajustes.** Pasa a ser pestaña de Clientes (y aparece en «Más» del teléfono bajo Clientes). Misma pantalla, mismo permiso; las guías y el tutorial dicen la ruta nueva.
- **Instalar la carta, siempre con una salida.** El aviso solo salía en Android con Chrome y en Safari de iPhone. Ahora también en PC (Chrome/Edge), en cualquier navegador de iPhone/iPad y, en Android donde el navegador no avisa (el de WhatsApp o Instagram, Firefox, Samsung), a los 8 s muestra los pasos a mano.

### Atrae clientes elegible y editable · premios con foto
Sin migraciones. Plan: [PLAN_ATRAE_Y_PUNTOS_2026-12-08](docs/planes/PLAN_ATRAE_Y_PUNTOS_2026-12-08.md). Maqueta aprobada: [MAQUETA_ATRAE_Y_PUNTOS_2026-12-08](docs/diseno/MAQUETA_ATRAE_Y_PUNTOS_2026-12-08.html).
- **Premios con foto.** Un premio es «un platillo de tu carta» (con su foto, que se mantiene al día) u «otra cosa» con foto propia. Puntos sugeridos según el precio, vista de cómo lo verá el cliente, lista con miniaturas y canjes de los últimos 30 días, y «Empieza con estos tres» cuando no hay ninguno.
- **Corregido en Lealtad.** El resumen contaba solo los descuentos a mano y no los premios canjeados desde la carta; al guardar un premio no se comprobaba que el platillo fuera del restaurante.
- **Atrae clientes › Redes es una galería.** Una pieza por cada platillo (cualquiera, no solo el más pedido), una por premio y los avisos (bienvenida, «Pide sin llamar», «Hoy abrimos…»), con filtros y la sugerida de hoy marcada. Se quita «Otra idea»: el dueño elige.
- **Editar sin complicarse.** Frase, título, estilo (foto completa, color liso o foto en tarjeta), cinco colores, foto de la carta o del teléfono (no se sube) y si se ven precio y puntos. Cualquier pieza sale en estado (9:16) o publicación (4:5). Lo editado se guarda en el aparato. «Hoy toca» sale como se editó y «Más ideas» abre la galería.

## v0.49.0 · 2026-12-08 · Atrae clientes: que el comensal pida por Leogin
**Migración 215** (`supabase/migrations/215_origen_del_pedido.sql`): se aplica **antes** del despliegue. Si el código llega primero, el pedido sale igual y solo se pierde la cifra de qué pieza lo trajo. En todos los planes. Plan: [PLAN_ATRAE_CLIENTES_2026-12-07](docs/archivo/planes-cerrados/PLAN_ATRAE_CLIENTES_2026-12-07.md). Maquetas aprobadas: [MAQUETA_ATRAE_CLIENTES_2026-12-07](docs/diseno/MAQUETA_ATRAE_CLIENTES_2026-12-07.html) y [fase 5](docs/diseno/MAQUETA_ATRAE_CLIENTES_FASE5_2026-12-07.html).
- **Piezas listas con los datos del restaurante.** Atrae clientes (antes «QR») arma la imagen para el estado de WhatsApp con su premio, su platillo estrella, su bienvenida o «pide sin llamar», el cartel para la mesa y el mensaje para sus contactos. Cada pieza lleva un «hecho con leogin» discreto; el mensaje de WhatsApp no.
- **Tarjetitas para la bolsa.** Ocho por hoja carta, con QR y dirección, para pasar a la carta propia a quien pidió por teléfono, en el mostrador o por una app con comisión.
- **Pie del recibo.** El recibo de caja que imprime la PC principal invita a pedir en línea y dice los puntos: «esta compra te habría dado X puntos» o «Sumas X · llevas Y». Se apaga en Mi PC.
- **Cuánto trae cada pieza.** Los enlaces llevan `?o=estado`, `bolsa`, `ticket` o `mensaje` (sin datos personales); el pedido guarda de dónde vino. El dueño lo ve al pie de cada pestaña («12 pedidos llegaron por tu mensaje en los últimos 30 días») y en Métricas.
- **«Hoy toca» en Hoy.** Los días en que nadie compartió nada, Hoy sugiere la pieza del día con «Compartir» (en el teléfono) o «Descargar» (en la PC) y «Otra idea». Desaparece hasta mañana al compartir, descargar o tocar «Hoy no». Sin notificaciones.

## v0.48.0 · 2026-12-07 · Portada nueva «La comanda viva», video «Todo Leogin» y asistente Leo

### Portada nueva «La comanda viva»
- **Portada.** La web pública (dominio raíz) se rediseña: el hero trae un pedido de verdad que se hace, se cocina y se cobra sin salir de la primera pantalla; una escena fija cuenta la noche entera con comandas; el precio se lee como un recibo. Mismo titular, marca y paleta de Leogin. Con teclado, lector de pantalla y «reducir movimiento» funciona sin trucos de animación; axe sin violaciones de 320 a 1440 px.
- **Para quien no es técnico.** Nuevas secciones «Qué es Leogin» (hoy sin sistema contra con Leogin, y cómo funciona en cuatro pasos), «Qué incluye» (nueve tarjetas con dibujo y plan) y «Empezar toma unos minutos» (tres pasos), todo con palabras de todos los días.
- **Sin cobro de implementación.** La web ya no anuncia un cobro por la configuración asistida: dice siempre «Te ayudamos a configurarlo sin costo», y el valor de fábrica de Estándar y Premium pasa de Q300 a Q0. El campo interno de la ficha del restaurante no cambia.
- **Técnico.** El proxy reescribe `/` del dominio raíz a `/portada`, así su CSS no viaja con la carta de los restaurantes (que comparte `/`). `landing.tsx` queda como respaldo. Dependencias nuevas: `gsap` y `lenis` (se cargan solo en pantallas anchas con puntero fino). Sin migraciones.

### Video «Todo Leogin» en la portada
- **Portada: se veía la imagen vieja.** Quien ya había visitado la web seguía viendo la imagen de portada del video anterior hasta el reproducir, porque el navegador guarda 31 días las imágenes optimizadas y la dirección no había cambiado. Los archivos pasan de `public/un-lugar/` a `public/todo-leogin/` para que todos descarguen los nuevos. Sin migraciones.
- **Portada.** El video de presentación de 50 s se reemplaza por «Todo Leogin» (3 min 43 s): qué es Leogin y todo lo que abarca, con pantallas reales de la demo Rincón 502. Horizontal en pantallas anchas y vertical nativo (9:16) en el teléfono; con la voz del dueño (clonada en ElevenLabs) y música generadas con ElevenLabs (licencia por confirmar antes de fusionar). Sin migraciones. Guion y cómo se genera: [GUION_VIDEO_TODO_LEOGIN_2026-12-05](docs/negocio/GUION_VIDEO_TODO_LEOGIN_2026-12-05.md).

### Asistente Leo
- **Web y panel.** Leo responde preguntas frecuentes, reconoce variantes de escritura y orienta hacia las guías y la atención de Leogin. Las respuestas comerciales usan las tarifas configuradas.
- **Privacidad.** Las consultas nuevas de Ayuda no se guardan ni se incorporan al borrador de contacto. Los registros anteriores siguen sujetos a su tratamiento existente.
- **Diagnóstico de pedidos.** Se inicia a petición, consulta el restaurante de la sesión y limita la frecuencia. No requiere migraciones nuevas.

## v0.47.0 · 2026-12-03 · Encargos y galería de trabajos realizados
**Migraciones 211 y 212**. Aplica ambas en orden antes del despliegue. La 211 crea las tablas con RLS y candado de segundo factor. La 212 hace cumplir el cupo diario incluso con confirmaciones simultáneas. Maqueta aprobada: [MAQUETA_ENCARGOS_Y_GALERIA_2026-12-02](docs/diseno/MAQUETA_ENCARGOS_Y_GALERIA_2026-12-02.html).
- **Galería visible en la carta.** Los locales con encargos muestran arriba el selector «Para hoy | Por encargo» (o entran directo a la galería si marcan «Solo trabajamos bajo encargo»). Cada pieza admite ocasión, porciones y precio flexible (`Q265`, `Desde Q340` o `Cotizar`). Disponible como vitrina pública desde Básico (`Q0`).
- **Solicitudes desde la carta.** Desde En línea (`Q75`), el comensal puede encargar un trabajo anterior («Encargar uno como este») o cotizar una idea nueva con hasta 2 fotos de referencia. En ambos casos elige fecha según la anticipación mínima, los días bloqueados y el cupo diario.
- **Seguimiento y cierre en `/encargo/[token]`.** El dueño responde el importe acordado y las condiciones de anticipo desde `Menú › Encargos`, avisa con un toque por WhatsApp y el cliente confirma en su enlace en vivo. Al entregar un encargo, «+ A galería» lo convierte en nueva pieza pública.

## v0.46.0 · 2026-11-30 · Pedidos guardados en el mostrador y pedidos programados
**Migración 209** (`supabase/migrations/209_pedidos_programados.sql`, solo agrega columnas e índice: se aplica antes o después del despliegue; sin ella la función queda oculta). Maqueta aprobada: [MAQUETA_PEDIDOS_GUARDADOS_Y_PROGRAMADOS_2026-11-30](docs/diseno/MAQUETA_PEDIDOS_GUARDADOS_Y_PROGRAMADOS_2026-11-30.html).
- **Mostrador.** Cada «Para llevar» es un pedido aparte con nombre. «Guardar y atender a otro» deja el de la persona que duda en «Sin enviar», sobrevive a una recarga y se retoma con un toque. «¿Cuándo pasa?» (Ahora, En 30 min, En 1 hora, Otra hora) programa el pedido: el botón dice «Programar para las 15:00».
- **Pedidos programados del comensal.** Apagado por defecto (Ajustes › Pedidos). Encendido, el checkout ofrece «Lo antes posible» o «Programar» hasta 7 días, solo en horas abiertas y con el tiempo de preparación de anticipo (mínimo 20 min). Con el local cerrado, la carta dice «Puedes dejar tu pedido programado desde ya».
- **En el local.** Pedidos muestra el grupo «Programados» con «Aceptar»; Cocina no los ve y no se imprimen hasta su hora. Pasan solos a cocina antes de la hora pedida, desde el panel abierto o el agente de impresión, sin imprimir dos veces. El seguimiento dice «Programado para … » y si ya lo aceptaron.

## v0.45.0 · 2026-11-30 · Reseñas en Google desde la encuesta, sin pedirlas solo a los contentos
**Migración 208** (`supabase/migrations/208_resenas_en_google.sql`). El código funciona sin ella: no ofrece Google y no guarda el enlace, así que se puede aplicar antes o después del despliegue. Sale del P1 del [análisis de Colega POS](docs/negocio/ANALISIS_COMPETENCIA_COLEGAPOS_2026-11-29.md). Maqueta aprobada: [MAQUETA_RESENAS_GOOGLE_2026-11-30](docs/diseno/MAQUETA_RESENAS_GOOGLE_2026-11-30.html). Va después de la v0.44.0 (PR #205).
- **El comensal.** Al terminar la encuesta ve «Dejar una reseña en Google» con **cualquier** calificación, porque Google prohíbe pedirlas solo a los contentos («review gating»). Con 1 a 3 estrellas, el comentario pregunta «¿Qué salió mal?». El agradecimiento usa su nombre.
- **El dueño se entera al momento.** Con 1 o 2 estrellas recibe un aviso en el teléfono («1★ de Lucía · pedido #646»), que abre Encuestas en «3 o menos». Las calificaciones bajas con teléfono traen «Escribirle por WhatsApp».
- **Encuestas.** Hay un campo para el enlace de «Pedir reseñas» del Perfil de Empresa; solo acepta dominios de Google y, si falta, le pone `https://`. Una vez puesto, dice cuántos clientes lo abrieron este mes y cada reseña marca «Abrió Google».
- **La carta.** «Déjanos una reseña» aparece junto a «Cómo llegar» si el restaurante puso su enlace.

## v0.44.0 · 2026-11-30 · Demo guiada: «Toca aquí», «Hazlo por mí», «Verla sola» y «Al mismo tiempo»
Sin migraciones. Sale del [análisis de Colega POS](docs/negocio/ANALISIS_COMPETENCIA_COLEGAPOS_2026-11-29.md) (P0). Maqueta aprobada: [MAQUETA_DEMO_GUIADA_2026-11-30](docs/diseno/MAQUETA_DEMO_GUIADA_2026-11-30.html). Va después de la v0.43.0 (PR #203).
- **«Toca aquí».** En `demo.<dominio>/?caso=mostrador` y `?caso=mesas`, lo siguiente que hay que tocar lleva un anillo coral con latido, que queda quieto con movimiento reducido. La etiqueta «Toca aquí» solo sale antes del primer toque.
- **«Hazlo por mí»** termina el paso actual.
- **«Verla sola»** recorre la demo entera con «Pausar». Si la persona toca o teclea algo, la demo se detiene y respeta lo que la persona eligió.
- **«Al mismo tiempo».** Después de cada acción, hasta tres líneas dicen qué vieron cocina, caja, salón y dueño. En PC usa la columna que quedaba vacía. En el teléfono solo aparece lo nuevo que no está ya en pantalla.
- **El arqueo ciego, dicho.** El último paso del mostrador cuenta que el cajero puede contar sin ver cuánto debería haber.
- La lógica vive en `lib/demo-operativa.ts` (`objetivoDe`, `tocar`, `hacerPaso`, `alMismoTiempo`): «Verla sola» toca exactamente lo que se señala.

## v0.43.0 · 2026-11-29 · Lo que quedaba de la auditoría QA/UX del 28 de noviembre
PR #203 · sin migraciones. Registro: [AUDITORIA_QA_UX_2026-11-28](docs/auditorias/AUDITORIA_QA_UX_2026-11-28.md) (segunda pasada). Maqueta aprobada: [MAQUETA_PENDIENTES_QA_2026-11-29](docs/diseno/MAQUETA_PENDIENTES_QA_2026-11-29.html).
- **Alta con horario.** Un restaurante con pedidos nace con lunes a sábado de 11:00 a 21:00, que se cambia en el resumen; ya no «a toda hora».
- **Cerrar la mesa.** Con el paso de limpieza apagado (Ajustes › Salón), «Liberar mesa» de un toque. «Abrir mesa y pedir» ya no pierde las personas.
- **Pedidos compactos** en teléfono y tablet: un renglón por pedido con su acción principal.
- **Envío por distancia** con hasta cuatro tramos, calculado en el servidor.
- **/planes:** cada plan lleva a su alta; en PC la comparativa llega abierta con encabezado fijo.
- **Carta:** fondo de marca mientras carga la foto, «Favorito» en tres platillos, leyenda de dieta e íconos por platillo sin foto. Precio del platillo con punto.
- **Web y panel:** video de la portada, tarjetas de caso, demo de mesas, ficha de Personal, tour en el teléfono y aviso del POS que no se cerraba.
- **Pruebas y rendimiento:** E2E de aislamiento de productos, clientes y caja; axe en el CI (corrigió el contraste de las pestañas bloqueadas); la portada ya no baja el código de la carta (~110 KB). Seed de la demo con tamaños, término y un combo (falta correrlo en producción).
## v0.42.1 · 2026-11-30 · Arreglo: el mostrador vuelve a enviar pedidos para llevar
Sin migraciones. En Tomar pedidos, «Para llevar» fallaba al enviar con «El teléfono es requerido». El esquema del mesero tenía la misma regla de teléfono que el checkout público, pero el mostrador no pide teléfono porque el cliente está enfrente. Ahora el pedido del mostrador se envía sin teléfono, como ya suponía el servidor (guarda «00000000»). Si alguien escribe un teléfono, se sigue validando su formato. El checkout público sigue pidiéndolo. Se encontró al construir los pedidos guardados.

## v0.42.0 · 2026-11-29 · Error humano: revisar antes de enviar, servir todo y deshacer a tiempo
Sin migraciones. Registro: [AUDITORIA_ERROR_HUMANO_2026-11-29](docs/auditorias/AUDITORIA_ERROR_HUMANO_2026-11-29.md). Maqueta aprobada: [MAQUETA_ERROR_HUMANO_2026-11-29](docs/diseno/MAQUETA_ERROR_HUMANO_2026-11-29.html).
- **Tomar pedidos.** «Revisar pedido · N» abre un resumen con la mesa en grande, la alergia y cada plato; desde ahí se envía a cocina (también `Ctrl ⏎` dos veces y en el turno de práctica). «Servir todo» con deshacer. Papelera en cantidad 1. Liberar con platos sin enviar pide confirmación.
- **Avisos de Servicio.** Arriba en el teléfono, se quitan con toque, × o deslizando, 2 s (4 s con deshacer) y los errores se quedan. Ya no se reinician con cada repintado. Agregar un plato o servir uno suelto no avisa.
- **Cobro.** El botón dice el método: «Cobrar Q136.00 con tarjeta».
- **Pedidos en vivo.** Avanzar un pedido espera 4 s con «Deshacer» antes de enviarse.
- **Catálogo y Hoy.** Aviso antes de guardar un precio que cambia 3 veces o más o queda en Q0.00. Hoy avisa cuando la carta tiene los pedidos en pausa.
- **Comensal.** El mismo carrito en menos de 3 minutos pregunta «Ya pediste esto». El mapa de entrega no revienta al cambiar de tipo antes de cargar.

## v0.41.0 · 2026-11-29 · Auditoría QA/UX del 28 de noviembre: los P0 y la mayoría de los P1
PR #201 · sin migraciones. Registro: [AUDITORIA_QA_UX_2026-11-28](docs/auditorias/AUDITORIA_QA_UX_2026-11-28.md).
- **Los 8 P0:** la zona de entrega solo se guarda con «Guardar»; el pedido ya no abre WhatsApp; recuperar contraseña también por Supabase Auth; la llamada del QR se ve en Mesas y el cliente sabe cuándo la atienden; el cambio de plan dice cuánto, cuándo y cómo se paga (y Mi cuenta › Pagos); contacto, impresión y configuración asistida desde una sola fuente.
- **P1 y P2:** checkout (errores, borrador, efectivo, cupones, #118, encuesta al entregar), carta (categorías pegajosas, «desde», nota por platillo, deshacer), cocina y pedidos, mesero («Listo para llevar», partes iguales), caja sin turno, seguridad (`/api/qr`, CSP, 2FA opcional del dueño, bitácora del PIN), rendimiento del panel y web pública.

## v0.40.0 · 2026-11-28 · Entregar ya no es cobrar: la caja cuadra con cobros confirmados
PR #200 · **migración 207** (`supabase/migrations/207_entrega_y_cobro_separados.sql`, se aplica en producción ANTES del despliegue). Registro: [correcciones de la auditoría del 26 de noviembre](docs/auditorias/AUDITORIA_CORRECCIONES_LEOGIN_2026-11-26.md).
- **Entrega y cobro separados.** El único registro de dinero es `order_payments`. Pedidos ofrece «Entregar y cobrar» o «Entregar sin cobrar», Caja lista los entregados sin cobro con «Cobrar» y `leogin_cobrar_pedido` impide cobrar dos veces. El histórico se concilió sin mover saldos.
- **Menú.** La ficha del platillo guarda solo lo que cambió y avisa si otra persona cambió lo mismo.
- **Pedido de prueba.** Visible en carta, Cocina y seguimiento; no avisa, no se entrega y sale del resumen de ventas.
- **Pausa.** La carta la dice desde que se abre y queda de consulta hasta la hora de regreso.
- **Reparto.** Un local nuevo no recibe domicilios hasta confirmar cobertura, tarifa y horario.
- **PIN.** La lista del personal solo se ve en los aparatos del local.
- **Caja, checkout y textos.** «Efectivo esperado» en el historial de cortes; teléfonos de Guatemala válidos; «Continuar con el pedido»; Términos, alta, Mi suscripción, Planes, Vende en línea y Escritorio dicen lo que el producto hace.

## v0.39.0 · 2026-11-26 · Cuatro planes claros: Q0, Q75, Q149 y Q299, con 14 días de prueba
PR #195, #186, #198, #178, #29 y #30 · **migraciones 196 a 206** (`supabase/actualizacion_196_a_206.sql`, aplicadas en producción el 26 de noviembre antes del despliegue). Maquetas aprobadas: [prueba y resumen de ventas](docs/diseno/MAQUETA_PRUEBA_Y_RESUMEN_DE_VENTAS_2026-11-25.html) y [cambio de plan durante la prueba](docs/diseno/MAQUETA_CAMBIO_DE_PLAN_EN_PRUEBA_2026-11-25.html).
- **Reestructura de planes** (#195). Implementa la [especificación del 25 de noviembre](docs/planes/PLAN_REESTRUCTURA_PLANES_2026-11-25.md).
  - Tarifas Q0, Q75, Q149 y Q299. Las mensualidades automáticas que quedaron por encima bajan a la tarifa nueva; ninguna sube y los precios manuales y las facturas emitidas no cambian (206).
  - Estándar con las tres modalidades (mostrador sin mesa), tres usuarios, cocina, caja, una impresora e inventario de platillos. Premium hereda el mostrador.
  - Cupones básicos en En línea y Estándar; compra mínima y límite de usos en Premium. Tope de 150 platillos activos en Básico y En línea.
  - Resumen de ventas de En línea por día, semana y mes.
  - Prueba gratis de 14 días sin tarjeta, encendida: el dueño confirma o retira la contratación, puede probar otro plan o volver a Básico, y al vencer sin confirmar la carta vuelve a Básico con sus datos. Una prueba en curso por dueño y ninguna si otra suya terminó sin contratar.
- **[Recta final de lanzamiento](docs/auditorias/AUDITORIA_RECTA_FINAL_LEOGIN_2026-11-24.md)** (#186): matriz de cambios de precio, verificación del historial de pedidos y tarifas vigentes de venta, ya con los precios nuevos.
- **Archivo** (#198): la auditoría de navegación del 14 de octubre pasa a `docs/archivo/auditorias/` como superada.
- **Dependencias** (#178, #29, #30): actualizaciones menores de la plataforma, el agente de impresión y Leogin Desktop. ESLint 10 (#32) se cerró sin fusionar: `eslint-config-next` 16.4.6 todavía no lo admite.

## v0.38.0 · 2026-11-25 · Demo por caso, cupo por pieza y una oferta que dice lo que hay
PR #192, #193, #194 y #196 · sin migraciones. Segunda y tercera ronda de la [auditoría funcional para el piloto](docs/auditorias/AUDITORIA_FUNCIONAL_PILOTO_2026-11-25.md), con las decisiones del dueño del 25 de noviembre. Maqueta aprobada: [MAQUETA_DEMO_POR_CASO_Y_CUPO_2026-11-25](docs/diseno/MAQUETA_DEMO_POR_CASO_Y_CUPO_2026-11-25.html).
- **La demo enseña lo que se compra** (#196).
  - `?caso=mostrador` recorre tomar el pedido, cobrar con cambio, cocina y cerrar caja.
  - `?caso=mesas` recorre abrir la mesa, comanda con nota, cocina, servir, dividir Q70 en 23.34 + 23.33 + 23.33 y liberar la mesa.
  - Todo en memoria, sin base. `&vista=carta` vuelve a la carta del comensal.
- **Cupo por pieza en todos los planes** (#196). «Cupo de esta tanda» va en la ficha del platillo: al venderse todas, queda agotada sola. Usa el mismo conteo de Inventario y queda en el historial; con Inventario encendido (Premium), la ficha manda allá.
- **La oferta dice lo que el código hace** (#194).
  - Si un local de En línea pasa los 300 pedidos y no acepta pasar a Estándar, se queda en En línea al mismo precio, sin cortes de pedidos; el aviso vuelve cada mes.
  - La personalización completa aparece en todos los planes, como ya funcionaba el editor.
  - Escritorio dice qué hace una Mac sola y qué gana con una PC principal con Windows.
- **Alta y entrega** (#192).
  - El enlace a la demo abre el caso del plan elegido, y la cocina de prueba lleva el nombre del negocio nuevo.
  - El mapa de entrega ya no se inicializa dos veces al cambiar rápido entre llevar y domicilio.
  - Nuevo `scripts/medir-publicacion-carta.mjs`.
- **CARTA-01 cerrado** (#193). Fuera de un despliegue, el subdominio y el enlace del QR muestran el precio nuevo a la vez; la diferencia vista en la auditoría venía del despliegue automático.

## v0.37.0 · 2026-11-25 · Caja, demo y alta listas para el piloto de mostrador
PR #190 · sin migraciones. Implementa la [auditoría funcional para el piloto](docs/auditorias/AUDITORIA_FUNCIONAL_PILOTO_2026-11-25.md). CARTA-01 queda pendiente de evidencia en producción.
- **Caja no cierra contra un esperado viejo** (CAJA-01, CAJA-02).
  - Se actualiza sola con cada cobro y al volver a la pestaña.
  - Si entra dinero mientras se cuenta, el servidor no registra el corte y muestra el importe nuevo.
  - Una mesa pagada que sigue ocupada y un para llevar ya cobrado ya no aparecen como «sin cobrar».
  - El recibo distingue el turno («de 10:27 a 10:28») del día de caja, y marca el cierre del día siguiente.
- **«Modo aprendiz» ahora es «Mostrar ayuda»** (SALON-01). Avisa que lo enviado y cobrado es real y lleva al turno de práctica aislado.
- **La demo dice lo mismo en todas partes** (PEDIDOS-01, 02).
  - El total de la ficha ya no se queda a medio contar (Q69.78 en vez de Q70.00).
  - La portada y la vista del cliente comparten la etapa del pedido.
  - «Le avisamos al cliente» pasa a «Listo para entregar».
- **El domicilio ya no sale con la ubicación del restaurante** (ENTREGA-01). La ubicación queda pendiente hasta que el comensal mueve el pin, toca el mapa o comparte su ubicación.
- **El alta promete lo que el plan entrega** (ALTA-01 a 04, PLAN-01 a 03).
  - Las ventajas del registro y la vista previa siguen al plan elegido; la personalización completa solo se anuncia en Premium.
  - Con uno o más platillos basta para ver la carta.
  - Estándar dice «2 de 3 modos» y dónde se cambian.
  - Antes de crear, enlace a la demo del mismo caso.
  - En Básico, la guía es «Publica y comparte tu carta», y el QR por mesa solo aparece con salón.
- **Textos honestos** (PLAN-02, COPY-01, COCINA-01, METRICAS-01).
  - El tope de En línea dice que nada se corta, el precio de Estándar y que el cambio de plan lo confirma el dueño.
  - La ganancia requiere cargar costos, y el cliente le paga al negocio, no a Leogin.
  - Sin impresora no se promete papel.
  - Con poco historial se dan conteos en vez de porcentajes.
- Incluye el mapa de dependencias del plan Básico, que está en evaluación comercial.

## v0.36.0 · 2026-11-25 · La web pública se entiende y se recorre desde el teléfono
PR #187 y #188 · sin migraciones. Cierra la [auditoría de experiencia de la web pública](docs/auditorias/AUDITORIA_EXPERIENCIA_WEB_PUBLICA_2026-11-24.md) (11 hallazgos de comprensión, diseño adaptable, accesibilidad y rendimiento) salvo WEB-UX-10, que se mide contra producción.
- **Quien llega por el teléfono ve su caso y el precio sin bajar** (WEB-UX-02, 03).
  - En la portada los casos van antes del video: empiezan en y=477 a 390 px (antes en y=859), y el segundo botón es «Ver planes y precios».
  - En Vende en línea, «Q99 / mes» va junto al primer botón (antes en y≈5800).
  - Planes y Vende en línea explican el tope de 300 pedidos con la misma frase.
- **La demo conserva lo que elegiste** (WEB-UX-01). Mesas y Mostrador abren la demo con su caso, y «Quiero esto en mi restaurante» llega al alta con ese plan. «Probar la demo» de la cabecera lleva a «Pídelo tú mismo».
- **Teclado y lector de pantalla** (WEB-UX-07, 08, 09).
  - «Saltar al contenido» en todas las páginas, y Planes con región principal.
  - El menú devuelve el foco y ya no se corta en horizontal.
  - Enlaces legales subrayados.
  - El pedido de prueba usa la misma hoja del carrito, con foco, Esc y retorno.
  - El video en bucle se puede pausar y el aparato lo recuerda.
- **Comparar y decidir** (WEB-UX-04, 05, 06). La comparativa de planes se abre al llegar y en el teléfono deja fija la columna de la función. En el registro la contraseña ya no queda debajo del botón fijo. «Hablar con nosotros» está en el menú y en Planes, y Descargas ofrece pedir la instalación junto al botón.
- **Imagen propia al compartir** (WEB-UX-11). Portada, Planes, Vende en línea, Registro y Descargas tienen su tarjeta de 1200 × 630 con la promesa y el precio vigente.
- Maqueta aprobada: [MAQUETA_WEB_PUBLICA_EXPERIENCIA_2026-11-24](docs/diseno/MAQUETA_WEB_PUBLICA_EXPERIENCIA_2026-11-24.html).

## v0.35.0 · 2026-11-24 · Seguridad, plazos de los datos y avisos antes de perder algo
PR #182, #183 y #184 · **migraciones 194 y 195** (`supabase/actualizacion_194_a_195.sql`, antes o después del despliegue: el código funciona sin ellas y se pueden repetir). Cierra la parte de código de la [auditoría de lanzamiento](docs/auditorias/AUDITORIA_LANZAMIENTO_LEOGIN_2026-11-23.md) con las decisiones del dueño del 24 de noviembre.
- **Los límites de intentos ya no se saltan con una IP falsa** (#182).
  - Antes bastaba escribir otra IP en `X-Forwarded-For` para saltar los límites del PIN, el acceso, el código de dos pasos, recuperar la contraseña y los pedidos.
  - Ahora la IP sale de Cloudflare (`cf-connecting-ip`), y las IPv6 se agrupan por /64.
  - Comprobado en producción: con 35 peticiones con IP falsa, la 31.ª ya da 429.
- **Un comedor lleno en el mismo wifi ya no choca** (#183). El tope era de 6 pedidos por minuto por IP. Ahora es de 30 por IP y local, y de 6 por teléfono.
- **El comensal que vuelve con un pedido en espera lo ve** (#184).
  - Antes el reintento iba a escondidas: si el local lo rechazaba se borraba sin avisar, y si entraba el carrito seguía lleno, listo para pedir dos veces.
  - Ahora el pedido aparece en «Aún no se envía». Si entra, sale la confirmación y el carrito se vacía.
  - Si se rechaza, vuelve el carrito con «Tu pedido no se envió: …» y los datos ya escritos.
  - En el kiosko sigue en segundo plano.
- **Antes de borrar un local, el superadmin sabe si el dueño exportó sus datos** (#184).
  - La zona peligrosa dice si el dueño exportó y cuándo.
  - Si no exportó, la confirmación lo advierte en rojo y el botón dice «Eliminar de todos modos». Se avisa, no se bloquea (decisión del dueño).
- **«Exportar tus datos» trae todo** (#182). Antes cortaba en 5,000 pedidos sin decirlo; ahora trae todos los pedidos, más una hoja de Cobros y otra de Facturas FEL.
- **Los cobros de Leogin quedan en la bitácora al borrar un local** (#182). Si no se pueden guardar, el local no se borra.
- **Los datos personales tienen plazo** (migración 195).
  - Una purga diaria quita el nombre y el contacto del comensal en los pedidos, las reseñas y las fichas después de 24 meses. Las reservas y WhatsApp tienen 12 meses, y las visitas a la carta 13.
  - Se conservan los totales, las facturas FEL y las fichas con puntos por canjear.
  - La política de privacidad dice los plazos.
- **Al terminar una prueba gratis, el cobro empieza ese día** (migración 194). Antes la primera mensualidad podía nacer vencida. `supabase/revisar_mensualidad_vencida_al_nacer.sql` lista los locales que ya quedaron así.
- Vista previa al compartir Vende en línea y el registro: título e imagen en WhatsApp.
- Las altas se miden por plan y caso con `supabase/medir_altas_por_origen.sql`.
- **Ensayos.**
  - `scripts/ensayo-turno.mjs`: 10 pedidos con doble toque, respuesta perdida y sin señal, con 2 teléfonos y 2 paneles.
  - Pausar los pedidos a mitad del turno.
  - Acceso por rol: Caja ve pedidos, Cocina no, y quitar el acceso funciona con el panel abierto.
  - `scripts/revisar-accesibilidad.mjs` (axe): el panel baja de 8 fallas críticas a 0.

## v0.34.0 · 2026-11-23 · Carta más ligera, precios al día y borrar a un comensal
PR #181 · **migraciones 192 y 193, ANTES de desplegar** (`node scripts/armar-migraciones-produccion.mjs 192 193`). Las dos solo agregan funciones.
- **La carta carga menos** (de 323 a 235 KB de JS en producción). La demo y el cliente de Supabase se cargan solo donde se usan, y los 48 íconos de la carta van aparte de los del panel. En producción la carta se ve en 2.44 s (mediana) y se puede tocar en 2.86 s.
- **Si un precio cambia con el carrito abierto, el comensal se entera.** Antes el servidor cobraba el precio nuevo sin avisar. Ahora el pedido no se crea, el carrito toma el precio vigente y el pago dice qué cambió.
- **Errores del registro y del alta que se leen.** Se anuncian a los lectores de pantalla, el cursor va al campo que falta y el aviso usa el rojo del sistema (el anterior apenas se leía).
- **Borrar los datos de un comensal en un local** (migración 192, `leogin_olvidar_comensal`). Por defecto hace un ensayo, y conserva los totales y las facturas FEL. Hay un inventario de los datos personales que guarda Leogin.
- **Borrar un local ya no deja archivos sueltos** (migración 193). Se van sus comprobantes y las fotos que no usa nadie más. Se conservan las de copias, plantillas y grupos.
- `scripts/medir-aviso-panel.mjs` mide cuánto tarda un pedido en verse en el panel (≤ 5 s); `medir-carta.mjs` mide también cuándo la carta se puede tocar.

## v0.33.0 · 2026-11-23 · Listo para el primer piloto de pago
PR #177 y #179 · **migración 191, ANTES de desplegar** (`supabase/.produccion/` con `node scripts/armar-migraciones-produccion.mjs 191 191`). Sale de la [auditoría de lanzamiento](docs/auditorias/AUDITORIA_LANZAMIENTO_LEOGIN_2026-11-23.md), cuyo §4 lleva el avance de cada punto.
- **El precio que acuerdas se respeta** (migración 191).
  - La mensualidad se fija al contratar o cambiar de plan. Cambiar precios en superadmin solo afecta altas y cambios de plan; quien ya paga conserva su precio, también en el corte mensual.
  - En la ficha de cobro, «Pasar a Qx/mes» pasa a un local al precio vigente, con confirmación. Se retira «Recalcular precios».
  - Si falla la lectura de precios, la web ya no guarda los valores de fábrica 5 minutos como si fueran los vigentes.
- **El primer cobro ya no nace vencido.** El alta dejaba el día de cobro en 1: quien se daba de alta después del día 11 contaba como moroso desde el principio. Ahora cada mensualidad vence el día del alta (28 como máximo).
- **Cancelar detiene todos los cobros.** Bajar a Básico deja la mensualidad en 0 aunque el precio fuera acordado a mano; la confirmación dice que la carta y el QR siguen.
- **Con una mensualidad atrasada, el QR sigue funcionando**: la carta se ve como Básico, sin pedidos. La suspensión manual sí la quita. Términos explica cómo cancelar y qué pasa con el impago.
- **Usuarios por plan** (decisión del dueño): cuenta todo el equipo, dueño y PIN incluidos (Básico y En línea 1, Estándar 2, Premium sin tope). Quien ya tiene más los conserva y no suma más. Personal avisa antes de llenar la ficha.
- **El plan elegido en la web llega al alta** (maqueta aprobada `docs/diseno/MAQUETA_ALTA_CON_PLAN_2026-11-23.html`). Viaja en el enlace y queda en la cuenta; el registro lo muestra en una línea; el alta tiene las cuatro respuestas de la web, con «En mostrador» → Estándar, y dice el monto, la fecha y dónde se paga el primer cobro.
- **Web pública.** Campos del registro con nombre accesible y foco visible sobre el pie fijo. La portada nombra el canal real de ventas. La carta publica una sola dirección (`og:url` y canonical), Planes tiene canonical y tarjeta, y la demo no se indexa. Descargas ofrece Escritorio con instalación acompañada y ya no enseña a saltarse la advertencia de Windows.
- **Revertido antes de etiquetar (#179):** dar prioridad alta a las primeras fotos de la carta. En local bajaba el LCP, pero en producción React precargaba esas fotos junto al CSS y al JS, y la carta tardaba ~1 s más en verse con 4G lento (3.6 s en vez de 2.5 s). Tras revertir: 9/10 cargas en ≤ 3 s.
- **Herramientas de salida.** `verificar_huellas.sql` coteja en producción 20 funciones de pedido, cobro, caja, mensualidad y permisos; las pruebas de integración arrancan comprobando la base. `scripts/medir-carta.mjs` mide la carta como un teléfono de gama media con 4G lento. Una prueba vigila que los logs no lleven datos personales.

## v0.32.0 · 2026-11-22 · Acceso y equipo por local
PR #155, #172, #173, #174 y #175 · **sin migraciones**. Sale de la auditoría externa de acceso, equipo y restaurantes del 2026-11-21, verificada punto por punto contra el código; maqueta aprobada en `docs/diseno/MAQUETA_ACCESO_Y_EQUIPO_2026-11-22.html`.
- **El equipo es de cada local** (#173).
  - Personal se lee de las membresías del restaurante: quien trabaja en dos locales aparece en los dos.
  - «Quitar del equipo» ya no borra la cuenta si la persona trabaja en otro local: solo le quita ese local y su PIN de ahí. La cuenta se borra solo si no le queda ningún otro.
  - PIN y contraseña solo se cambian a cuentas de ese local: el dueño de un restaurante ya no puede ponerle PIN a quien también es dueña de otro.
  - Quitar un PIN solo lo quita en ese local.
  - El encargado ve Personal en Ajustes y entra por la dirección directa (antes lo devolvía a Hoy).
- **El encargado ve, sin poder cambiar, a quien no le toca** (#175). A otro encargado y a sí mismo los ve en una ficha de solo lectura con sus tareas por área y «Lo edita el dueño», con el nombre de a quién pedírselo.
- **Entrar es más rápido en el teléfono** (#175).
  - En la dirección del local se elige arriba «Correo o usuario | Con PIN». El primer campo pasa de 381 a 215 px desde arriba de la pantalla; Google queda al final.
  - En leogin.com la marca va en una fila y Google arriba. El primer campo pasa de 404 a 267 px.
  - Un error de acceso se anuncia, deja el cursor en el correo y no lo borra.
- **El ícono de Leogin ya no abre otro restaurante** (#172). Un dueño con varios locales, el super admin o quien trabaja en varios se queda en el acceso general con «Continuar como» → Mi cuenta.
- **El editor de platillo cabe en el teléfono con un nombre largo** (#172): el nombre se corta con «…» y la página ya no mide más que la pantalla.
- Textos: Mi cuenta dice «con su propio plan» al crear otro restaurante, y recuperar la contraseña ya no promete atención «en el momento». El grupo de restaurantes se arma solo después de validar la dirección (#173).
- Cobros y salud (#155):
  - El alta comprueba el tema y la mensualidad antes de confirmar el restaurante.
  - El cobro manual exige cubrir el importe completo y permite corregir un monto rechazado desde el mismo formulario.
  - La CI reserva los puertos de Supabase y la ruta de salud identifica el commit desplegado en Render.
- Pendiente de decisión del dueño: aplicar o quitar el límite de usuarios que anuncian los planes, y si el segundo restaurante se agrupa solo o lo decide el dueño (`docs/registros/CHECKLIST_CORRECCIONES.md`).

## v0.31.0 · 2026-11-21 · Logo «La Comanda»
PR #169 y #170 · **sin migraciones**.
- **Leogin estrena logo: «La Comanda».** Una comanda coral con la L y el plato recortados, y el nombre «leogin» en minúscula. Un solo coral, el de la interfaz (`#C2542F`), sin degradados.
  - Sale en la web, el panel, Mi cuenta, la billetera, el superadmin, el favicon, los iconos de la app web y el de «añadir a inicio» del iPhone.
  - Debajo de 24 px va una versión chica. Los huecos son recortes de verdad: sobre una foto se ve la foto.
  - Android pregunta una vez por el icono nuevo de la app instalada.
- **El logo nuevo también llega a:** la película «Un solo lugar» de la portada, la intro de «Vende en línea», la intro de prueba (`/intro`), la ventana de ejemplo de Descargas, la firma de las imágenes para compartir (plato del día y «Tu año») y el arte del instalador de Leogin Desktop.
- Los trazos viven en `plataforma/src/lib/marca/trazos.mjs`; los iconos salen de `scripts/marca/generar-iconos.mjs`.

## v0.30.0 · 2026-11-20 · Editor en el teléfono, estados con foto y planes claros
PR #167 · **sin migraciones**.
- **El editor de platillo cabe en el teléfono.** «Toca alejar la pantalla» era el zoom automático del iPhone, que se activa al tocar un campo con letra menor de 16 px.
  - En el teléfono todos los campos del panel tienen 16 px; en PC siguen igual.
  - En las opciones y variantes, el precio y los botones pasan a la línea de abajo cuando no caben. Los botones de quitar miden 36 px.
- **Los estados del día pueden usar la foto de un platillo.** En «Publicar estado» aparece «O usa la foto de un platillo», con buscador si hay más de 12. El estado queda enlazado a ese platillo. Solo salen fotos subidas al restaurante.
- **Al crear un restaurante, cada plan dice en qué se distingue.**
  - En línea: para empezar, con un usuario, tope de platillos y tope de pedidos al mes.
  - Estándar: para crecer, sin tope de pedidos ni platillos, con más usuarios, corte de caja y reportes.
  - Lo que incluye cada plan no cambió.

## v0.29.0 · 2026-11-20 · «La carta que vende»: fase 4
PR #165 · **sin migraciones**. Replanteamiento de la carta digital tras cerrar la auditoría: la entrada se había saturado; se ordena y se toman ideas de la auditoría de ChatGPT.
- **Fase 4 de «La carta que vende»: ordenar la entrada y cerrar lo pendiente.**
  - La entrada pasa de cinco capas a tres: la mesa en la cabecera, la lupa como primera píldora y «Lo más pedido» en una fila baja.
  - En PC ya no hay barra de teléfono: Pedidos, Mis puntos y Cuenta van al pie del riel.
  - La ficha se cierra deslizando, su total cuenta al cambiar una opción, y lo agotado lleva a su sección.
  - El pedido de la mesa dice cuánto le toca a cada quien.
  - Enlace legible por platillo (`?platillo=doble-bacon`) y vista previa general con el platillo estrella.
  - Para el dueño: cómo queda la foto en la carta, una guía para describir sin IA y el aviso de Vitrina con carta larga.
  - Pizarra abre varias secciones, Estantes avisa que la repisa sigue y corta en «Ver los N», y los destacados llevan el texto bajo la foto.
  - Arreglo: escribir directo en la descripción de un platillo ya no pierde las teclas.

## v0.28.0 · 2026-11-19 · «La carta que vende»: fase 3
PR #163 · **migraciones 189 y 190** (sin ellas no hay estados ni pedido de la mesa y la carta funciona igual). Con esta versión la auditoría de la carta digital queda completa; la descripción asistida con IA (CV-35) quedó descartada por decisión del dueño.
- **Fase 3 de «La carta que vende»: otro nivel.**
  - Estados del día (24 h) arriba de la carta, que el dueño publica desde Menú.
  - El pedido de la mesa: cada teléfono suma lo suyo y uno lo manda a cocina como un solo pedido. Viene apagado y se enciende en Ajustes → Salón.
  - La ficha nace de la foto tocada.
  - Vista de PC: categorías a la izquierda y «Tu pedido» a la derecha. Las píldoras del teléfono se ocultan en PC.
  - La demo pública enseña el Rincón 502 real, con sus fotos.
  - Búsqueda por antojo.
  - Foto guiada al subir la de un platillo.
  - El pedido en curso ya no flota sobre la carta.
  - Una carta de más de 1,000 platillos ya no se corta en silencio.

## v0.27.0 · 2026-11-19 · «La carta que vende»: fase 2
PR #160 y #161 · **migración 188** (antes o después de desplegar; si falta, solo no se cuenta el embudo).
- **Pedido de mesa sin nombre** (#160): se llama «Mesa N» en vez de rechazarse con «El nombre es requerido». El fallo estaba en producción desde v0.26.0.
- **Fase 2 de «La carta que vende»: la carta vende.** Lleva la **migración 188**, que se puede aplicar antes o después de desplegar: si falta, solo no se cuenta el embudo.
  - Cada platillo tiene su enlace (`?platillo=`), con su propia vista previa (foto, nombre y precio) y «Compartir» en la ficha.
  - «Lo más pedido esta semana» con ventas reales.
  - Precios de la carta sin «.00» y con la letra de la carta.
  - «Pedir lo de la última vez».
  - Embudo anónimo por canal (QR de mesa, enlace general y enlace de platillo) en Analítica.

## v0.26.0 · 2026-11-19 · «La carta que vende»: fases 0 y 1
PR #153, #154 y #157, fusionados juntos (apilados), más #156 contra `main` · **sin migración**.
- Auditoría del menú digital «La carta que vende» (Claude): 8 estructuras medidas en producción a 320/390/1280 px, recorridos de compra, rendimiento con 4G lenta, 4 fallos P1 (recarga en la primera visita, carta vacía cacheada, aviso de Google al entrar, enlace sin vista previa), propuesta en seis piezas con maqueta interactiva y comparación con la auditoría de ChatGPT. [Auditoría](docs/auditorias/AUDITORIA_CARTA_QUE_VENDE_2026-11-18.md) · [maqueta](docs/diseno/MAQUETA_CARTA_QUE_VENDE_2026-11-18.html).
- **Fase 0 de «La carta que vende»** (sin diseño nuevo, sin migración):
  - La carta ya no se recarga sola en la primera visita.
  - Una lectura fallida dice «No pudimos cargar la carta» en vez de enseñar un restaurante vacío durante un minuto.
  - Se quitó el aviso de Google al entrar.
  - Un enlace a la carta sin logo lleva tarjeta de vista previa con la paleta.
  - «Agregar» funciona con teclado.
  - Estantes ya no desborda en el teléfono.
  - La búsqueda encuentra en inglés.
  - Desaparece el «EST · 2024» inventado.
  - Lo agotado se puede abrir y dice cuándo vuelve.
- **Fase 1 de «La carta que vende»** (nada saturado, sin migración):
  - La carta abre con una cabecera breve y la comida a la vista: el primer precio sube de ~1,000 px a menos de 450. La portada completa queda como opción del editor.
  - Una sola barra abajo con el pedido y el mesero.
  - «Cierra en 40 min» solo cuando cuenta.
  - Sin el «El menú» repetido.
  - Alérgenos en una línea.
  - «Va bien con» con fotos.
  - Checkout de mesa sin campos que no se usan.
- **Next.js 16.4.3 → 16.4.6** (#156): cierra dos avisos moderados de caché de `'use cache'`, que Leogin no usaba.

## v0.25.0 · 2026-11-18 · Cierre de la Ola 2 y línea N «nada saturado»
PR #137 a #146, fusionados juntos por #146 (apilados), más #144 contra `main` · **migración 187, antes de desplegar** (si falta, la cola del superadmin se ve sin estados y lo dice).
- **Navegación por rol** (ficha 2.11, #137): si el trabajo cabe en cuatro casillas, la barra del teléfono nombra pantallas (caja, recepción, cocina); si no, Hoy · Pedidos · [+] · Menú · Más.
- **Glosario** (ficha 2.12, #138): «platillo», «pantalla de cocina», «función» y los tres modos de pedido en toda la interfaz, vigilados por `glosario.test.ts`. Tomar pedidos y Cocina usan el menú del panel.
- **Línea N «nada saturado»** (una maqueta aprobada por pantalla, registro §48–§54):
  - **Recepción** (#139): pestañas, una acción por fila y lo demás en una hoja.
  - **Inventario** (#140): lo que cuentas, con «+1» y una hoja por platillo (de 3,987 a 912 px).
  - **Cupones, lealtad y encuestas** (#141): un cupón usado ya no se borra; el ajuste de puntos exige motivo y muestra los movimientos.
  - **Finanzas y Analítica** (#142): selector de periodo de una línea; la gráfica por día vuelve a verse; la ganancia nunca sale en Q0.00 (sin costos lleva a ponerlos; con costos a medias dice «estimación parcial»); una lectura caída avisa en vez de mostrar ceros; Analítica cuenta los platillos por id.
  - **Mi cuenta** (#143): Restaurantes con lo de hoy en cada fila; Comparativa pasa a Finanzas como «Por restaurante»; dos pestañas en vez de cuatro.
  - **Superadmin** (#145, ficha 4.9, **migración 187**): el inicio es una cola de trabajo (servicio afectado, cobranza, activación, seguimiento) con asuntos que se posponen, anotan o resuelven, con historia; la ficha abre con el resumen de soporte; el cobro caído ya no se lee como «todo al día»; dar acceso dice qué podrá hacer cada papel.
  - **Web pública** (#146, fichas V.1–V.3): la portada pasa de 13 a 7 bloques (de 16,577 a 7,459 px en el teléfono), con «Probar la demo» primero, tres casos con su plan y «¿qué plan te conviene?» con la misma regla del alta; /planes con la misma pregunta y la tabla plegada; la lealtad ya no promete canje al pagar.
- **Herramienta local** (#144): el superadmin de prueba `super-demo@local.test` entra con `dev-login` sin teclear el código de dos pasos. En producción no existe.

## v0.24.0 · 2026-11-17 · Ola 2: arranque y autonomía
PR #135 (merge `a89d7ca`), que junta #125–#128 y #130–#134 · migraciones 184, 185 y 186 · en producción el 2026-11-17 (`prod-2026-11-17`). El dueño corrió las tres antes del despliegue.
- **Alta hasta el primer valor** (ficha 2.3; rama `feat/alta-primer-valor`; maqueta aprobada `docs/diseno/MAQUETA_ALTA_PRIMER_VALOR_2026-11-16.html`) · sin migraciones:
  - El alta pasa de 7 pantallas a 4: la cuenta en una sola, después el negocio con «¿Cómo te piden tus clientes?», «¿Qué vendes?» (nombre y precio de los primeros platillos) y «Así se ve tu carta», con la carta de verdad. Al crear, entra directo a Hoy.
  - El plan ya no viene en Premium para todos: se sugiere por cómo le piden (Básico, En línea o Premium) y se cambia antes de crear, con el precio a la vista. El estilo llega elegido y se cambia entre tres sugerencias; los demás están en Personalizar.
  - Los platillos del alta se crean en «Platillos». En PC, la carta se arma en vivo junto al formulario.
  - Salen la confirmación aparte del registro, la contraseña repetida, la pantalla «¡Tu restaurante está en vivo!» y la ventana «¡Listo!».
- **Importar una carta con revisión** (ficha 2.4; rama `feat/importar-carta`; maqueta aprobada `docs/diseno/MAQUETA_IMPORTAR_CARTA_2026-11-16.html`) · sin migraciones:
  - En Platillos › «Importar o exportar» › «Importar carta», la carta entra con una **foto o un PDF** (leídos sin IA: OCR libre en el propio navegador, y el texto del PDF), con un **Excel o CSV** con las mismas columnas que la exportación (hay plantilla) o pegando la lista tal como está en WhatsApp o Word. Lo leído de una foto o PDF se muestra como texto para corregirlo antes de revisar.
  - Antes de publicar se revisa cada fila: lo dudoso (sin precio, precio sospechoso, repetido) queda sin marcar y se corrige en la misma fila. Si el platillo ya existe, no se duplica: se ofrece cambiarle el precio. El botón dice exactamente qué pasará.
  - Lo importado sale visible y se puede **deshacer** el lote completo; lo que ya se vendió se conserva.
  - En el alta, «Pegar mi lista» llena los primeros platillos.
- **Turno de práctica** (ficha 2.5 de la auditoría; rama `feat/turno-practica`; maqueta aprobada `docs/diseno/MAQUETA_TURNO_PRACTICA_2026-11-16.html`) · sin migraciones:
  - Una «Mesa P» con tu carta real y las mismas pantallas de Tomar pedidos para practicar una mesa completa en seis pasos: abrir, pedir con un extra, enviar a cocina, marcar listo, anular un plato y cobrar con vuelto. La franja de arriba dice el paso y cómo salir.
  - No cuenta en nada: no crea pedidos ni cobros, no mueve existencias, no imprime y anular no pide PIN (lo avisa). Al salir se olvida.
  - Se ofrece al final del recorrido de bienvenida y en la búsqueda de Tomar pedidos. El dueño ve en Personal quién la hizo y en cuántos minutos.
- **Aparato por rol y La PC del local con un solo estado** (ficha 2.6 de la auditoría; rama `feat/aparato-y-mi-pc`; maqueta aprobada `docs/diseno/MAQUETA_APARATO_Y_MI_PC_2026-11-16.html`) · **migración 184, antes de desplegar**:
  - **La PC del local** abre con el veredicto («Revisa la impresora de cocina», «Todo listo para el servicio») y cuatro piezas: la PC, la impresora de cocina, la de caja y el respaldo sin internet. Si hay comandas que no salieron, lo dice con la hora y ofrece **Reintentar** (sin duplicar lo que ya se reimprimió). También lo avisa Hoy.
  - **Un solo reloj** para la PC en Hoy, Ajustes, La PC del local y el superadmin: «Conectada», «Sin señal desde las 12:31» (desde los 90 s) o «Desconectada desde las 12:31» (desde los 10 min).
  - **Este aparato:** en «⋯» (teléfono) o en la barra lateral (PC), el dueño o quien maneja el personal elige si el aparato es para Cocina, Caja, Tomar pedidos o el panel completo. Al abrir la app, el aparato va directo a esa pantalla, a pantalla completa, sin ampliar permisos de nadie. Después de elegir se puede probar el sonido y la impresora. Personal › Dispositivos dice el uso de cada aparato.
  - Caja también tiene pantalla completa.
- **Personalizar con ayuda** (ficha 2.7 de la auditoría; rama `feat/personalizacion-guiada`; maqueta aprobada `docs/diseno/MAQUETA_PERSONALIZACION_GUIADA_2026-11-16.html`) · **migración 185, antes de desplegar**:
  - La pestaña Diseño abre con **tres diseños recomendados para tu carta**, según cuántos platillos tienen foto, cuántos son y si vendes sobre todo para llevar. Cada uno se ve con tu logo, tus platillos y tus precios, y se usa con un toque. Las 208 combinaciones siguen en «Ver todos los diseños».
  - **Así queda** está siempre encendida: Portada, un platillo abierto y el carrito, con lo que suele romperse a la vista (el nombre más largo, el precio más alto y un platillo sin foto). «Probar como cliente» abre la carta interactiva.
  - Al publicar dice qué diseño quedó y ofrece **Volver al anterior**. Tu logo, tus textos y tus pedidos nunca cambian con un diseño.
  - No se recomienda ninguna combinación poco legible, y en el catálogo se marcan. Las plantillas propias solo aparecen si tienes alguna; guardar una nueva está en «⋯».
- **Ajustes que dicen cómo estás** (ficha 2.8 de la auditoría; rama `feat/ajustes-claros`; maqueta aprobada `docs/diseno/MAQUETA_AJUSTES_CLAROS_2026-11-16.html`) · sin migraciones:
  - Cada fila de Ajustes dice su estado: horario, mesas, hasta dónde repartes, quién confirma y cuántas funciones están encendidas. Lo que conviene revisar sale en ámbar.
  - **Horarios:** eliges «Con horario» o «A toda hora» (ya no dice «Sin horario»). El día apagado dice «Cerrado», puedes copiar un día a los demás, dos turnos que se pisan no se guardan y ves las próximas aperturas con los feriados.
  - **Zona de entrega:** eliges por zonas, por distancia o a cualquier dirección. «Prueba un punto» en el mapa dice si un cliente queda dentro. Una zona sin tarifa no se guarda hasta escribirla; 0 se ve como «Gratis».
  - **Pedidos y cobro:** «Confirmar automáticamente» dice en cuántos minutos, el semáforo se ve como línea de tiempo y no se guarda un ámbar después del rojo. «Pago con tarjeta» aclara que es con tu terminal.
  - **Funciones:** antes de apagar una, dice qué pasa y qué se conserva. **Salón:** no deja quitar una mesa con una cuenta abierta. **Perfil:** separa lo que ve tu cliente y aclara el botón de WhatsApp.
- **Ayuda por lo que necesitas** (ficha 2.9; rama `feat/ayuda-por-intencion`; maqueta aprobada `docs/diseno/MAQUETA_AYUDA_POR_INTENCION_2026-11-16.html`) · **migración 186, antes o después de desplegar**:
  - El Centro de ayuda pregunta «¿Qué necesitas hacer?» y arriba ofrece cinco casos comunes. Entiende frases como «se trabó la impresora» o «cerrar por hoy», con o sin acentos. La primera respuesta es un botón a la pantalla exacta; si la persona no puede abrirla, se le dice a quién pedírselo.
  - **«No me entran pedidos» revisa el restaurante en ese momento:** pausa, horario, modos de pedido y PC del local. Lo que falla va primero, y la pausa trae «Reanudar» ahí mismo.
  - El buscador del panel (Ctrl K) usa el mismo índice: en «Hacer» salen solo las acciones que la persona puede abrir.
  - El mensaje a soporte ya va escrito con el restaurante, el plan, lo que se buscó y la versión, y se puede cambiar antes de enviarlo.
  - **Migración 186:** lo que se busca y no tiene respuesta se anota (solo la frase, nunca quién la escribió) y se ve en Superadmin › Configuración › Soporte, agrupado y con lo más pedido primero.
- **Código QR** (ficha 2.10; rama `feat/codigo-qr`; maqueta aprobada `docs/diseno/MAQUETA_CODIGO_QR_2026-11-17.html`) · sin migraciones:
  - Eliges para qué lo quieres (Redes, Imprimir o Solo el código) y ves exactamente el archivo que se descarga, con un solo botón. «Solo el código» ya trae el logo, igual que la vista previa.
  - El cartel sale en **hoja carta** con dos carteles de 10.5 × 14.8 cm para recortar. La pantalla dice cómo imprimirlo para que el código mida 7 cm.
  - **Lo impreso ya no se rompe** si cambias el nombre del restaurante: el QR apunta a `distleogin.com/m/<tu-restaurante>`. El enlace corto sigue escrito para teclearlo.
  - El cartel solo promete lo que tienes encendido: sin pedidos en línea dice «Mira nuestra carta».
  - En una copia de prueba la pantalla avisa que el QR no abrirá en el restaurante. Si copiar o descargar falla, lo dice, y «Archivo listo» solo sale cuando el archivo existe.
  - En la PC, la vista previa queda a la izquierda y las opciones a la derecha.

## v0.23.0 · 2026-11-16 · Hoy por etapa, pedido de prueba y sin prueba gratis
PR #124 (merge `0d15c36`), PR #121 (merge `fd9e728`) y PR #120 (merge `a7a8040`) · migraciones 182 y 183 · en producción el 2026-11-16 (`prod-2026-11-16`). El dueño corrió la 183 antes del despliegue, la 182 después, y también las pendientes 154 y 181.
- **Serie de video «Una sola toma»** (PR #120, `promo-video/`, aparte de la app): tres videos de 34 s (con meseros, comedor y domicilio) en vertical y horizontal, en los que un pedido cruza el restaurante sin cortes. Convive con «Otra vez» y «Un solo lugar», que son los que están en uso.
- **Sin prueba gratis** (PR #121, merge `fd9e728`) · **migración 182, justo después de desplegar**: los planes con pedidos (En línea, Estándar y Premium) se cobran desde el primer día; el gancho gratis sigue siendo el plan Básico. La 182 pone `trial_days = 0` y los textos de registro, planes, portada, Mi cuenta y términos dejan de prometer días gratis. Los restaurantes que ya estaban en prueba la terminan como estaba.
- **Hoy por etapa y Primeros pasos por resultado** (fichas 2.1 y 2.2 de la auditoría; rama `feat/hoy-por-etapa`; maqueta aprobada `docs/diseno/MAQUETA_HOY_POR_ETAPA_2026-11-15.html`) · **migración 183, antes de desplegar**:
  - Hoy elige sola su versión. **Nuevo:** la guía «Llega a tu primer pedido», sin cifras en cero. **Operando:** arriba, hasta tres cosas que piden acción (pedidos por aceptar, pedidos atascados en cocina, comida lista que espera, caja sin abrir…), con «Ver N más» para el resto. **Cerrado:** cuando la caja ya cerró y no queda nada vivo, lo cobrado del día, el cuadre y lo comprobable de la semana.
  - La cifra grande es **«Cobrado hoy»**, el mismo libro de Caja, con «Por cobrar» y el estado de la caja al lado. Lo pedido queda en una línea debajo. Quien no tiene Caja ve «Pedido hoy».
  - «En curso» y «La casa» se juntan en **«Servicio»**, con lo que está listo primero. Ya no repite «Mesa 7 · Mesa 7». El lema y los platillos sin foto pasan a «Mejora tu carta», al final. En la PC, la tendencia va en una segunda columna.
  - **Primeros pasos por resultado:** publicar platillos, abrir la carta como cliente y recibir un pedido de prueba (sin pedidos en el plan, poner el QR). Si no hay categorías, el primer platillo crea «Platillos».
  - **Pedido de prueba** (migración 183): el dueño lo pide desde su carta con un pase firmado y lo ve en Pedidos con la etiqueta «Prueba». Al estar listo, «Terminar la prueba» lo cierra sin cobro, repone existencias y devuelve canjes. No registra cliente ni cuenta en cifras, caja, puntos ni tope de pedidos.
  - «Tu menú en línea» ya no dice «Piden 263 %»: cuenta solo los pedidos hechos desde la carta y los divide entre las personas distintas.
  - La tarjeta «Funciones disponibles en Premium» sale de Hoy y pasa al final de Negocio › Resumen.

## v0.22.0 · 2026-11-15 · Video «Un solo lugar» en la portada y serie «Otra vez»
PR #122 (merge `3a2046e`) · sin migraciones. Para que la portada cambie en producción basta desplegar el código.
- **La portada abre el video «Un solo lugar»** en lugar de la animación «Las tres fugas»: en pantallas anchas se ve el horizontal y en las verticales (teléfono) el vertical, a pantalla completa. La tarjeta muestra el gancho —«Hoy tu restaurante vive en 8 lugares»— con un bucle sin sonido y la etiqueta «Qué es Leogin · 53 s»; el video (unos 3 MB) solo se descarga al tocar «play». `/vende-en-linea` no cambia y la ruta `/intro` queda sin enlace desde la portada.
- **Video general «Un solo lugar»** (`promo-video/`, 53,4 s, vertical y horizontal): el restaurante repartido en ocho lugares se junta en uno; luego los tres tipos de negocio con pantallas reales de Rincón 502, cocina, caja y ventas, y el cierre con QR. Guion: [`docs/negocio/GUION_VIDEO_UN_SOLO_LUGAR_2026-11-15.md`](docs/negocio/GUION_VIDEO_UN_SOLO_LUGAR_2026-11-15.md).
- **Serie «Otra vez»**, aprobada por el dueño para visitas y redes: el domingo de hora pico se congela, se rebobina y se repite con Leogin. Tres videos de 45,6 s (con meseros, sin meseros y venta en línea), cada uno en vertical y horizontal. Guion: [`docs/negocio/GUION_VIDEO_OTRA_VEZ_2026-11-15.md`](docs/negocio/GUION_VIDEO_OTRA_VEZ_2026-11-15.md).
- Ningún video muestra precios ni prueba gratis, y ninguno hace zoom sobre las pantallas: lo señalado queda nítido dentro de un anillo y el resto se desenfoca. Se reproducen con `npm run otra-vez:grabar`, `otra-vez:render`, `un-lugar:render` y `un-lugar:web`.

## v0.21.0 · 2026-11-15 · Video promocional y pedido que llega a cocina
PR #118 (merge `a6ca706`) y PR #117 (merge `0a1dbb5`) · migración 181. La 181 no depende del despliegue: corrige producción en cuanto se corre (fuera de la hora pico, porque bloquea `orders` un momento). Ningún cambio de la app pide desplegar.
- **«Enviar a cocina» ya funciona con un pedido recién hecho** (migración 181): desde v0.18.0, todo pedido nuevo respondía «Operación de pedido inválida.» al mandarlo a cocina u operarlo desde Pedidos en vivo, porque nacía sin versión (`orders.updated_at` vacío). Ahora la versión nace con el pedido, los pedidos que ya existían la toman de su hora de creación y la columna no puede volver a quedar vacía.
- **Video promocional «Bajo control»** (`promo-video/`, aparte de la app): anuncio vertical de 40 s para TikTok y Reels, dirigido a la cafetería o restaurante pequeño que empieza. Las pantallas son de la app real, con datos ficticios de Rincón 502. Lo graba Playwright y lo monta Remotion. Trae tres ganchos para pruebas A/B y música hecha con código, sin derechos de terceros. Se reproduce con `npm run seed`, `grabar`, `render` y `verificar`. Guion: [`docs/negocio/GUION_VIDEO_PROMO_2026-11-14.md`](docs/negocio/GUION_VIDEO_PROMO_2026-11-14.md).

## v0.20.0 · 2026-11-11 · Nada saturado, segunda parte
PR #112 (merge `551a3f2`) · sin migraciones · en producción desde la noche del 2026-11-11 (`prod-2026-11-12`; `prod-2026-11-11` marca el despliegue anterior del mismo día).
- **Nada saturado, segunda parte** (rama `feat/nada-saturado-2`; maqueta aprobada `docs/diseno/MAQUETA_NADA_SATURADO_2_2026-11-11.html`):
  - Cocina: una fila con las estaciones y «⋯» (probar sonido, silenciar, modo servicio y filtro por etapa). Salen la tarjeta de estado y el título «Pase»; el sonido solo avisa cuando está apagado o en silencio, con su botón.
  - Caja › Cierre del turno: los tres pasos y «⋯» (fecha, nombre del turno, «Guardar y seguir después»); en el teléfono el cuadre (esperado y diferencia) va en el pie junto a «Siguiente». Ningún cálculo ni paso cambia.
  - Clientes: primero el buscador; «Todos N» y «Sin venir +30 días» como píldoras; el resumen queda en un renglón y sale «Total histórico»; en el teléfono cada fila enseña el gasto a la derecha.
  - Negocio: «Tu año con Leogin» baja debajo de las cifras. Ajustes: sale la frase de arriba y entra un buscador de ajustes.

## v0.19.0 · 2026-11-11 · Experiencia práctica y sin saturar
PR #110 (merge `c9e7ce5`) · sin migraciones · en producción el 2026-11-11 (`prod-2026-11-11`).
- **Experiencia práctica, sin saturar** (rama `feat/experiencia-practica-movil`; principio rector del dueño, 2026-11-10):
  - Tomar pedidos: el salón pasa de título + contador + tres botones + filtros + zonas + pie fijo a una fila de mandos (Mesas | Plano · buscar · Para llevar) y una de filtros. Quien toma el pedido elige plano o mesas y el aparato lo recuerda; el teléfono abre en mesas. Las mesas libres ocupan menos, las que están fuera del plano siguen la página, tocar una mesa libre abre la carta directo y «atrás» sin nada apuntado vuelve al salón.
  - Carta del mesero: con dedo, los favoritos son una tira deslizable sin teclas; el pie «0 por enviar · Q0.00» ya no sale vacío.
  - Un plato personalizable abre su hoja al tocarlo (antes entraba sin opciones salvo grupo obligatorio) y la hoja usa las mismas reglas que la ficha del comensal: opción por omisión, mínimos y máximos.
  - Menú en línea: vuelve la barra de icono y nombre, ahora sólida y con la paleta del restaurante; el carrito es un solo botón. La cápsula gris queda solo en superadmin.
  - Panel: el aviso «Estás administrando…» es una línea y no una tarjeta; «Pantalla completa» sale de la barra del teléfono.
  - Pedidos en vivo: el estado («En línea · sin incidencias») solo ocupa sitio cuando hay algo que atender; las cifras quedan en un renglón («N pedidos hoy»); los listos van primero; exportar baja al pie en el teléfono.
  - Menú › Platillos: una fila (buscar, filtros, «+») y una de categorías con «Agotados» como píldora; los filtros ocasionales, el orden y «Seleccionar varios» van en una hoja (exportar, al pie en el teléfono); la fila entera abre el platillo.
  - Hoy: primero el resumen del día; la guía de pasos empezada es una fila; salen «Agregar platillo», el nombre repetido y el pie del plan.
  - Método escrito para cualquier asistente: `docs/guias/GUIA_DISENO_NADA_SATURADO.md`, enlazado desde `CLAUDE.md` y el nuevo `AGENTS.md`. Maqueta aprobada: `docs/diseno/MAQUETA_NADA_SATURADO_2026-11-10.html`.

## v0.18.0 — 2026-11-10 · Auditoría integral: olas 0 y 1
PR de integración `release/integracion-2026-11-09` (#72–#108) · migraciones 154–180. En producción: 155–180 en un solo script ANTES del despliegue y la 154 DESPUÉS ([guía, parte 7d](docs/guias/GUIA_DESPLIEGUE.md)).
- **Correcciones de la Ola 0 que faltaban** (fichas 0.1–0.6, 0.8, 0.10, 0.11 y 0.13):
  - textos y enlaces que prometían otra cosa (0.1);
  - una sola fuente para precio y alcance de cada plan (0.2);
  - un error de consulta ya no se muestra como vacío ni como cero (0.3);
  - pausa de pedidos inmediata, confirmada y con fin automático (0.4, migración 155);
  - cupones que valen el día completo en la zona del local, programados y con estado único (0.5, migración 154);
  - pedido, cupón y puntos en una sola operación (0.6, migración 157);
  - compras creadas en una transacción y sin reabrir una recibida (0.8, migración 159);
  - un solo corte de caja por periodo y «sin apertura» marcado en el historial (0.10, migración 158);
  - la cola offline dice si guardó y la del mesero se reenvía sola (0.11);
  - pruebas del circuito del dinero en Postgres (0.13).
- **Lo ya descrito abajo** de las fichas 0.7, 0.9, 0.12, 0.14–0.19 y 1.0–1.12.
- **Herramienta:** `scripts/armar-migraciones-produccion.mjs` junta un rango de migraciones en un script transaccional con guarda contra doble aplicación.

- **Pedido y seguimiento honestos del comensal** (auditoría 1.12):
  - la confirmación dice «lo recibió; te avisamos cuando lo acepte», sin el «20–30 min» ni el «notificado al instante» fijos;
  - el seguimiento muestra Recibido, Aceptado, En preparación (platos listos), Listo y Entregado con su hora real;
  - si en 10 minutos no lo aceptan, lo dice y da el WhatsApp del local;
  - la carta confirma la mesa del QR, y una mesa que no existe no recibe pedidos.
- **Ficha y carrito del comensal** (auditoría 1.11):
  - opciones inequívocas: lo obligatorio sin predeterminada empieza vacío y se respeta el mínimo;
  - carrito accesible con «Cambiar» por línea;
  - aviso de lealtad legible en oscuro;
  - «Agotado · vuelve mañana» y «Otros» para lo que no tiene categoría.
- **Inventario y agotados con intención** (auditoría 1.10, migración 180):
  - agotar «hasta mañana», «hasta reponer» o «hasta que lo active», y agotar por ingrediente;
  - cobertura «N de M» y «Por revisar hoy»;
  - ajustes con motivo bajo bloqueo y activación del control en lote.
- **Catálogo** (auditoría 1.9, migración 179): ficha progresiva, filtros combinables, cambios en lote con vista previa, duplicar y borrar categoría con destino.
- **Recepción** (auditoría 1.8, migración 178): agenda con capacidad, «no asistió», aviso honesto y día de negocio.
- **Permisos por trabajo** (auditoría 1.7, migración 177): plantillas por puesto, Caja separada en capacidades y arqueo ciego opcional.
- **Navegación inferior del comensal y superadmin.** La cápsula sigue la referencia aprobada: gris claro, bisel elevado, selección negra e iconos junto al texto. El comensal muestra cantidad, producto e importe sobre la barra cuando tiene un carrito. Superadmin conserva tres accesos visibles y reúne los otros cuatro en «Más». El panel del restaurante conserva sus accesos operativos.
- **Pedidos en vivo** (auditoría 1.6, migración 176). El tablero avisa cuando un filtro oculta una incidencia. Cada pedido tiene un historial de estados, anulaciones, cobros y avisos fallidos. Los avances y anulaciones del tablero recuperan el resultado de un reintento y detectan cambios hechos desde otro dispositivo.
- **Cocina por etapa y estación** (auditoría 1.5, migración 175): cada puesto marca sus platos y Pase confirma cuándo los recoge Servicio. El tablero separa los tiempos de preparación y espera de salida, y muestra variantes, alérgenos, anulaciones y fallos de impresión en la comanda.
- **Servicio estable por turno** (auditoría 1.4, migración 174): los favoritos tienen puestos fijos en cada dispositivo. Tomar pedidos busca por nombre o alias y conserva los borradores al cambiar de mesa. La comanda distingue saldo enviado, platos por enviar y notas para cocina.
- **Salón y comanda** (auditoría 1.3, migración 173): el plano permanece junto a la comanda en escritorio y el teléfono abre cada mesa por separado. Cobrar conserva los pedidos pendientes de entrega. El personal confirma la limpieza antes de volver a sentar a un grupo. Traslados y llegadas desde Recepción actualizan la ocupación en una transacción.

## v0.17.0 — 2026-11-02 · Tomar pedidos como un POS y En línea con tope
PR #63-#69 · migraciones 151-153 (en producción: la 152 ANTES del despliegue, la 151 cuando sea, la 153 DESPUÉS; la 149 ya no hace falta)
- **El plano cabe en cualquier pantalla** (PR #63): en el teléfono el plano de Mesas medía 620 px de ancho mínimo y el de Tomar pedidos 460 px en 4:3 (el editor guarda 16:10), así que la página entera se corría de lado y las mesas se encimaban. Ahora los dos usan un visor común: se encuadra en lo dibujado, se gira 90° solo en pantalla vertical (con botón para girarlo a mano), las mesas miden lo que permite su vecina más cercana con 44 px de mínimo, y se acerca con dos dedos, Ctrl + rueda o botones; al acercar, cada mesa enseña más. Las zonas son pestañas tocables con cuántas mesas tienen gente («Salón 3/14»). «Fuera del plano» ya no cuenta las mesas colocadas en otra zona.
- **La carta del mesero con la foto de cada plato** (PR #64): funciona como cualquier POS. Un toque agrega uno, o abre la hoja si el plato tiene un grupo obligatorio. El número de la esquina dice cuántos van, «−» quita uno y «⋯» abre opciones y nota. Sale «Quedan N» cuando quedan pocos y «Agotado» en gris; sin foto, iniciales sobre un color fijo, y si el restaurante no tiene fotos se quedan las tarjetas compactas. Son 3 columnas en el teléfono, 5 en tablet y 4 en la PC.
- **Cinco funciones de POS en Tomar pedidos** (PR #66):
  - «Mis mesas»: un filtro con solo las mesas del mesero;
  - agotar un plato desde el servicio y devolverlo con «Ya hay», para quien tiene permiso de carta;
  - «Otra ronda»: copia la última ronda de la mesa al carrito contra la carta de hoy;
  - alergias de la mesa (migración 151): se anotan una vez, se ven en rojo en la comanda y salen en cada envío como «ALERGIA: …»;
  - pasar un plato ya enviado a otra mesa o a otro asiento (migración 152): `move_order_item` reparte subtotal, propina y total en una transacción y no deja mover lo anulado ni cuentas con cobros o descuentos.
- **Arreglo: dueños con varios restaurantes** (PR #66): no podían mandar comandas en la sucursal a la que entran por membresía («No autorizado» y el pedido de vuelta al carrito). Ahora la comprobación es la misma que en el resto del servicio.
- **Se retiran los encargos y la transferencia del comensal** (PR #67, migración 153): por decisión del dueño salen **Pedidos › Encargos**, la franja de encargos del menú, la opción «Transferencia» del checkout con su comprobante, la cuenta del restaurante en Ajustes › Pedidos y cobro y el aviso de pago en la tarjeta del pedido. La 153 devuelve el archivado automático al de la 099 y borra `encargo_fechas` y sus columnas en `orders`. **Paga tu plan** (148) no cambia.
- **Tope de 300 pedidos al mes en En línea** (PR #69): es lo que ahora lo separa de Estándar. Es un tope blando: nunca se corta un pedido. El panel «Hoy» avisa al llegar al 80 % y al pasarlo, Mi suscripción enseña «Pedidos este mes: N de 300» y se pide pasar a Estándar el mes siguiente. Cuenta el mes del calendario en la zona del restaurante, sin los cancelados. Planes, el alta y /vende-en-linea lo dicen y presentan En línea con zonas de reparto y seguimiento del pedido.
- **CI con la CLI 3 de Supabase** (PR #68): la versión nueva ya no aceptaba `[inbucket]` en `config.toml` y `supabase start` fallaba en todos los PR. Ahora la sección se llama `[local_smtp]` y la CLI queda fijada en 3.0.0.

## v0.16.0 — 2026-11-02 · Paga tu plan, encargos y plan En línea
PR #58-#61 · migraciones 148-150 (pendientes en producción: aplicar en ese orden ANTES del despliegue)
- **Plan de necesidad y plan En línea** (PR #58 y #59, [plan](docs/planes/PLAN_NECESIDAD_Y_PLAN_EN_LINEA_2026-10-28.md)): qué agregar para que un restaurante *necesite* Leogin, en nueve fases. Decisiones del dueño: un plan para quien solo vende en línea a **Q99**, el cobro de Leogin por transferencia pero profesional, y «Leo contesta tu WhatsApp» queda pendiente. Este hito cierra las fases 1 a 3.
- **Paga tu plan** (PR #59, migración 148): «Mi suscripción» enseña cómo pagar en tres pasos: la cuenta con botón de copiar, un código de pago fijo (`LG-XXXXXX`) y la subida del comprobante a un bucket privado. El comprobante queda «en revisión» hasta que el super admin lo aprueba o lo rechaza con motivo en la bandeja nueva **Finanzas › Comprobantes**. Aprobar marca pagadas las facturas y reactiva al restaurante si estaba suspendido. Hoy avisa del cobro pendiente y Super › Configuración guarda la cuenta en campos separados.
- **Encargos con cupo** (PR #60, migración 149): en **Pedidos › Encargos** el restaurante abre una tanda («Tamales del sábado») con día de entrega, cierre y cupo, y puede pedir pago por adelantado. El menú enseña una franja con «Quedan N» y deja encargar aunque el local esté cerrado. El encargo sale en la tarjeta del pedido y en la comanda, y el seguimiento dice para cuándo es. Si dos personas piden el último lugar a la vez, solo una se lo queda. La 149 también evita que el archivado automático de 6 horas cancele los encargos antes de su día.
- **Pago por transferencia del comensal** (PR #60, migración 149): el restaurante pone su cuenta en **Ajustes › Pedidos y cobro**. El cliente elige «Transferencia», ve la cuenta en el seguimiento y sube su comprobante. El restaurante lo confirma desde la tarjeta del pedido («Confirmar pago» o «No llegó»). Con el pago enviado, el cliente ya no puede cancelar solo.
- **Plan En línea** (PR #61, migración 150): Q99 al mes, sin costo de alta, para llevar y a domicilio, encargos y transferencia, con 150 productos y 1 usuario. No incluye comer en local, finanzas, cupones, lealtad ni mesero. La 150 lo agrega a la restricción de planes, al cobro y a su piso de módulos (sin ella habría recibido gratis los de Premium). Se ve en `/planes`, en la portada (cuatro planes, en 4, 2 o 1 columna), en el alta y en `/vende-en-linea` («Menos de Q4 al día»).
- **Cambiar de plan desde el panel** (PR #61): Mi suscripción muestra los cuatro planes y, antes de confirmar, el precio, desde cuándo se cobra y lo que se deja de tener al bajar. Al bajar se apagan los módulos del plan anterior y se ajustan los modos de pedido y la mensualidad. Solo el dueño puede hacerlo. Se quitaron los botones «Actualizar a…» que abrían WhatsApp.
- **Arreglos** (PR #61): cinco pantallas decidían si un restaurante tiene panel de mesero con una lista de planes escrita a mano; ahora lo leen del plan.
- **Dependencias por avisos de seguridad** (PR #59): `node-forge` 1.4.2, que usa `acme-client` para el HTTPS del hub local.

## v0.15.0 — 2026-10-27 · Vende en línea
PR #55 y #56 · sin migraciones
- **Leogin para quien vende en línea** (PR #56, [plan](docs/planes/PLAN_PORTADA_Y_VENDE_EN_LINEA_2026-10-27.md)): página `/vende-en-linea` para quien vende por WhatsApp o Instagram sin local («Tu menú en un link. Tus pedidos, en orden.»), con el chat que se vuelve un pedido, lo que no le va a estorbar tachado, la Vitrina por temporadas y «Menos de Q7 al día». Puerta en la segunda pantalla de la portada y enlace en la cabecera, el menú y el pie. El alta llega con Estándar «para llevar + a domicilio» ya marcado.
- **Video «Del chat al pedido»** (PR #56, mismo plan §3): 30 s vertical (y corte de 15 s) para quien vende en línea, hecho con código como la intro: el chat lleno de «¿precio?» y el pedido perdido, Leo, el link en la bio, el cliente que pide solo, el pedido que llega completo y la semana. Se ve en `/vende-en-linea` («Míralo en 30 segundos», ruta `/intro-en-linea`); `grabar-video.mjs` y `publicar-en-web.mjs` aceptan `--archivo en-linea.html`.
- **La portada en el teléfono** (PR #56): sin desborde lateral (la intro salía cortada), el video en el primer pantallazo, cabecera sólida, la vitrina de diseños «mitad y mitad», menos recorrido en «Del caos al control», cifras 2×2 y carruseles; la intro vertical centrada.
- **También en PR #56:** en el teléfono la tarjeta de la intro es cuadrada, con la versión vertical (el gancho casi al doble de tamaño); el panel de quien vende solo en línea ya no enseña Mesas, Tomar pedidos ni Salón con candado; Leo del video con los dos brazos y la campanita (#55); y los videos ya no salen con una franja oscura de 8 px en el borde.
- **Leo con los dos brazos en la intro** (PR #55): el Leo de la intro solo dibujaba el brazo izquierdo y no tenía la campanita; ahora lleva el brazo derecho apoyado en la campana, igual que el componente `leo.tsx`. Se regeneró `/intro`. Los medios de la portada (imagen y bucle) no tienen a Leo, así que no cambian.

## v0.14.1 — 2026-10-27 · Leo v3 y sticker de logros
PR #51-#53 · sin migraciones
- **Leo v3** (PR #51 y #52, [propuesta](docs/diseno/marca/leo-v3-propuesta.html) y [variantes](docs/diseno/marca/leo-v3-variantes.html)): silueta S2 con campanita en la punta del pie y ojos E1. Tiene ceja derecha siempre alzada, sonrisa con dientes y dos brazos, con tres niveles de detalle según el tamaño (completo, compacto y mínimo, con color plano en los chicos). Aplicado en el componente y en la intro.
- **Pie recto y sticker de logros** (PR #53, [hoja de cara y sticker](docs/diseno/marca/leo-cara-y-sticker.html)): el pie termina en punta recta para que la silueta no se lea como bota, en el panel y en la intro. Leo sale como calcomanía (borde blanco, giro y animación de pegado) solo en los logros del panel: la fiesta del primer pedido, las tarjetas de hito, el récord de «Tu día» y «Tu año». La cara se queda igual.

## v0.14.0 — 2026-10-27 · Pídelo tú mismo
PR #45-#49 · sin migraciones
- **Pídelo tú mismo** (PR #49, hallazgo EV-01 de la [auditoría de experiencia y venta](docs/auditorias/AUDITORIA_EXPERIENCIA_Y_VENTA_2026-10-27.md)): la demo de Rincón 502 deja pedir. El carrito termina en «Enviar mi pedido de prueba» y enseña «¡Así le llegó a la cocina!», el panel con el pedido sonando, que se puede aceptar y marcar listo. En la web, en PC, «Haz un pedido de prueba» abre una sala con su QR: lo que el visitante pide desde su celular aparece y suena en el panel de la página, con su nombre. Sin base de datos (difusión de Supabase Realtime).
- **Auditoría de experiencia y venta** (PR #46): el panel, la web y el catálogo evaluados con la vara de Nintendo y Apple y de venta, con pasada en pantalla. 19 hallazgos (EV-00 a EV-18; EV-12 ya estaba hecho); quedan pendientes EV-02 a EV-09 y EV-13.
- **Primera impresión** (PR #48): Hoy ya no dice «↓ 100 %» antes de la primera venta, sino con cuánto cierra un día igual (EV-15). El aviso de la PC principal deja de salir en todas las pantallas y pasa a «Necesita tu atención» en Hoy, solo con pedidos; el tour de bienvenida no se abre encima de los primeros pasos (EV-14). El panel dice «platillo» en todas partes (EV-17). Las llamadas al mesero dejan de contar a las 3 horas (EV-18). En la web, «0 apps que descargar» en lugar de «7 herramientas» y Premium «Recomendado» en lugar de «Más popular» (EV-10 y EV-11).
- **Arreglos** (PR #47): Tomar pedidos salía en blanco y Cocina devolvía al login al dueño del modelo de membresías (EV-00). «Carbón de Autor» salía clara pese a ser la paleta oscura insignia; ahora tiene sus colores, y el alta arranca en claro con la paleta nueva «Lino & Coral», igual que antes (EV-16).
- **Ventana con versión vieja** (PR #45): una pestaña abierta desde antes de un despliegue se recarga sola ante «Failed to find Server Action» en vez de quedarse rota.

## v0.13.0 — 2026-10-26 · Tu restaurante, bajo control
PR #27, #28, #33-#36, #38-#42 · migraciones 145-147 (aplicadas en producción antes del despliegue)
- **Tu restaurante, bajo control** (PR #38 y #39, [estrategia de atracción](docs/negocio/ESTRATEGIA_ATRACCION_2026-10-25.md)): la promesa de marca, Leo v2 y una portada nueva con la intro animada de 54 s («Las tres fugas», con cortes de 30 y 15 s para redes) en `/intro`, «Del caos al control» al deslizar y la vitrina «Tu menú, a tu manera» con el menú de verdad en las 8 estructuras.
- **El menú y el panel se mueven con sentido** (PR #40, [plan](docs/planes/PLAN_EXPERIENCIA_VIVA_2026-10-26.md)): en el menú los platillos entran al deslizar y vuelan al carrito; en el panel las cifras ruedan, el pedido nuevo cae y la caja se estampa al cuadrar.
- **Rincón 502, el único restaurante de ejemplo** (PR #39 y #41): la demo en vivo, las pruebas, los scripts, las guías y Leogin Desktop dejan Azúcar Negra.
- **Momentos pico, Leo y ganchos** (fases C, D y E de la [estrategia de atracción](docs/negocio/ESTRATEGIA_ATRACCION_2026-10-25.md), PR #42, migración 147, [plan](docs/planes/PLAN_MOMENTOS_PICO_2026-10-26.md)). **Panel:** «Termina de armar tu restaurante» arranca en 20 % y Leo señala el paso que sigue; Leo en todas las pantallas vacías; el primer pedido del restaurante es una fiesta; en Hoy, el plato estrella, la hora pico y el récord del día cuando lo es de verdad; hitos (100 pedidos, primer mes, cada año); al cerrar el turno, lo vendido en el día con su récord y un aviso al dueño; «Comparte tu plato del día» y «Tu año con Leogin» con imagen para el estado de WhatsApp. **Menú:** al enviar el pedido vuela, suena un «pop» y la palomita se dibuja en verde; se dicen los puntos que suma y cuánto falta para el premio (o los que se pierden sin cuenta); doble de puntos en el primer pedido desde el celular y sorpresa de la casa al azar, las dos en Lealtad. **Web:** «Crear mi menú gratis», «Míralo en tu celular» con QR en computadora, la tarjeta de la intro en movimiento y «Ver todo lo que incluye»; al crear el restaurante, «Así se ve TU restaurante». **Billetera:** Leo da la bienvenida.
- **Cuenta Leogin del comensal** (PR #33-#35, migración 146, [plan](docs/planes/PLAN_BILLETERA_COMENSAL_2026-10-25.md)): una sola cuenta de Google para todos sus restaurantes, la billetera «Mis restaurantes» en `distleogin.com/billetera` y el puente que abre su sesión en cada restaurante por el link estable `/m/<slug>`.
- **Menú del comensal: «Atrás» y Esc cierran la hoja abierta** (auditoría de navegación 2026-10-14, PR #28): el platillo, el carrito, Mi cuenta, Mis puntos y Mis pedidos dejan una entrada en el historial, así que el gesto «Atrás» de Android cierra la hoja en vez de sacar del menú (o devolver a la cámara si se entró por un QR), y Esc la cierra en PC. Volver desde el pago reabre el carrito.
- **Barra del panel con roles estrechos** (misma auditoría, PR #28): el mesero puro ya no ve «Hoy» (que lo devolvía a Tomar pedidos) ni una barra inferior con un solo destino, y su salón gana esos 56 px; el botón «Tomar pedido» ya no depende de tener «Menú»; con barra lateral (tablet y PC) «Pedidos» vuelve a marcarse en Tomar pedidos, y el título dice la pantalla cuando no hay fila de pestañas.
- **Caja por turnos** (FUN-01, PROD-02…06 de la [auditoría de salida a producción](docs/auditorias/AUDITORIA_SALIDA_PRODUCCION_2026-10-09.md), PR #27, migración 145, [plan](docs/planes/PLAN_CAJA_TURNOS_2026-10-09.md)): el turno se abre con quién y fondo y su cuadre cubre solo lo **cobrado** desde el cierre anterior (una mesa abierta ya no es un «faltante»; dos turnos al día cuadran cada uno lo suyo y el historial suma el día). Antes de cerrar avisa de mesas, domicilios y pedidos para llevar sin cobrar. Hora de corte del día por restaurante (05:00 por omisión, en Ajustes › Horarios) para caja, gastos, propinas, Hoy, reportes y analítica. «Cobros de este turno» deja corregir el método, reabrir una mesa cobrada por error y devolver todo o una línea (hasta 3 días), con motivo, firma de encargado y bitácora; el reporte de ventas enseña las devoluciones aparte. Un corte ya no se borra: el último se anula con motivo y firma y el turno se vuelve a contar.
- **Arreglos** (PR #42): el asistente para crear un restaurante se saltaba el resumen («Continuar» lo creaba ahí mismo); la ventana de la intro de la portada salía pegada arriba a la izquierda; la CI dejó de pasar ESLint por el GSAP minificado de la intro.
- **Dependencias por avisos de seguridad** (PR #36): Next.js 16.4.3, zod 4, `dompurify` 3.4.17 y `follow-redirects` 1.16.2.

## v0.12.0 — 2026-10-13 · Auditoría de salida a producción
PR #10-#25 · migraciones 142-144 (pendientes en producción, en ese orden)
- [Auditoría de salida a producción](docs/auditorias/AUDITORIA_SALIDA_PRODUCCION_2026-10-09.md): qué falta para vender (errores del sistema, errores humanos, seguridad, legal y fiscal, funciones). Los planes de servidores quedan como decisión cerrada (Render Starter en `render.yaml`).
- Arreglos de la auditoría (migraciones 142-144): el dueño registrado solo ya puede subir fotos y logo (142); cobrar una mesa cierra solo lo que leyó y registra el pago una vez; la cancelación del comensal es atómica y ya no pisa la confirmación de cocina (143); anular o cancelar devuelve los puntos canjeados y el uso del cupón (144); el cambio de estado usa el restaurante del pedido para comanda, puntos, FEL y bitácora; la bitácora anota precios, borrados, cupones, gastos, pausa y horario, con filtro por persona.
- Dependencias al día: grupo de menores de la plataforma (Next.js 16.4.0, React 19.3, `@supabase/ssr` 0.12.7, entre otras), del agente de impresión y de Leogin Desktop, y las GitHub Actions. Dependabot ya no propone versiones mayores de zod, TypeScript, vitest ni `@types/node` (se migrarán a propósito).
- Seguridad de dependencias (SEG-01/02/03/05 de la [auditoría de salida a producción](docs/auditorias/AUDITORIA_SALIDA_PRODUCCION_2026-10-09.md)): Next.js 16.2.7 → 16.3.8 (cierra la vulnerabilidad crítica de saltarse el proxy y las de ejecución remota), `sharp` 0.34 → 0.35.5 (fotos subidas en `/img`), `npm audit fix` para el resto. La CI ahora corre las pruebas unitarias, el `build` y un `npm audit` de producción; Dependabot revisa cada semana las dependencias de la plataforma, el agente, Leogin Desktop y las GitHub Actions.
- Vista previa en vivo del editor de personalización fiel al menú real: ya no se pinta con los colores de Leogin (coral y grises claros) en lugar de los del restaurante; el editor arranca con el nombre y lema reales; y la vista previa muestra también el botón de WhatsApp, la pestaña de Fidelidad, «Llamar al mesero» y el selector de idioma.

## v0.11.0 — 2026-10-09 · Estructura Vitrina y lanzamientos
`5388e2f` · migración 141
- Orden de la carpeta: documentación en `docs/` por tipo, archivos de prueba fuera del repositorio.
- Flujo de git: ramas + Pull Request, plantilla de commit, hooks `pre-push` y `commit-msg`, `.mailmap`.
- Estructura de menú **Vitrina** (8.ª) para comercios que venden con la vista: pieza grande por producto, portada de cartel y paletas Cereza, Cacao y Pistache. Opcionales en cualquier estructura: cinta de anuncios, modo lanzamiento con cuenta regresiva y aviso «quedan pocas». Plan: [`PLAN_VITRINA_2026-10-09`](docs/planes/PLAN_VITRINA_2026-10-09.md).
- Vitrina, Fase 2 (migración 141): la edición abre y cierra de verdad (el servidor rechaza pedidos en línea fuera de la edición), archivo de ediciones con «Agotado en …», próximo drop con «Avísame por WhatsApp» y «Quedan 9 de 30».

## v0.10.0 — 2026-10-08 · Acceso y monitoreo antes del lanzamiento
`ef37fa0` · migraciones 136-140
- Candados de escritura y de pedidos/dinero, permisos por sección del panel.
- Super admin con segundo factor y salud de clientes.
- Plan: [`PLAN_ACCESO_Y_MONITOREO_2026-10-08`](docs/planes/PLAN_ACCESO_Y_MONITOREO_2026-10-08.md). Pendiente según el plan: TOTP/2FA completo, Sentry y cron.

## v0.9.0 — 2026-10-04 · Auditoría de pulido (146/148)
`3990f46` · migraciones 134-135
- Textos y claves, piezas comunes, pantallas largas y buscadores, marketing.
- Pedidos y Mesas según la maqueta aprobada (D-2); QR de mesa con dirección corta `/m/<slug>/<mesa>` (D-5).
- Render movido a Virginia, junto a Supabase.
- Registro: [`AUDITORIA_PULIDO_2026-10-02`](docs/auditorias/AUDITORIA_PULIDO_2026-10-02.md).

## v0.8.0 — 2026-09-26 · Auditorías QA visual y de velocidad
`61911fb`
- ~60 arreglos de la auditoría QA visual de todo el panel.
- Imágenes servidas desde `/img`, CSS del admin aparte, «Enviar a cocina» optimista.
- Registro: [`AUDITORIA_2026-09-25`](docs/auditorias/AUDITORIA_2026-09-25.md).

## v0.7.0 — 2026-09-08 · Impresión por estación (M-07)
`12db70e` · migración 130
- Cinco fases: estación, reparto de comandas, papeles, pantalla de activación y reparto sin internet.
- Plan: [`PLAN_IMPRESION_POR_ESTACION`](docs/planes/PLAN_IMPRESION_POR_ESTACION.md).

## v0.6.0 — 2026-09-02 · Origen único y auditoría del salón
`e94c493` · migraciones 124-127
- El panel pasa de subdominio a `/panel/<slug>`.
- 25 hallazgos de Mesas y Tomar pedidos.
- Plan: [`PLAN_ORIGEN_UNICO`](docs/planes/PLAN_ORIGEN_UNICO.md).

## v0.5.0 — 2026-08-26 · Sistema de acceso y rediseño del salón
`745f8d9`
- Login con Google, «Mi cuenta» multi-restaurante, gerentes e invitaciones.
- Rediseño de pedidos y mesas, modo servicio, avisos.
- Plan: [`PLAN_ACCESO_MULTICUENTA`](docs/planes/PLAN_ACCESO_MULTICUENTA.md).

## v0.4.0 — 2026-07-27 · Red de seguridad (CI) y preventa
`4bb2aec` · migraciones 091-092
- CI con Supabase efímero, prueba E2E de pedidos y auditoría de funciones `security definer` en cada push.
- Precios unificados y caja de herramientas de venta.
- Plan: [`PLAN_CORRECCION_PREVENTA`](docs/planes/PLAN_CORRECCION_PREVENTA.md).

## v0.3.0 — 2026-07-22 · Cierre del plan de auditoría de lanzamiento
`1cb9197` · migraciones 074-088
- Login de personal por PIN, anulación con motivo y PIN, auto-archivo de mesas.
- Kardex con costo promedio ponderado y respaldo self-service.
- Alérgenos y dietas, menú bilingüe, lista de espera.
- Plan: [`PLAN_AUDITORIA_LANZAMIENTO`](docs/planes/PLAN_AUDITORIA_LANZAMIENTO.md).

## v0.2.0 — 2026-07-11 · Modo offline y Leogin Desktop
`94c2c78`
- Hub local que toma pedidos sin internet, imprime y sincroniza; cola de pedidos idempotente.
- Leogin Desktop (Tauri v2) v0.3.0 con agente de impresión v0.7.0.

## v0.1.0 — 2026-06-21 · Primera versión etiquetada
`eef5c61`
- Menú digital, pedidos, panel de administración y agente de impresión.
