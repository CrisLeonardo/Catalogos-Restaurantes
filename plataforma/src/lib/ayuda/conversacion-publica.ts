import { corregirVocabularioLeo, normalizarConsultaLeo } from './coincidencias-leo';
import { opcionesParaAclarar, responderPreguntasPublicas, type PreguntaPublica } from './consulta-publica';
import { conversarConLeo, pedirOtraPregunta } from './conversacion-leo';

/** Identificadores de temas, mantenidos en memoria mientras se usa el asistente. */
export interface ContextoPublicoLeo {
  tema?: string;
  plan?: string;
}

const MODOS = [
  ['carta', /\b(?:solo (?:quiero |necesito )?(?:el |un |mi )?(?:qr|codigo qr|menu|catalogo)|solo (?:quiero |necesito )?(?:la |una |mi )?carta|sin (?:recibir )?pedidos|qr sin pedidos|mostrar (?:mi |el )?menu)\b/],
  ['llevar', /\b(?:a domicilio|delivery|para llevar|por (?:redes|instagram|facebook|whatsapp|wasap)|desde (?:mi )?casa|vender en linea|solo entregas|solo reparto)\b/],
  ['mostrador', /\b(?:mostrador|en ventanilla|autoservicio en mostrador)\b/],
  ['mesas', /\b(?:mesas|meseros|servicio a la mesa|atencion en mesa)\b/],
] as const;

const MAS_INFO = /^(?:(?:yo )?(?:quiero(?: saber)?|quisiera(?: saber)?|busco|necesito|me interesa|me gustaria(?: recibir| saber)?|dame|deme|tienen|me das|me puedes dar|me podrias dar|me brindas|me das un poco de|contame|cuentame) )?(?:(?:un poco )?mas(?: (?:de )?(?:info(?:rmacion)?|detalles))?|info(?:rmacion)?|detalles)(?: (?:sobre |de |acerca de |del )(?:leogin|(?:el )?sistema|la plataforma|(?:el )?servicio|la app))?$/;
const OVERVIEW = /^(?:como (?:funciona|funcionan|se usa|sirve|trabaja|trabajan)|que (?:es|es eso|hace|hacen|ofrecen|incluye el sistema)|que ondas con leogin|de que (?:se trata|va)|como es el asunto|ensename como funciona|explicame(?:lo)?|explicamelo sencillo|contame como funciona|cuentame como funciona|quiero (?:saber|entender|ver) como funciona|me interesa|estoy interesado|estoy interesada|me llama la atencion)(?: (?:leogin|el sistema|la plataforma|su sistema|esto|la app|el programa|ustedes))?$/;
const PRECIO = /^(?:y )?(?:(?:cuanto (?:cuesta|vale|sale|cobran|es|pago|me sale|se paga|seria)|que precio tiene)(?: (?:ese(?: plan)?|eso|uno|el plan|al mes|esa opcion|entonces|mensual))?|el precio|precio|la mensualidad|mensualidad|ese plan cuanto cuesta)$/;
const CONTACTO = /^(?:con quien hablo|como los contacto|como les escribo|a donde escribo|tienen whatsapp|algun numero de contacto|quiero platicar con alguien|quiero hablar con una persona)$/;
const FORMAS_ABREVIADAS = [
  ['carta', /^(?:carta|menu digital|qr|solo qr|codigo qr|ver el menu)$/],
  ['llevar', /^(?:redes|whatsapp|wasap|instagram|delivery|domicilio|llevar|pedidos a domicilio)$/],
  ['mostrador', /^(?:mostrador|ventanilla)$/],
  ['mesas', /^(?:mesa|mesas|salon|meseros|las mesas)$/],
] as const;

// Palabras que cambian la intención o el paso siguiente; las consultas de contenido usan su propio catálogo.
const VOCABULARIO_CONVERSACION = new Set([
  'quiero', 'quisiera', 'gustaria', 'necesito', 'informacion', 'sobre', 'detalles', 'dame',
  'como', 'funciona', 'funcionan', 'explicame', 'explicamelo', 'sencillo', 'leogin', 'plataforma', 'sistema', 'programa', 'gracias',
  'vender', 'vendo', 'vende', 'vendes', 'vendemos', 'atiendo', 'atendemos', 'tengo', 'tenemos', 'negocio',
  'whatsapp', 'instagram', 'facebook', 'delivery', 'domicilio', 'reparto', 'entregas', 'llevar',
  'mostrador', 'ventanilla', 'mesa', 'mesas', 'mesero', 'meseros', 'restaurante', 'cafeteria', 'comedor',
  'carta', 'catalogo', 'codigo', 'menu', 'pedido', 'pedidos', 'casa', 'caja', 'plato', 'plano',
  'precio', 'precios', 'cuanto', 'cuesta', 'costo', 'cobra', 'mensualidad', 'contacto', 'cobro', 'pagar',
  'comision', 'pago', 'aceptan', 'registra', 'notifica', 'imprime', 'inventario', 'reserva', 'reservas', 'reservar',
  'anticipo', 'transferencia', 'conecta', 'integracion', 'gratis', 'prueba', 'consulta',
  'plan', 'planes', 'linea', 'premium', 'estandar', 'puedo', 'vale', 'sale', 'llegar', 'llego', 'jugar', 'salon',
]);

function sinCortesia(texto: string): string {
  return corregirVocabularioLeo(normalizarConsultaLeo(texto), VOCABULARIO_CONVERSACION)
    .replace(/^(?:(?:hola+|buenos dias|buenas(?: tardes| noches)?|que onda|disculpa)(?: leo)? )+/, '')
    .replace(/ (?:por favor|porfa|porfis|gracias|leo)$/, '');
}

function escenariosEn(texto: string) {
  // «No tengo mesas, solo a domicilio» describe entregas y no servicio de salón.
  const positivo = texto
    .replace(/\b(?:no (?:tengo|tenemos|hay|uso)|sin) (?:el |las |los )?(?:mesas|meseros|mostrador|delivery|entregas)\b/g, '')
    .replace(/\bno (?:vendo|vendemos|atiendo|atendemos) (?:por (?:whatsapp|redes|instagram|facebook)|a domicilio|para llevar|en mostrador|en (?:las )?mesas)\b/g, '');
  const parte = positivo.match(/\b(?:solo|unicamente) (.+)$/)?.[1];
  const preferidos = parte ? MODOS.filter(([, regex]) => regex.test(`solo ${parte}`)) : [];
  return (preferidos.length ? preferidos : MODOS.filter(([, regex]) => regex.test(positivo))).map(([modo]) => modo);
}

export function resolverConversacionPublica(
  texto: string,
  catalogo: readonly PreguntaPublica[],
  anterior: ContextoPublicoLeo = {},
) {
  const porId = (id: string | undefined) => catalogo.find(tema => tema.id === id);
  const q = sinCortesia(texto);
  const previo = porId(anterior.tema);
  const plan = porId(anterior.plan);
  const siguiente = /^y\s/.test(q);
  const generales = OVERVIEW.test(q.replace(/^y /, '')) || MAS_INFO.test(q);

  function responder(temas: PreguntaPublica[], mensaje?: string, sugeridas?: readonly string[]) {
    const elegido = temas.length === 1 ? temas[0] : undefined;
    const reiniciaPlan = elegido?.id === 'producto' || elegido?.id === 'orientacion-negocio' || elegido?.id === 'comparar' || elegido?.id === 'planes';
    const contexto: ContextoPublicoLeo = elegido ? {
      tema: elegido.id,
      plan: elegido.planRelacionado ?? (elegido.nombrePlan ? elegido.id : reiniciaPlan ? undefined : anterior.plan),
    } : temas.length > 1 ? {} : anterior;
    const ids = sugeridas ?? elegido?.siguientes ?? (elegido?.funcion ? ['orientacion-negocio', 'demo'] : undefined);
    const sugerencias = ids
      ? ids.map(porId).filter(tema => tema !== undefined).slice(0, 2)
      : catalogo.filter(tema => tema.sugerencia);
    return { temas, mensaje, contexto, sugerencias };
  }

  function tema(id: string, mensaje?: string, sugeridas?: readonly string[]) {
    const encontrado = porId(id);
    return responder(encontrado ? [encontrado] : [], mensaje, sugeridas);
  }

  if (CONTACTO.test(q)) {
    return responder([], 'Usa «Hablar con Leogin» para escribirle al equipo. Si prefieres seguir por aquí, puedo mostrarte la demo o ayudarte a elegir un plan.', ['demo', 'orientacion-negocio']);
  }

  if (/^(?:quiero )?(?:contratar(?:lo)?|suscribirme|abrir mi cuenta|darme de alta)(?: leogin)?$/.test(q)) return tema('registro');
  if (PRECIO.test(q)) return tema(plan?.id ?? 'planes');
  if (plan?.nombrePlan && /^(?:y )?(?:puedo )?pagar (?:ese plan )?con tarjeta$|^(?:y )?con tarjeta$/.test(q)) return tema('pago-plan');

  if (generales) {
    const nombraLeogin = /\b(?:leogin|la plataforma|el sistema|la app|el programa)\b/.test(q);
    if (previo && !nombraLeogin && (siguiente || MAS_INFO.test(q)) && previo.id !== 'producto' && previo.id !== 'orientacion-negocio') {
      return responder([], 'Puedo ampliar lo que vimos. Elige un tema o dime qué parte quieres entender mejor.', previo.siguientes ?? ['orientacion-negocio', 'demo']);
    }
    return tema('producto');
  }

  if (previo?.id === 'producto' || previo?.id === 'orientacion-negocio') {
    const corta = q.replace(/^(?:y )?(?:(?:el|la|lo) (?:de |del )?|en |por )/, '');
    const eleccion = FORMAS_ABREVIADAS.find(([, regex]) => regex.test(corta));
    if (eleccion) return tema(`caso-${eleccion[0]}`);
  }

  const describeNegocio = /^(?:y )?(?:en mi negocio|mi (?:negocio|restaurante)|(?:no )?(?:tengo|tenemos|vendo|vendemos|atiendo|atendemos)|somos|es para|lo quiero para|yo (?:atiendo|vendo)|trabajo|trabajamos|solo|quiero solo|me interesa|para llevar(?: y a domicilio)?$|a domicilio$|mostrador$|mesas(?: con meseros)?$)\b/.test(q);
  const pideOrientacion = /\b(?:que plan|me conviene|me sirve|sirve para|funciona(?: leogin)? (?:para|si))\b/.test(q);
  const pideFuncionConcreta = /\b(?:comision|costo|precios?|pago|cuanto|aceptan|registra|entiende|suena|notifica|imprime|inventario|reservas?|anticipo|transferencia|integra|conecta)\b/.test(q);
  const modos = escenariosEn(q);
  if ((describeNegocio || pideOrientacion) && !pideFuncionConcreta && modos.length) {
    if (modos.length === 1) return tema(`caso-${modos[0]}`);
    if (modos.includes('mesas') && /\bcon (?:mis )?meseros\b/.test(q)) return tema('caso-mesas');
    return {
      ...responder([], 'Veo más de una forma de atender. ¿Tu prioridad es organizar los pedidos que llegan o atender y cobrar dentro del local?',
        modos.filter(modo => modo !== 'carta').slice(0, 2).map(modo => `caso-${modo}`)),
      contexto: { tema: 'orientacion-negocio' },
    };
  }

  if (describeNegocio && !modos.length && /^no (?:vendo|vendemos|atiendo|atendemos)\b/.test(q)) {
    return tema('orientacion-negocio');
  }

  const negocioSinModo = /\b(?:cafeteria|panaderia|heladeria|pizzeria|taqueria|restaurante|comedor|puesto de comida|food truck|reposteria)\b/.test(q);
  if ((describeNegocio || pideOrientacion) && negocioSinModo && !pideFuncionConcreta && !/\b(?:por encargo|cotizar|galeria)\b/.test(q)) {
    return tema('orientacion-negocio');
  }

  if (previo && /^(?:si|aja|y eso|ok|dale|va|sigue|sigamos|que mas|cuentame mas|contame mas)$/.test(q)) {
    return responder([], '¿Qué parte quieres ver ahora? Puedes elegir una opción o escribir lo que te interesa.', previo.siguientes ?? ['orientacion-negocio', 'demo']);
  }

  const conversacion = conversarConLeo(texto, 'web');
  if (conversacion) return responder([], conversacion, /^(?:hola|buenas|buenos|que onda|ayuda|tengo una duda)\b/.test(q) ? ['producto', 'orientacion-negocio'] : undefined);

  const consulta = responderPreguntasPublicas(texto, catalogo);
  if (plan?.nombrePlan && consulta.temas.length === 1 && (siguiente || /\b(?:ese plan|ese mismo plan|esa opcion)\b/.test(q))) {
    const funcion = consulta.temas[0].funcion;
    if (funcion) {
      const incluida = funcion.planes.includes(plan.id);
      const nombre = funcion.nombre.toLowerCase();
      const [original] = consulta.temas;
      const alcance = incluida ? `${plan.nombrePlan} sí incluye ${nombre}.` : `${plan.nombrePlan} no incluye ${nombre}.`;
      return responder([{ ...original, a: `${alcance} ${original.a}` }], undefined, ['comparar', 'orientacion-negocio']);
    }
  }

  if (consulta.temas.length > 0) {
    return responder(consulta.temas, consulta.incompleta ? 'Hay una parte que no pude identificar. Prueba escribirla por separado.' : undefined);
  }
  const opciones = opcionesParaAclarar(texto, catalogo);
  if (opciones.length) return responder([], 'Encontré dos temas parecidos. ¿Cuál se acerca más a tu pregunta?', opciones.map(opcion => opcion.id));
  return responder([], pedirOtraPregunta(texto, 'web'), ['producto', 'orientacion-negocio']);
}
