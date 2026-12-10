import { describe, expect, it } from 'vitest';
import { defaultPlanPricing, PLAN_EN_LINEA_HABILITADO } from '@/lib/plans';
import { preguntasPublicas } from './preguntas-publicas';
import { resolverConversacionPublica } from './conversacion-publica';
import { buscarRespuestaDelPanel } from './respuestas-panel';
import { normalizarConsultaLeo } from './coincidencias-leo';
import type { PreguntaPublica } from './consulta-publica';

const temas = preguntasPublicas(defaultPlanPricing(), 'https://demo.example.test');
const web = (q: string) => resolverConversacionPublica(q, temas);
const panel = (q: string) => buscarRespuestaDelPanel(q, 3, { orders: true, inventario: true, reservaciones: true, finanzas: true });

describe('escritura de usuarios reales en la web', () => {
  it.each([
    ['solo vnedo por whatsap?', 'caso-llevar'],
    ['SOLO VNEDO   x WATS AP', 'caso-llevar'],
    ['vnedo x wsp', 'caso-llevar'],
    ['solo vendo porwhatsap', 'caso-llevar'],
    ['vendo por wasap', 'caso-llevar'],
    ['solo atiendo en mostardaor', 'caso-mostrador'],
    ['tengo mesas con mesreos', 'caso-mesas'],
    ['no vnedo por guasap, atiendo en mostrdor', 'caso-mostrador'],
    ['solo quiero el codgio qr', 'caso-carta'],
    ['kiero mas infromacion', 'producto'],
    ['cm funsiona leogin', 'producto'],
    ['comofuncionaleogin', 'producto'],
    ['cuato bale el plan premiun', 'plan-premium'],
    ['que limite tiene el inventraio', 'funcion-inventory'],
    ['sirve con una imprseora trmica?', 'funcion-printing'],
    ['tienen invetnairo', 'funcion-inventory'],
    ['aceptar trjeta', 'pago-comensal'],
    ['necesito varios usarios', 'limite-usuarios'],
    ['imprmir comandas', 'funcion-printing'],
    ['pantala de cosina', 'funcion-kitchen'],
    ['se puede sin internt?', 'conexion'],
  ])('entiende %s', (q, id) => {
    expect(web(q).temas[0]?.id).toBe(id);
  });

  it('conserva el contexto después de corregir la forma de vender', () => {
    const r = web('solo vnedo por whatsap');
    expect(resolverConversacionPublica('Y cuatno cuetsa?', temas, r.contexto).temas[0]?.id).toBe(
      PLAN_EN_LINEA_HABILITADO ? 'plan-en_linea' : 'plan-estandar',
    );
    expect(resolverConversacionPublica('¿Y puedo imprmir comandas?', temas, r.contexto).temas[0]?.a).toContain(
      PLAN_EN_LINEA_HABILITADO ? 'En línea no incluye' : 'Estándar sí incluye',
    );
  });

  it.each(['planesilla', 'para llegar', 'qwe rty zxv', '¿Cuánto vendí hoy?', 'quiero info sobre astronomía', 'con internet', 'mipuestoenvenus'])(
    'evita cambiar a otro tema cuando recibe %s', q => expect(web(q).temas).toEqual([]),
  );

  it('ofrece opciones si una palabra mal escrita podría ser dos cosas', () => {
    const ficticios: PreguntaPublica[] = [
      { id: 'a', q: 'Solicitud de reserva', a: 'Texto de reserva.', frases: ['reserva'] },
      { id: 'b', q: 'Solicitud de reseña', a: 'Texto de reseña.', frases: ['resena'] },
    ];
    const r = resolverConversacionPublica('resera', ficticios);
    expect(r.temas).toEqual([]);
    expect(r.mensaje).toContain('dos temas parecidos');
    expect(r.sugerencias.map(t => t.id)).toEqual(['a', 'b']);
  });
});

describe('escritura de usuarios reales en el panel', () => {
  it.each([
    ['canbiar preico', 'cambiar-precio'],
    ['cerrarcaja', 'cerrar-caja'],
    ['como cierro la cjaa', 'cerrar-caja'],
    ['no funcona la impersora', 'impresora'],
    ['no entrn los peddos', 'no-entran-pedidos'],
    ['olvide mi contrsaena', 'no-puedo-entrar'],
    ['agregaar platillos', 'agregar-platillos'],
  ])('reconoce %s', (q, id) => {
    expect(panel(q).intenciones[0]?.id).toBe(id);
  });

  it.each([
    ['repoenr stok', 'inventario'],
    ['rejistrar reserba por telofono', 'reservaciones'],
    ['descagrar rpeorte', 'finanzas'],
    ['agrego una msea al plano', 'mesas'],
  ])('encuentra una guía con %s', (q, id) => {
    expect(panel(q).guia?.guia).toBe(id);
  });

  it('respeta permisos y no confunde casa con caja', () => {
    expect(panel('cambiar preico').intenciones[0]?.seccion).toBe('catalogo');
    expect(panel('mi casa').intenciones).toEqual([]);
  });
});

describe('normalización de escritura informal', () => {
  it.each(['Whats App', 'Whatsap', 'wasap', 'wsp', 'guatsap', 'watsappp', 'whatssap'])('normaliza %s a WhatsApp', q => {
    expect(normalizarConsultaLeo(q)).toBe('whatsapp');
  });
  it('tolera errores también en los saludos y agradecimientos', () => {
    expect(web('hloa Leo').mensaje).toContain('¡Hola!');
    expect(web('grasias').mensaje).toContain('Con gusto');
  });
});
