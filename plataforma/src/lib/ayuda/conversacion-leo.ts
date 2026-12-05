import { corregirVocabularioLeo, normalizarConsultaLeo } from './coincidencias-leo';

type CanalLeo = 'panel' | 'web';

const temas = {
  panel: 'pregúntame cómo hacer algo en el panel, como editar un platillo, cerrar caja o revisar pedidos',
  web: 'pregúntame por planes, pedidos, menús con QR o cómo probar la demo',
};

const PALABRAS_DE_CONVERSACION = new Set([
  'hola', 'buenas', 'buenos', 'gracias', 'adios', 'chiste', 'persona', 'soporte', 'hablar', 'asesor',
  'funciona', 'ayudame', 'pregunta', 'puedo', 'entiendo', 'entendi', 'error',
]);

function calcular(texto: string): string | undefined {
  const q = texto.trim().toLowerCase().replace(/[¿?]/g, '').replace(/\bcu[aá]nto es\s+/, '');
  const operacion = q.match(/^(\d{1,9}(?:[.,]\d{1,4})?)\s*([+\-×*/÷]|%\s+de)\s*(\d{1,9}(?:[.,]\d{1,4})?)$/);
  if (!operacion) return;
  const a = Number(operacion[1].replace(',', '.'));
  const b = Number(operacion[3].replace(',', '.'));
  const signo = operacion[2][0];
  if ((signo === '/' || signo === '÷') && b === 0) return 'No se puede dividir entre cero.';
  const r = signo === '+' ? a + b : signo === '-' ? a - b : signo === '*' || signo === '×'
    ? a * b : signo === '%' ? a * b / 100 : a / b;
  const formato = new Intl.NumberFormat('es-GT', { maximumFractionDigits: 6 });
  return `El resultado es ${formato.format(r)}.`;
}

export function conversarConLeo(texto: string, canal: CanalLeo): string | undefined {
  const original = normalizarConsultaLeo(texto);
  const directa = responderConversacion(original, canal);
  if (directa) return directa;
  const corregida = corregirVocabularioLeo(original, PALABRAS_DE_CONVERSACION);
  return (corregida === original ? undefined : responderConversacion(corregida, canal)) ?? calcular(texto);
}

function responderConversacion(q: string, canal: CanalLeo): string | undefined {
  const opciones = temas[canal];
  if (/^(hola+|holi+|buenas(?: tardes| noches)?|buenos dias|que tal|que onda|quiubo|que hubo|hey|alo)(?: leo)?$/.test(q)) {
    return `¡Hola! Soy Leo. Si tienes una duda, ${opciones}.`;
  }
  if (/^(?:muchas |mil )?gracias(?: leo| por (?:todo|la ayuda))?$|^(?:buena onda|te agradezco|genial|excelente|perfecto)$/.test(q)) {
    return '¡Con gusto! Aquí estoy si te surge otra pregunta.';
  }
  if (/^(?:adios|chao|chau|bye|hasta luego|nos vemos)(?: leo)?$/.test(q)) return '¡Hasta luego!';
  if (/^(?:(?:hola|buenas) )?(?:como estas|como andas|como vas|todo bien)(?: leo)?$/.test(q)) {
    return '¡Aquí estoy! Puedo ayudarte a encontrar respuestas sobre Leogin.';
  }
  if (/^(?:quien te (?:hizo|creo)|eres (?:humano|una persona|de verdad)|como funcionas)(?: leo)?$/.test(q)) {
    return 'Soy la mascota de Leogin y también su asistente automático. Busco respuestas en una base preparada para este chat.';
  }
  if (/^(?:no me (?:ayudaste|sirvio)|no es lo que (?:pregunte|busco)|esa no era mi pregunta|te equivocaste)$/.test(q)) {
    return `Probemos de nuevo. Si puedes, ${opciones} y dime en qué parte te trabaste.`;
  }

  if (/\b(?:hablar con (?:una persona|alguien|un humano|soporte|un asesor)|atencion humana|pasame con (?:alguien|soporte)|quiero (?:un asesor|soporte)|asesor humano)\b/.test(q)) {
    return canal === 'panel'
      ? 'Claro. Toca «Contactar a soporte» para preparar un mensaje que puedes revisar antes de enviarlo.'
      : 'Claro. Toca «Hablar con Leogin» para contactar al equipo.';
  }
  if (/^(?:(?:hola(?: leo)? )?(?:ayuda|ayudame|tengo una duda|tengo una pregunta|puedo preguntar(?:te)?|prueba|probando|funcionas|estas ahi)|(?:hola )?(?:quien (?:eres|sos)|que (?:eres|sos)|como te llamas|cual es tu nombre|eres (?:un robot|una ia)|que puedes hacer|en que me ayudas)(?: leo)?)$/.test(q)) {
    return `Soy Leo, el asistente automático de Leogin. Para empezar, ${opciones}.`;
  }
  if (/\b(?:cuentame|contame|dime|decime|sabes) (?:un )?chiste\b|^(?:chiste|un chiste)$/.test(q)) {
    return '¿Qué le dijo un plato a otro? La comida corre por mi cuenta. 😄';
  }
  if (/^(?:j[aeiou]){2,}j?$|^(?:lol|xd|jaja+)$/.test(q)) return '😄 ¿Qué más quieres preguntarme?';
  if (/\b(?:dia|temperatura|pronostico|clima)\b/.test(q) && /\b(?:clima|temperatura|lluvia|llueve|llover|grados|pronostico)\b/.test(q)) {
    return 'No tengo el clima en vivo. Si la lluvia afecta tus entregas, puedo ayudarte con zonas de reparto o pausa de pedidos.';
  }
  if (/^(?:no (?:entiendo|funciona|sirve|me deja)|que hago|como funciona|cuanto(?: cuesta)?|tengo (?:un problema|un error)|no me sale|me da error|y eso)$/.test(q)) {
    return canal === 'panel'
      ? 'Cuéntame qué intentabas hacer y en qué pantalla. Por ejemplo: «no imprime la comanda» o «no puedo entrar».'
      : '¿Qué quieres averiguar? Por ejemplo, el precio de un plan, qué incluye o cómo probar el sistema.';
  }
  return undefined;
}

export function pedirOtraPregunta(texto: string, canal: CanalLeo): string {
  const q = normalizarConsultaLeo(texto);
  if (q.length < 3 || !/[a-z]/.test(q) || /^(?:[a-z]{1,2} ){2,}[a-z]{1,2}$|^[bcdfghjklmnpqrstvwxyz0-9 ]+$/.test(q)) {
    return `No entendí ese mensaje. Si quieres, ${temas[canal]}.`;
  }
  return canal === 'panel'
    ? 'No encontré una respuesta para eso. Dime qué estabas intentando hacer en Leogin o contacta con soporte.'
    : 'No encontré una respuesta para eso. Si tu duda es sobre Leogin, cuéntame qué quieres resolver o habla con el equipo.';
}
