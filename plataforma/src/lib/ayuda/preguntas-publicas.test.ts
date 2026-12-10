import { describe, expect, it } from 'vitest';
import { defaultPlanPricing, PLAN_EN_LINEA_HABILITADO } from '@/lib/plans';
import { preguntasPublicas } from './preguntas-publicas';
import { responderPreguntaPublica, responderPreguntasPublicas } from './consulta-publica';

const temas = preguntasPublicas(defaultPlanPricing(), 'https://demo.example.test');
const buscar = (texto: string) => responderPreguntaPublica(texto, temas);

describe('preguntas públicas de Leo', () => {
  it.each([
    ['¡Hola! ¿Cuánto cuesta Leogin?', 'planes'],
    ['¿Cuánto cuesta la comisión por cada pedido?', 'comision'],
    ['¿Funciona si se cae el internet?', 'conexion'],
    ['Tengo varios locales', 'sucursales'],
    ['Quisiera ver una DEMOSTRACIÓN', 'demo'],
    ['¿Cuánto cuesta el Estándar?', 'plan-estandar'],
    ['¿Cuánto vale el plan Premiun?', 'plan-premium'],
    ['¿Qué tiene el plan básico?', 'plan-basico'],
    ...(PLAN_EN_LINEA_HABILITADO ? [['¿Si paso de 300 pedidos me bloquean?', 'tope'] as [string, string]] : []),
    ['¿Piden tarjeta para probar?', 'prueba'],
    ['Cómo pago mi plan si no uso tarjeta', 'pago-plan'],
    ['Quiero cancelar y quedarme con mi QR', 'baja-plan'],
    ['¿Cuántos platos puedo subir?', 'limite-catalogo'],
    ['¿Cuántos empleados pueden entrar con su cuenta?', 'limite-usuarios'],
    ['¿Sirve una imprseora térmica?', 'funcion-printing'],
    ['¿Tienen varias impresoras para cocina y barra?', 'funcion-print-stations'],
    ['¿Tienen sistema KDS?', 'funcion-kitchen'],
    ['¿Los clientes pueden reservar una mesa?', 'funcion-reservaciones'],
    ['Me interesa el programa de puntos por compra', 'funcion-loyalty'],
    ['Necesito vender pasteles por encargo', 'encargos'],
    ['¿Ustedes ponen el motorista?', 'reparto'],
    ['¿Me sirve si vendo por wasap?', 'redes'],
    ['¿Leogin recibe pedidos por WhatsApp?', 'whatsapp'],
    ['¿Puedo cobrar tarjeta por internet?', 'pago-comensal'],
    ['¿Cómo descargo Leogin Escritorio?', 'escritorio'],
    ['¿Puedo emitir FEL?', 'facturacion'],
    ['Quiero borrar mis datos personales', 'privacidad'],
  ])('reconoce %s', (texto, id) => {
    expect(buscar(texto)?.id).toBe(id);
  });

  it.each([' ', '¿Cuánto vendí hoy?', 'Compré planesilla', 'Quiero saber sobre planes y sucursales'])(
    'devuelve el control a soporte cuando la pregunta queda fuera de alcance o hay empate: %s',
    (texto) => expect(buscar(texto)).toBeUndefined(),
  );

  it('usa el destino de demo que configura Leogin', () => {
    expect(buscar('demo')?.enlace?.href).toBe('https://demo.example.test');
  });

  it('responde dos preguntas y señala cuando una parte quedó abierta', () => {
    const dos = responderPreguntasPublicas('¿Hay prueba gratis? ¿Tienen pantalla de cocina?', temas);
    expect(dos.temas.map(t => t.id)).toEqual(['prueba', 'funcion-kitchen']);
    expect(dos.incompleta).toBe(false);
    expect(responderPreguntasPublicas('¿Tienen inventario y reservas?', temas).temas.map(t => t.id))
      .toEqual(['funcion-inventory', 'funcion-reservaciones']);
    const parcial = responderPreguntasPublicas('¿Hay prueba gratis? ¿Cuánto vendí hoy?', temas);
    expect(parcial.temas.map(t => t.id)).toEqual(['prueba']);
    expect(parcial.incompleta).toBe(true);
  });

  it('usa la tarifa publicada y las funciones incluidas en vez de memorizar un precio viejo', () => {
    const pricing = defaultPlanPricing();
    pricing.prices.PREMIUM = 399;
    const personalizados = preguntasPublicas(pricing, 'https://demo.example.test');
    expect(responderPreguntaPublica('precio del plan premium', personalizados)?.a).toContain('Q399');
    expect(buscar('impresora térmica')?.a).toContain('Estándar y Premium');
    expect(buscar('¿Es un botón para llamar mesero?')?.a).toContain('Premium');
    expect(new Set(temas.map(t => t.id)).size).toBe(temas.length);
    if (!PLAN_EN_LINEA_HABILITADO) {
      expect(temas.some(t => t.id === 'plan-en_linea' || t.id === 'tope')).toBe(false);
    }
  });
});
