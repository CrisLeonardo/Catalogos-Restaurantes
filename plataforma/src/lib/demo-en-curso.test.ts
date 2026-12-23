import { describe, expect, it } from 'vitest';
import { avanzarDemo, barraDemo, empezarDemo, leerEnCursoDemo, llevarDemoA, pedidoPublicoDemo } from './demo-en-curso';
import { limpiarPedido, lugarDelPedido, pedidoDesdeCarrito, type TipoPedidoDemo } from './pidelo';
import type { CartItem } from '@/types';

const carrito: CartItem[] = [{ lineId: 'a', productId: 'p2', name: 'Doble Bacon', price: 68, quantity: 2, image_url: null }];
const pedido = (tipo: TipoPedidoDemo) => pedidoDesdeCarrito(carrito, 'Ana', 1_000, { tipo, mesa: 4 });

describe('el pedido en curso de la demo', () => {
  it('Pedidos enseña los platillos y el total que se enviaron (2× Doble Bacon, Q136 y Q15 de envío)', () => {
    const o = pedidoPublicoDemo(empezarDemo(pedido('DELIVERY'), 12));
    expect(o).toMatchObject({ status: 'NEW', orderType: 'DELIVERY', subtotal: 136, deliveryFee: 15, total: 151 });
    expect(o.items).toEqual([{ name: 'Doble Bacon', quantity: 2, subtotal: 136, options: null }]);
  });

  it('avanza paso a paso, gana sus puntos y vuelve a empezar', () => {
    let d = empezarDemo(pedido('PICKUP'), 12);
    d = avanzarDemo(d, 2_000);
    expect(pedidoPublicoDemo(d)).toMatchObject({ status: 'PREP', platos: { listos: 1, total: 2 } });
    d = avanzarDemo(avanzarDemo(d, 3_000), 4_000);
    expect(pedidoPublicoDemo(d)).toMatchObject({ status: 'DELIVERED', puntosGanados: { compra: 12, bienvenida: 0 } });
    expect(barraDemo(d)).toMatchObject({ hecho: true, detalle: '+12 pts ganados' });
    expect(avanzarDemo(d, 5_000)).toMatchObject({ paso: 0, horas: [5_000] });
  });

  it('lo que se toca en el panel mueve el mismo pedido, sin retroceder', () => {
    const listo = llevarDemoA(empezarDemo(pedido('DINE_IN'), 0), 'listo', 2_000);
    expect(listo.paso).toBe(2);
    expect(llevarDemoA(listo, 'cocina', 3_000)).toBe(listo);
    expect(barraDemo(listo).detalle).toBe('Va a tu mesa');
  });

  it('se recupera al recargar y descarta lo que no es un pedido', () => {
    const d = avanzarDemo(empezarDemo(pedido('DINE_IN'), 5), 2_000);
    expect(leerEnCursoDemo(JSON.stringify(d), 9_999_999)).toEqual(d);
    for (const malo of [null, '', '{', '3', JSON.stringify({ ...d, paso: 7 }), JSON.stringify({ ...d, horas: [] })]) {
      expect(leerEnCursoDemo(malo, 9_999_999)).toBeNull();
    }
  });
});

describe('la cocina ve la modalidad elegida (D12-05)', () => {
  it.each([['DELIVERY', 'A domicilio'], ['PICKUP', 'Para llevar'], ['DINE_IN', 'Mesa 4']] as const)('%s → %s', (tipo, texto) => {
    expect(lugarDelPedido(pedido(tipo))).toBe(texto);
    // También cuando viaja a la computadora por la sala.
    expect(lugarDelPedido(limpiarPedido(pedido(tipo), 1_500)!)).toBe(texto);
  });

  it('no se fía de una modalidad o una mesa inventadas', () => {
    const p = limpiarPedido({ ...pedido('DINE_IN'), tipo: '<b>', mesa: 1e9 }, 1_500)!;
    expect(p.tipo).toBeUndefined();
    expect(lugarDelPedido(p)).toBe('Mesa 4');
  });
});
