import { planSugerido, type ComoTePiden } from '@/lib/alta';
import { PLAN_EN_LINEA_HABILITADO, PLANS, planPriceLabel, reglaDelTopeEnLinea, type PlanPricing } from '@/lib/plans';
import type { PreguntaPublica } from './consulta-publica';

const PLANES = { href: '/planes#comparativa', texto: 'Comparar planes' };

const casos: Record<ComoTePiden, { q: string; sugerencia: string; detalle: string; frases: string[]; continuar: string[] }> = {
  carta: {
    q: '¿Solo quieres mostrar tu carta?', sugerencia: 'Solo quiero el QR',
    detalle: 'Subes tus platos y precios, compartes el enlace y tus clientes los ven al escanear el QR. Es suficiente si los pedidos se toman por fuera de Leogin.',
    frases: ['solo quiero un qr', 'solo mostrar mi menu', 'solo necesito la carta', 'menu sin pedidos', 'solo quiero mi catalogo'],
    continuar: ['carta-editar', 'qr-impreso'],
  },
  llevar: {
    q: '¿Vendes para llevar o a domicilio?', sugerencia: 'Vendo por redes',
    detalle: 'Comparte tu carta en WhatsApp o Instagram. El cliente elige qué quiere, llena los datos de entrega o retiro y el pedido llega ordenado al panel.',
    frases: ['solo para llevar', 'solo a domicilio', 'solo por redes', 'venta desde casa', 'vendo desde mi casa'],
    continuar: PLAN_EN_LINEA_HABILITADO ? ['estado-pedido', 'tope'] : ['estado-pedido', 'funcion-finance'],
  },
  mostrador: {
    q: '¿Atiendes en mostrador?', sugerencia: 'Atiendo en mostrador',
    detalle: 'Puedes tomar el pedido en el mostrador, verlo en cocina y registrar el cobro en caja. Con la PC del local configurada también puedes imprimir comandas y recibos.',
    frases: ['solo mostrador', 'atendemos en mostrador', 'atiendo en el mostrador', 'despacho en mostrador', 'cobro en mostrador'],
    continuar: ['funcion-finance', 'funcion-printing'],
  },
  mesas: {
    q: '¿Atiendes mesas con meseros?', sugerencia: 'Tengo mesas y meseros',
    detalle: 'Tu equipo toma el pedido desde el panel de mesero, lo envía a cocina y cobra desde la mesa. También puedes ver en qué estado está cada mesa.',
    frases: ['mesas con meseros', 'tengo mesas y meseros', 'atendemos en las mesas', 'servicio a la mesa', 'atencion con meseros', 'atendemos con meseros'],
    continuar: ['funcion-waiter', 'funcion-kitchen'],
  },
};

export function escenariosPublicosLeo(pricing: PlanPricing): PreguntaPublica[] {
  return (Object.keys(casos) as ComoTePiden[]).map(caso => {
    const item = casos[caso];
    const plan = planSugerido(caso);
    const extra = PLAN_EN_LINEA_HABILITADO && caso === 'llevar' ? ' ' + reglaDelTopeEnLinea(planPriceLabel(pricing, 'ESTANDAR')) : '';
    return {
      id: `caso-${caso}`, q: item.q,
      a: `Para tu caso, empezaría por ${PLANS[plan].name} (${planPriceLabel(pricing, plan)}). ${item.detalle}${extra}`,
      frases: item.frases, etiqueta: item.sugerencia, siguientes: item.continuar,
      planRelacionado: `plan-${plan.toLowerCase()}`, enlace: PLANES,
    };
  });
}

export function primerosPasosPublicosLeo(demoUrl: string): PreguntaPublica[] {
  const opciones = { href: '/planes#comparativa', texto: 'Ver qué plan me conviene' };
  return [
    {
      id: 'producto', q: '¿Cómo funciona Leogin?', sugerencia: 'Cómo funciona',
      a: 'Publicas tu carta digital con precios y fotos, y compartes el enlace o el QR. Si activas pedidos, el cliente elige sus platos y el pedido llega a tu panel. Según cómo atiendas, también puedes enviarlo a cocina, registrar el cobro o trabajar desde el panel de mesero. ¿Quieres solo el QR, vendes para llevar, atiendes en mostrador o tienes mesas con meseros?',
      frases: ['que es leogin', 'como funciona leogin', 'que hace leogin', 'para que sirve leogin', 'que ofrece leogin', 'de que trata leogin', 'que venden ustedes', 'explicame leogin', 'como usan leogin los restaurantes'],
      siguientes: ['orientacion-negocio', 'demo'],
      enlace: { href: demoUrl, texto: 'Probar con un pedido de muestra' },
    },
    {
      id: 'orientacion-negocio', q: '¿Qué se ajusta a mi negocio?', etiqueta: 'Según mi negocio',
      a: PLAN_EN_LINEA_HABILITADO
        ? 'Si solo muestras el menú, puedes empezar con Básico. Para llevar o a domicilio, mira En línea. Para mostrador con caja y cocina, Estándar. Y si los meseros atienden en las mesas, Premium. ¿Cuál de esas formas se parece más a la tuya?'
        : 'Si solo muestras el menú, puedes empezar con Básico. Para llevar, a domicilio o mostrador con caja y cocina, Estándar. Y si los meseros atienden en las mesas, Premium. ¿Cuál de esas formas se parece más a la tuya?',
      frases: ['que plan me conviene', 'cual me conviene', 'recomiendame un plan', 'que recomiendas para mi negocio', 'que necesito para mi negocio', 'sirve para mi negocio', 'me sirve leogin', 'para que negocios sirve'],
      siguientes: ['caso-llevar', 'caso-mesas'], enlace: opciones,
    },
    {
      id: 'flujo-pedido', q: '¿Qué pasa desde que alguien pide?', etiqueta: 'Ver el flujo de un pedido',
      a: 'El cliente abre tu carta, elige platos y confirma si retira o necesita entrega, según lo que hayas activado. En el panel puedes aceptar el pedido, prepararlo y actualizar su estado. El cliente puede usar su enlace de seguimiento. En una demo puedes ver ambos lados del pedido.',
      frases: ['como entra un pedido', 'que pasa cuando piden', 'que ve el cliente al pedir', 'como es el proceso de pedido', 'que pasa despues de pedir', 'muestrame como entra un pedido', 'como le llega el pedido al restaurante'],
      siguientes: ['demo', 'estado-pedido'], enlace: { href: demoUrl, texto: 'Abrir la demo' },
    },
    {
      id: 'empezar-desde-cero', q: '¿Qué necesito para arrancar?', etiqueta: 'Qué necesito para empezar',
      a: 'Para probar, basta un navegador. Para publicar una carta propia necesitas crear tu cuenta y tener a mano el nombre del negocio, tus platos y precios. Si luego quieres recibir pedidos, configura las formas de entrega, el horario y cómo cobrarás.',
      frases: ['que necesito para empezar', 'que necesito para arrancar', 'empezar desde cero', 'como arranco', 'que necesitan de mi negocio', 'como preparo mi negocio', 'por donde empiezo', 'quiero empezar', 'primeros pasos'],
      siguientes: ['registro', 'prueba'], enlace: { href: '/registro', texto: 'Crear mi restaurante' },
    },
    {
      id: 'carta-editar', q: '¿Puedo editar la carta sin volver a imprimir?', etiqueta: 'Editar mi carta',
      a: 'Puedes cambiar precios, fotos y platillos desde el panel. El QR que apunta a la misma carta se sigue usando y los clientes ven el contenido actualizado.',
      frases: ['cambiar menu sin reimprimir', 'editar precios sin cambiar qr', 'si cambio precios cambia el qr', 'toca imprimir qr otra vez', 'actualizar menu sin cambiar codigo', 'cambiar carta despues de publicar'],
      siguientes: ['qr-impreso', 'personalizacion'],
    },
    {
      id: 'qr-impreso', q: '¿Puedo usar el QR que ya imprimí?', etiqueta: 'Usar mi QR actual',
      a: 'Depende de qué dirección contiene. Si apunta a una página que controlas, puedes mantenerlo configurando esa dirección para llevar a la carta nueva. Si apunta directamente al enlace de otro proveedor y no lo puedes cambiar, tendrás que usar el QR nuevo.',
      frases: ['usar mi qr anterior', 'usar qr que ya tengo', 'mi qr viejo', 'tengo el qr impreso', 'reutilizar qr', 'ya tengo menus impresos', 'aprovechar el codigo que ya imprimi'],
      siguientes: ['funcion-catalogue', 'registro'],
    },
    {
      id: 'equipo-local', q: '¿Tengo que comprar equipo o cambiar mi celular?', etiqueta: 'Qué equipo hace falta',
      a: 'La carta abre en el navegador del cliente y puedes entrar al panel desde un navegador. Para imprimir comandas de forma automática se configura la PC del local y una impresora compatible. Para ver pedidos en una pantalla de cocina, puedes usar una tablet o computadora dedicada.',
      frases: ['tengo que comprar equipo', 'que equipo necesito', 'necesito computadora', 'necesito una tablet', 'funciona en mi celular', 'funciona con un telefono', 'sirve con android', 'necesito hardware'],
      siguientes: ['funcion-printing', 'escritorio'],
    },
    {
      id: 'negocio-no-abierto', q: '¿Puedo probar antes de abrir mi negocio?',
      a: 'Puedes explorar la demo o preparar tu carta con Básico antes de abrir el local. Si luego vas a recibir pedidos, configura el horario y las formas de entrega antes de compartir el enlace con tus clientes.',
      frases: ['todavia no he abierto', 'mi negocio aun no abre', 'restaurante por abrir', 'puedo probar sin tener local', 'voy a abrir mi negocio'],
      siguientes: ['demo', 'empezar-desde-cero'], enlace: { href: demoUrl, texto: 'Ver Rincón 502' },
    },
    {
      id: 'confirmacion-externa', q: '¿Puedo conectar otro sistema o plataforma?',
      a: 'Si necesitas una integración con otro sistema, una pasarela o una plataforma de reparto, confirma primero cuál está disponible con el equipo. Puedes compartir el enlace de la carta en tus canales de venta.',
      frases: ['integracion externa', 'conectar otro sistema', 'se conecta con uber eats', 'integrar pedidos ya', 'integracion con pedidosya', 'tienen una api para integrar', 'integracion con mi punto de venta'],
      siguientes: ['redes', 'pago-comensal'],
    },
    {
      id: 'otra-ubicacion', q: '¿Puedo usar Leogin fuera de Guatemala?',
      a: 'Leogin está hecho para restaurantes en Guatemala. Si lo usarás en otro país, confirma con el equipo la disponibilidad y los detalles que dependen de tu ubicación.',
      frases: ['fuera de guatemala', 'sirve en otro pais', 'funciona en mexico', 'funciona en el salvador', 'funciona en honduras', 'sirve en cualquier pais', 'operan en mi pais'],
      siguientes: ['planes', 'demo'],
    },
    {
      id: 'qr-acceso-cliente', q: '¿Puede ver el menú alguien que no se registró?',
      a: 'Sí. Una persona puede abrir la carta pública desde el QR o el enlace sin crear una cuenta en Leogin. Cuando hace un pedido, el formulario le pide los datos que necesita el restaurante para atenderlo según el caso.',
      frases: ['cliente sin cuenta', 'ver carta sin cuenta', 'ver menu sin registrarse', 'tienen que registrarse los clientes', 'piden correo para ver la carta'],
      siguientes: ['descarga', 'flujo-pedido'],
    },
    {
      id: 'leo-datos', q: '¿Leo guarda mis preguntas?',
      a: 'En esta versión, tus preguntas se procesan en el navegador y no se guardan como historial. Si abres el contacto de Leogin, vas a otro canal para redactar tu mensaje. Evita escribir contraseñas, PIN o datos de pago.',
      frases: ['guardas lo que escribo', 'quien lee mis preguntas', 'guardas mis dudas', 'historial de este chat', 'donde quedan mis preguntas', 'registran mi mensaje', 'se guarda este chat'],
      siguientes: ['privacidad'],
    },
    {
      id: 'leo-asistente', q: '¿Cómo funciona este chat?',
      a: 'Soy Leo, un asistente automático de Leogin. Reconozco formas de preguntar y busco respuestas preparadas. Puedo explicar cómo funciona Leogin o ayudarte a decidir qué probar. Si una pregunta depende de tu cuenta, entra al panel o habla con el equipo.',
      frases: ['como funciona este chat', 'que puede hacer el chat', 'este chat tiene ia', 'me responde una persona', 'quien me contesta', 'que puedes consultar de mi cuenta'],
      siguientes: ['producto', 'leo-datos'],
    },
  ];
}
