import { describe, expect, it } from 'vitest';
import { buscarRespuestaDelPanel } from './respuestas-panel';
import { conversarConLeo, pedirOtraPregunta } from './conversacion-leo';

const modulos: Record<string, boolean> = {
  inventario: true, finanzas: true, reservaciones: true, cupones: true, orders: true, recetas: true,
  lista_espera: true, encuestas: true,
};
const panel = (q: string, plan = 3, modules = modulos) => buscarRespuestaDelPanel(q, plan, modules);

describe('Leo utiliza las guías del panel', () => {
  it.each([
    ['Ey, ¿puedo poner extras a una hamburguesa?', 'catalogo'],
    ['¿Cómo agrego otra mesa y armo el plano?', 'mesas'],
    ['Me equivoqué, ¿cómo puedo anular pedido?', 'panel-pedidos'],
    ['¿dónde puedo reponer stok?', 'inventario'],
    ['¿Cómo salgo del kiosco?', 'kiosko'],
    ['¿Dónde registro una reserva por teléfono?', 'reservaciones'],
    ['¿Cómo puedo anotar un grupo en espera?', 'lista-espera'],
    ['Quiero ver ventas a Excel', 'finanzas'],
    ['¿Cómo creo la receta para un plato nuevo?', 'recetas'],
    ['¿dónde saco el reporte para ver cuánto vendí hoy?', 'metricas'],
    ['¿Dónde puedo leer los comentarios de clientes?', 'encuestas'],
    ['Tenemos otro local, ¿cómo agrego otra sucursal?', 'grupo'],
  ])('encuentra una guía para %s', (q, id) => {
    expect(panel(q).guia?.guia).toBe(id);
  });

  it('respeta el estado de una función y la autorización sigue a cargo del panel', () => {
    const reserva = panel('registrar reserva por telefono', 3, { ...modulos, reservaciones: false });
    expect(reserva.guia).toMatchObject({ texto: expect.stringContaining('no está activa') });
    expect(reserva.guia?.guia).toBeUndefined();
    expect(panel('encargos').intenciones[0]).toMatchObject({ id: 'encargos', seccion: 'catalogo' });
    expect(panel('¿Cómo cambio un precio?').intenciones[0]?.id).toBe('cambiar-precio');
  });

  it('reconoce explícitamente una incidencia con la impresora o los pedidos', () => {
    expect(panel('salen los pedidos pero no imprime la comanda').intenciones[0]?.id).toBe('impresora');
    expect(panel('no me entran pedidos').intenciones[0]?.id).toBe('no-entran-pedidos');
    expect(panel('enseñame a cambiar el precio de un platillo').intenciones[0]?.id).toBe('cambiar-precio');
  });

  it('pide contexto sin inventar una acción', () => {
    for (const q of ['¿cuándo aterriza la nave espacial?', 'zzzzz928', 'jkjkjk']) {
      expect(panel(q)).toMatchObject({ intenciones: [], guia: undefined, conversacion: undefined });
    }
    expect(pedirOtraPregunta('zzzzz928', 'panel')).toContain('No entendí');
  });
});

describe('conversación sin IA', () => {
  it.each([
    ['hola Leo', '¡Hola!'],
    ['qué onda', '¡Hola!'],
    ['que haces no', undefined],
    ['quien sos', 'Soy Leo'],
    ['estás ahí?', 'Soy Leo'],
    ['como estás?', '¡Aquí estoy!'],
    ['buena onda', 'Con gusto'],
    ['cuéntame un chiste', 'plato'],
    ['quiero hablar con una persona', 'Hablar con Leogin'],
    ['no funciona', 'Qué'],
    ['¿cuánto es 15% de 200?', '30'],
    ['2+2', '4'],
    ['4 / 0', 'cero'],
    ['????', undefined],
  ])('maneja %s sin consultar el catálogo', (q, fragmento) => {
    const respuesta = conversarConLeo(q, 'web');
    if (!fragmento) expect(respuesta).toBeUndefined();
    else expect(respuesta?.toLowerCase()).toContain(fragmento.toLowerCase());
  });
});
