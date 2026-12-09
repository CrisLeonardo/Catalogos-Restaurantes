import {
  PLANS, PUBLIC_PLANS, isModuleIncluded, planComparisonCopy, planPresentation, planPriceLabel,
  reglaDelTopeEnLinea, type PlanCapability, type PlanCode, type PlanPricing, publicPlanCapabilities,
} from '@/lib/plans';
import type { PreguntaPublica } from './consulta-publica';

const PLANES = { href: '/planes#comparativa', texto: 'Comparar planes' };
const VENTAS = { href: '/vende-en-linea', texto: 'Ver cómo vender en línea' };

const formasPlan: Record<Exclude<PlanCode, 'PRO'>, string[]> = {
  BASICO: ['plan gratis', 'plan basico', 'cuenta gratis', 'version gratis', 'solo quiero mi carta'],
  EN_LINEA: ['plan en linea', 'cuanto vale en linea', 'cuanto cuesta en linea', 'plan para delivery', 'plan para vender por redes'],
  ESTANDAR: ['estandar', 'plan estandar', 'plan popular', 'plan para mostrador'],
  PREMIUM: ['premium', 'plan premium', 'cuanto cuesta premium', 'plan para mesas', 'plan para meseros'],
};

export function detallePlanes(pricing: PlanPricing): PreguntaPublica[] {
  const publicos = PUBLIC_PLANS.filter((code): code is Exclude<PlanCode, 'PRO'> => code !== 'PRO');
  return publicos.map(code => {
    const p = planPresentation({ plan: code, pricing });
    const clave = p.points.slice(0, 2).filter(item => item.positive).map(item => item.text).join(' · ');
    const detalle = code === 'EN_LINEA' ? reglaDelTopeEnLinea(planPriceLabel(pricing, 'ESTANDAR')) : p.policy + '.';
    return {
      id: `plan-${code.toLowerCase()}`, q: `¿Qué incluye el plan ${p.name}?`,
      a: `${p.name}: ${planPriceLabel(pricing, code)}. ${clave}. ${detalle} ${p.usersLabel}. ${p.productsLabel}.`,
      frases: [...formasPlan[code], `cuanto cuesta ${p.name}`, `precio del plan ${p.name}`, `cuanto vale el plan ${p.name}`],
      enlace: PLANES,
      etiqueta: `Ver plan ${p.name}`,
      nombrePlan: p.name,
      siguientes: ['prueba', 'pago-plan'],
    };
  });
}

type TemaFuncion = { clave: string; frases: string[]; detalle?: string };
const usoDeFunciones: Record<string, string> = {
  catalogue: 'La persona escanea el código y abre tu carta en el navegador, con los platillos y precios que publicaste.',
  orders: 'Tu cliente arma el pedido desde la carta. En el panel ves qué pidió y, según el modo activo, si retira en el local o espera entrega.',
  'sales-summary': 'El resumen te ayuda a consultar los pedidos y ventas que se registraron en Leogin.',
  realtime: 'El panel puede avisarte al llegar un pedido. Deja abierta la pantalla operativa y comprueba que el navegador permita el sonido.',
  kitchen: 'Cocina ve las comandas en una tablet o computadora y puede actualizar cuáles ya están listas.',
  waiter: 'Un mesero elige una mesa, toma el pedido desde el celular y lo manda a cocina. El salón muestra el estado de cada mesa.',
  'print-stations': 'Puedes enviar cada tipo de comanda a su estación, como cocina o barra. Requiere configurar las impresoras en la PC del local.',
  finance: 'Caja registra los cobros y permite revisar el corte al finalizar el turno. Finanzas permite consultar reportes por período.',
  analytics: 'Ayuda a revisar en qué horas se concentran los pedidos y qué platillos salen más.',
  inventory: 'Puedes llevar existencias por platillo y ajustar la cantidad cuando repones. El panel ayuda a ver qué se está agotando.',
  staff: 'Cada persona puede usar su propio acceso con los permisos que le asignen para su trabajo.',
  cupones: 'El restaurante crea un código de descuento y lo comparte con los clientes según sus condiciones.',
  'advanced-coupons': 'Puedes poner reglas como compra mínima y límite de usos en los cupones que creas.',
  loyalty: 'El restaurante configura cómo se ganan puntos y ofrece recompensas a clientes frecuentes.',
  reservaciones: 'Puedes revisar solicitudes, registrar una reserva hecha por teléfono y actualizarla cuando la confirmas o el grupo llega.',
  lista_espera: 'Apuntas al grupo que está esperando y consultas el orden cuando se libera una mesa.',
  encuestas: 'Reúne las calificaciones y comentarios que dejan tus clientes para que el equipo los revise.',
  recetas: 'Registra ingredientes y cantidades de cada receta para tener una referencia del costo de preparar un platillo.',
  llamada_mesero: 'El cliente puede pedir ayuda desde la carta de su mesa y el equipo recibe el aviso en el panel.',
};

const temasFunciones: TemaFuncion[] = [
  { clave: 'catalogue', frases: ['codigo qr', 'menu con qr', 'carta por qr', 'escanear menu', 'menu sin imprimir'] },
  { clave: 'orders', frases: ['recibir pedidos online', 'toman pedidos', 'pedidos en linea', 'los clientes pueden ordenar', 'carrito de compras'] },
  { clave: 'sales-summary', frases: ['resumen de ventas', 'ver ventas totales', 'cuenta cuanto vendi', 'ver total de ventas', 'reportes de ventas'] },
  { clave: 'realtime', frases: ['avisos de pedidos', 'alertas en tiempo real', 'notificaciones de pedidos', 'avisa al llegar un pedido'] },
  { clave: 'kitchen', frases: ['cocina', 'pantalla de cocina', 'tablet en cocina', 'comandas en una pantalla', 'sistema kds', 'cocina sin papel'] },
  { clave: 'waiter', frases: ['panel de mesero', 'meseros', 'tienen mesas', 'tomar pedidos en mesa', 'plano de mesas', 'repartir mesas', 'comandas desde la mesa'] },
  { clave: 'printing', frases: ['impresora termica', 'impresora', 'imprimir comandas', 'imprime comandas', 'impresion', 'imprimir recibos', 'tickets automaticos', 'impresora compatible'], detalle: 'La impresión automática requiere la PC del local configurada. Si ya tienes impresora, confirma el modelo con soporte antes de comprar equipo.' },
  { clave: 'print-stations', frases: ['varias impresoras', 'una impresora por estacion', 'impresora de barra', 'separar comandas por cocina y barra'] },
  { clave: 'finance', frases: ['corte de caja', 'control de caja', 'cuadrar caja', 'reportes financieros', 'punto de venta', 'controlar gastos'] },
  { clave: 'analytics', frases: ['analitica', 'horas pico', 'productos mas vendidos', 'estadisticas avanzadas', 'analisis de ventas'] },
  { clave: 'inventory', frases: ['inventario', 'control de stock', 'controlar existencias', 'aviso de existencias', 'manejar stock de productos'] },
  { clave: 'staff', frases: ['permisos de empleados', 'acceso para empleados', 'permisos por rol', 'permisos del equipo', 'personal y permisos'] },
  { clave: 'cupones', frases: ['cupones', 'codigo de descuento', 'cupon de descuento', 'hacer promociones', 'cupon promocional'] },
  { clave: 'advanced-coupons', frases: ['compra minima para cupon', 'limite de usos de cupon', 'reglas de cupon', 'limitar cupones'] },
  { clave: 'loyalty', frases: ['lealtad', 'programa de puntos', 'puntos por compra', 'clientes frecuentes', 'premiar clientes'] },
  { clave: 'reservaciones', frases: ['reservaciones', 'reservas', 'pueden reservar una mesa', 'reserva de mesa', 'reservar mesas', 'reservas en linea'] },
  { clave: 'lista_espera', frases: ['lista de espera', 'cola para mesas', 'turnos para mesas', 'fila de espera'] },
  { clave: 'encuestas', frases: ['encuestas', 'reseñas', 'calificar el servicio', 'opiniones de clientes', 'resenas de clientes', 'calificaciones de pedidos'] },
  { clave: 'recetas', frases: ['recetas', 'costo de ingredientes', 'costear platillos', 'calcular costo de receta', 'escandallo'] },
  { clave: 'llamada_mesero', frases: ['llamar al mesero', 'aviso de mesa', 'pedir la cuenta', 'boton para llamar mesero'] },
];

function planesConFuncion(item: PlanCapability): PlanCode[] {
  return PUBLIC_PLANS.filter(code => item.module
    ? isModuleIncluded(code, item.module) : item.always || (!!item.feature && PLANS[code][item.feature]));
}

function preguntasDeFunciones(): PreguntaPublica[] {
  return publicPlanCapabilities().flatMap(item => {
    const tema = temasFunciones.find(t => t.clave === item.key);
    if (!tema) return [];
    const planes = planesConFuncion(item);
    const lista = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' }).format(planes.map(code => PLANS[code].name));
    const uso = tema.detalle ?? usoDeFunciones[item.key];
    return [{
      id: `funcion-${item.key}`, q: `¿Qué planes incluyen ${item.label.toLowerCase()}?`,
      a: `${item.label}. Disponible en los planes ${lista}.${uso ? ' ' + uso : ''}`,
      frases: tema.frases, enlace: PLANES,
      funcion: { nombre: item.label, planes: planes.map(code => `plan-${code.toLowerCase()}`) },
    }];
  });
}

export function temasComercialesAdicionales(pricing: PlanPricing, demoUrl: string): PreguntaPublica[] {
  const tema = (id: string, q: string, a: string, frases: string[], enlace = PLANES): PreguntaPublica =>
    ({ id, q, a, frases, enlace });

  return [
    ...detallePlanes(pricing),
    tema('comparar', '¿En qué se diferencian los planes?', planComparisonCopy(pricing),
      ['comparar planes', 'comparacion de planes', 'diferencia de planes', 'diferencia entre planes', 'que cambia de un plan a otro']),
    tema('prueba', '¿Hay prueba gratis?', pricing.trialDays > 0
      ? `Si tu restaurante reúne las condiciones, los planes con pedidos ofrecen ${pricing.trialDays} días de prueba sin tarjeta. Si no confirmas la mensualidad, al vencer regresas a Básico y tu carta sigue disponible.`
      : 'Puedes conocer Leogin con el plan Básico gratuito. Consulta en Planes el precio de los planes con pedidos.',
    ['prueba gratis', 'dias de prueba', 'periodo de prueba', 'mes gratis', 'piden tarjeta para probar', 'pagar para probar', 'probar gratis', 'se acaba la prueba', 'gratis antes de pagar']),
    tema('pago-plan', '¿Cómo pago la mensualidad?', 'Se paga por transferencia o depósito bancario. En Mi suscripción ves los datos de pago y subes el comprobante para revisión.',
      ['pagar mi plan', 'pagar la mensualidad', 'como pago mi plan', 'como pago el plan', 'pagar leogin', 'deposito bancario', 'comprobante de pago', 'pago de suscripcion']),
    tema('baja-plan', '¿Cómo cancelo un plan?', 'Cambia a Básico desde Mi suscripción para detener los cobros futuros. La carta y el QR siguen gratis. Lo ya facturado queda pendiente.',
      ['cancelar suscripcion', 'cancelar mi suscripcion', 'cancelar el plan', 'dar de baja', 'dejar de pagar', 'quiero cancelar', 'anular suscripcion'],
      { href: '/terminos', texto: 'Consultar términos del servicio' }),
    tema('mora', '¿Qué pasa si se vence una mensualidad?', 'Si pasa el período de gracia, los pedidos en línea pueden suspenderse hasta regularizar el pago. La carta y el QR siguen visibles.',
      ['me atrase con el pago', 'pago atrasado', 'se vence mensualidad', 'vencio el plan', 'no pago a tiempo', 'plazo de gracia', 'no pago el mes'],
      { href: '/terminos', texto: 'Consultar términos del servicio' }),
    tema('tope', '¿Cuántos pedidos permite En línea?', reglaDelTopeEnLinea(planPriceLabel(pricing, 'ESTANDAR')),
      ['limite de pedidos', 'tope de pedidos', 'pedidos ilimitados', 'cuantos pedidos', 'paso de 300 pedidos', 'mas de 300 pedidos', '300 pedidos']),
    tema('limite-usuarios', '¿Cuántas personas pueden entrar al panel?', PUBLIC_PLANS.map(code => {
      const p = planPresentation({ plan: code, pricing });
      return `${p.name}: ${p.usersLabel.toLowerCase()}`;
    }).join('. ') + '.',
    ['cuantos usuarios', 'varios usuarios', 'cuantos empleados pueden', 'cuantas cuentas', 'limite de usuarios', 'crear mas usuarios', 'varias personas pueden entrar']),
    tema('limite-catalogo', '¿Cuántos platillos puedo agregar?', PUBLIC_PLANS.map(code => {
      const p = planPresentation({ plan: code, pricing });
      return `${p.name}: ${p.productsLabel.toLowerCase()}`;
    }).join('. ') + '.',
    ['cuantos productos', 'cuantos platillos', 'limite de productos', 'limite de platillos', 'catalogo de 150', 'cuantos platos puedo subir']),
    tema('grupo-precio', '¿Cuánto cuesta un grupo de sucursales?', `Cada sucursal paga su plan. El panel consolidado del grupo cuesta Q${pricing.groupPanelFee} al mes.`,
      ['precio de multisucursal', 'cuanto cuesta multisucursal', 'pago por sucursal', 'mensualidad por sucursal', 'panel consolidado cuesta', 'precio de franquicias']),
    tema('entregas', '¿Puedo gestionar entregas y pedidos para llevar?', 'Desde En línea puedes recibir pedidos para llevar o a domicilio. Tú defines cómo entregas, a qué zonas llegas y cómo cobras. Leogin organiza el pedido.',
      ['pedidos para llevar', 'pedidos a domicilio', 'zonas de entrega', 'control de envios', 'configurar delivery', 'cobrar envio', 'organizar domicilios', 'vender desde mi casa'], VENTAS),
    tema('reparto', '¿Leogin pone los repartidores?', 'La entrega la coordina tu restaurante. Leogin transmite la información del pedido y te ayuda a organizar el reparto.',
      ['leogin hace entregas', 'leogin reparte', 'ustedes entregan', 'incluye repartidores', 'incluye el motorista', 'ponen el motorista', 'ponen motorizado'], VENTAS),
    tema('redes', '¿Me sirve si hoy vendo por redes?', 'Puedes compartir el enlace de tu menú en WhatsApp, Instagram y Facebook. El cliente arma el pedido desde el menú y tu local recibe la información organizada.',
      ['instagram', 'vender por redes', 'vendo por redes', 'facebook', 'vendo por wasap', 'vendo por whatsapp', 'cocina en casa', 'usar enlace en redes'], VENTAS),
    tema('whatsapp', '¿Leogin recibe pedidos o manda avisos por WhatsApp?', 'Leogin no toma pedidos dentro del chat de WhatsApp ni contesta mensajes con un bot. Compartes el enlace de tu menú en WhatsApp o Instagram, el cliente arma su pedido en la web y te llega ordenado al panel. Si activas el botón opcional, al confirmar el cliente también puede enviarte el resumen por WhatsApp desde su celular.',
      ['pedidos por whatsapp', 'recibir pedidos por whatsapp', 'avisos por whatsapp', 'notificaciones de whatsapp', 'pedido escrito por whatsapp', 'pedido por wasap', 'dejo de usar whatsapp', 'bot de whatsapp'], VENTAS),
    tema('estado-pedido', '¿El cliente puede seguir su pedido?', 'Abre el enlace de seguimiento de tu pedido para ver su estado, por ejemplo recibido, preparando o en camino. El asistente público no puede consultar un pedido particular.',
      ['seguir mi pedido', 'seguimiento de pedido', 'rastrear pedido', 'estado de mi pedido', 'donde va mi pedido', 'ver si salio mi pedido'], VENTAS),
    tema('pago-comensal', '¿Leogin cobra con tarjeta en la web?', 'Leogin transmite el pedido. El restaurante y su cliente acuerdan el pago, por ejemplo en efectivo o con tarjeta al recibir.',
      ['pasarela de pago', 'pago en linea', 'pago online', 'cobrar tarjeta por internet', 'aceptar tarjeta', 'pagar con tarjeta', 'cobrar con tarjeta', 'tarjeta en la web', 'aceptar transferencias del cliente'],
      { href: '/terminos', texto: 'Consultar pagos de los pedidos' }),
    tema('escritorio', '¿Hay una versión para la computadora?', 'Leogin tiene panel en el navegador y una aplicación de escritorio para Windows. La PC del local permite configurar la impresión y, cuando se configura el modo local, seguir operando en la red del restaurante.',
      ['descargar leogin', 'leogin escritorio', 'programa de windows', 'tienen version para pc', 'instalar en mi pc', 'sistema para computadora'],
      { href: '/descargas', texto: 'Ver descargas' }),
    tema('encargos', '¿Puedo vender pasteles o trabajos por encargo?', 'Puedes mostrar una galería de trabajos. En los planes con pedidos también puedes recibir solicitudes, cotizar, controlar el cupo y dar seguimiento a cada encargo.',
      ['pasteles por encargo', 'tortas por encargo', 'pedidos personalizados', 'pedido con anticipacion', 'cotizar un pastel', 'galeria de trabajos', 'encargos']),
    tema('anticipo', '¿Cómo funciona el anticipo de un encargo?', 'El negocio indica el precio y las condiciones del anticipo desde su panel. El cliente puede confirmar el acuerdo en su enlace. El pago se coordina con el negocio.',
      ['anticipo de encargo', 'adelanto para un pastel', 'pagar anticipo', 'confirmar una cotizacion', 'apartado de pastel']),
    tema('facturacion', '¿Hay facturación electrónica FEL?', 'FEL forma parte de Pro. Si necesitas facturación electrónica, consulta con Leogin para revisar la disponibilidad y la configuración para tu caso.',
      ['factura electronica', 'fel', 'facturar a la sat', 'facturacion electronica', 'emitir fel', 'factura con nit']),
    tema('privacidad', '¿Qué hacen con mis datos?', 'La política de privacidad explica qué datos usamos para prestar el servicio, con quién se comparten y cómo puedes pedir acceso, corrección o eliminación.',
      ['privacidad', 'proteccion de datos', 'borrar mis datos', 'eliminar mis datos', 'comparten mi informacion', 'politica de privacidad', 'recopilan datos'],
      { href: '/privacidad', texto: 'Leer la política de privacidad' }),
    tema('registro', '¿Cómo abro mi cuenta?', 'Crea una cuenta, elige un plan y registra tu restaurante. Puedes empezar con Básico para publicar el menú y el QR gratis.',
      ['crear cuenta', 'registrarme', 'abrir cuenta', 'contratar leogin', 'dar de alta mi restaurante', 'empezar mi menu', 'inscribir mi negocio'],
      { href: '/registro', texto: 'Crear mi restaurante' }),
    tema('acceso-web', '¿Dónde entro a mi cuenta?', 'Usa Acceder para entrar con tu cuenta de Leogin. Si olvidaste la contraseña, puedes recuperarla desde la pantalla de entrada.',
      ['iniciar sesion', 'entrar a mi cuenta', 'acceder al panel', 'recuperar contrasena', 'olvide mi contrasena', 'link de login'],
      { href: '/login', texto: 'Acceder a Leogin' }),
    tema('un-sistema', '¿Leogin reemplaza mi sistema de pedidos?', 'Puedes empezar con carta y QR, y añadir pedidos, mostrador o servicio en mesas según tu operación. Si dependes de un equipo o integración concreta, vale la pena confirmarlo antes de cambiar.',
      ['sirve para mi restaurante', 'sirve para mi cafeteria', 'tengo una cafeteria', 'uso otro sistema', 'migrar de otro sistema', 'software para comedor'],
      { href: demoUrl, texto: 'Conocer la demo' }),
    ...preguntasDeFunciones(),
  ];
}
