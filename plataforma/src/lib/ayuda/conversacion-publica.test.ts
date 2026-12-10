import { describe, expect, it } from 'vitest';
import { defaultPlanPricing, PLAN_EN_LINEA_HABILITADO } from '@/lib/plans';
import { preguntasPublicas } from './preguntas-publicas';
import { resolverConversacionPublica, type ContextoPublicoLeo } from './conversacion-publica';

const temas = preguntasPublicas(defaultPlanPricing(), 'https://demo.example.test');
const preguntar = (q: string, contexto?: ContextoPublicoLeo) => resolverConversacionPublica(q, temas, contexto);
const ids = (resultado: ReturnType<typeof preguntar>) => resultado.temas.map(t => t.id);

describe('Leo guía a quien llega sin una pregunta específica', () => {
  it.each([
    '¿Cómo funciona Leogin?',
    'quiero mas info?',
    'Hola Leo, ¿cómo funciona?',
    '¿Me puedes dar más información del sistema?',
    'Buenas, quisiera saber más sobre Leogin porfa',
    'Qué hacen ustedes',
    'De qué va',
    'como se usa la app',
    'cuentame como funciona',
    'Quiero saber cómo funciona Leogin',
    'Me llama la atención',
    'Explicámelo sencillo',
    'Me brindas informacion',
    'Info sobre Leogin',
    '¿Tienen más detalles?',
  ])('orienta con un resumen y próximos pasos cuando recibe %s', q => {
    const r = preguntar(q);
    expect(ids(r)).toEqual(['producto']);
    expect(r.temas[0].a).toContain('QR');
    expect(r.temas[0].a).toContain('pedido llega a tu panel');
    expect(r.sugerencias.map(t => t.id)).toEqual(['orientacion-negocio', 'demo']);
  });

  it.each([
    ['¿Me sirve para un comedor?', 'orientacion-negocio'],
    ['Tengo una cafetería', 'orientacion-negocio'],
    ['¿Qué plan me conviene?', 'orientacion-negocio'],
    ['Quiero más info sobre Premium', 'plan-premium'],
    ['Quiero comparar planes', 'comparar'],
    ['Me pueden dar info sobre el cobro de comisión por pedido', 'comision'],
    ['¿Qué pasa cuando piden?', 'flujo-pedido'],
    ['¿Qué necesito para arrancar?', 'empezar-desde-cero'],
    ['Quiero contratarlo', 'registro'],
    ['Quiero reutilizar QR que imprimí', 'qr-impreso'],
    ['¿Cómo funciona este chat?', 'leo-asistente'],
  ])('prioriza el contexto de %s', (q, esperado) => {
    expect(ids(preguntar(q))).toEqual([esperado]);
  });

  it('contesta la introducción y el precio cuando la persona pregunta ambos', () => {
    expect(ids(preguntar('¿Cómo funciona Leogin? ¿Cuánto cuesta?'))).toEqual(['producto', 'planes']);
  });
});

describe('Leo conserva solo el tema y el plan públicos durante la conversación', () => {
  const planLlevar = PLAN_EN_LINEA_HABILITADO ? 'plan-en_linea' : 'plan-estandar';

  it.each([
    ['Solo quiero el QR', 'caso-carta', 'plan-basico'],
    ['Vendo por WhatsApp', 'caso-llevar', planLlevar],
    ['No tengo mesas, solo a domicilio', 'caso-llevar', planLlevar],
    ['Atiendo en mostrador', 'caso-mostrador', 'plan-estandar'],
    ['Tengo un restaurante con mesas y meseros', 'caso-mesas', 'plan-premium'],
    ['Que plan me conviene para llevar', 'caso-llevar', planLlevar],
  ])('recomienda por tipo de atención y responde el precio de %s', (q, tipo, plan) => {
    const primero = preguntar('quiero mas info');
    const segundo = preguntar(q, primero.contexto);
    expect(ids(segundo)).toEqual([tipo]);
    expect(segundo.contexto).toEqual({ tema: tipo, plan });
    expect(ids(preguntar('¿Y cuánto cuesta?', segundo.contexto))).toEqual([plan]);
  });

  it('distingue si la impresión está incluida y vuelve a calcular el contexto si cambia la situación', () => {
    const local = preguntar('Atiendo en mostrador');
    const redes = preguntar('Solo vendo por wasap', local.contexto);
    expect(ids(redes)).toEqual(['caso-llevar']);
    expect(preguntar('¿Y puedo imprimir comandas?', local.contexto).temas[0].a).toContain('Estándar sí incluye');
    expect(preguntar('¿Y puedo imprimir comandas?', redes.contexto).temas[0].a).toContain(
      PLAN_EN_LINEA_HABILITADO ? 'En línea no incluye' : 'Estándar sí incluye',
    );
    expect(ids(preguntar('¿Cuánto cuesta Leogin?', redes.contexto))).toEqual(['planes']);
  });

  it('pide elegir cuando hay más de una forma de atención', () => {
    const r = preguntar('Tenemos mostrador y mesas', { tema: 'caso-llevar', plan: planLlevar });
    expect(ids(r)).toEqual([]);
    expect(r.mensaje).toContain('más de una forma');
    expect(r.sugerencias.map(t => t.id)).toEqual(['caso-mostrador', 'caso-mesas']);
    expect(ids(preguntar('¿Y cuánto cuesta ese plan?', r.contexto))).toEqual(['planes']);
  });

  it('maneja un sí ambiguo y mantiene fuera los datos particulares', () => {
    const inicial = preguntar('info');
    const si = preguntar('Sí', inicial.contexto);
    expect(si.mensaje).toContain('Qué parte');
    expect(ids(preguntar('¿Cuánto vendí hoy?', inicial.contexto))).toEqual([]);
    expect(ids(preguntar('quiero mas info sobre planetas', inicial.contexto))).toEqual([]);
    expect(preguntar('¿Con quién hablo?').mensaje).toContain('Hablar con Leogin');
  });

  it.each([
    ['WhatsApp', 'caso-llevar'],
    ['el de mostrador', 'caso-mostrador'],
    ['el QR', 'caso-carta'],
    ['lo de las mesas', 'caso-mesas'],
  ])('reconoce la respuesta corta %s después de explicar las opciones', (corta, esperado) => {
    const r = preguntar('Quiero saber cómo funciona el sistema');
    expect(ids(preguntar(corta, r.contexto))).toEqual([esperado]);
  });
});
