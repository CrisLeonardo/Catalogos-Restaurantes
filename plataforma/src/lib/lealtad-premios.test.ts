import { describe, expect, it } from 'vitest';
import { canjesPorPremio, fotoDelPremio, fotoParaGuardar, premiosSugeridos, puntosSugeridos, redondearPuntos } from './lealtad-premios';

describe('puntosSugeridos', () => {
  it('cobra lo que se gana gastando unas 12 veces el precio, redondeado', () => {
    // Q18 → gasto Q225 → 22.5 puntos con 1 por cada Q10 → 25
    expect(puntosSugeridos(18, 1, 10)).toBe(25);
    // Q48 → gasto Q600 → 60
    expect(puntosSugeridos(48, 1, 10)).toBe(60);
    // 10 puntos por cada Q10: Q45 → 562.5 → 550
    expect(puntosSugeridos(45, 10, 10)).toBe(550);
  });
  it('no sugiere sin regla o sin precio', () => {
    expect(puntosSugeridos(18, 0, 10)).toBeNull();
    expect(puntosSugeridos(0, 1, 10)).toBeNull();
    expect(puntosSugeridos(18, 1, 0)).toBeNull();
  });
  it('nunca baja de un paso', () => {
    expect(redondearPuntos(1)).toBe(5);
    expect(redondearPuntos(0)).toBe(0);
    expect(redondearPuntos(104)).toBe(100);
  });
});

describe('premiosSugeridos', () => {
  const platos = [
    { id: 'a', name: 'Pepián', price: 48, image_url: 'a.jpg' },
    { id: 'b', name: 'Café', price: 10, image_url: null },
    { id: 'c', name: 'Atol', price: 12, image_url: 'c.jpg' },
    { id: 'd', name: 'Rellenitos', price: 18, image_url: 'd.jpg' },
    { id: 'e', name: 'Agua', price: 0, image_url: 'e.jpg' },
  ];
  it('elige los más pedidos y baratos primero', () => {
    const r = premiosSugeridos(platos, [{ id: 'a' }, { id: 'd' }], 1, 10);
    expect(r.map((x) => x.product_id)).toEqual(['d', 'a', 'c']);
  });
  it('sin ventas, los más baratos con foto antes que los sin foto', () => {
    expect(premiosSugeridos(platos, [], 1, 10).map((x) => x.product_id)).toEqual(['c', 'd', 'a']);
  });
  it('se salta los que ya son premio y los sin precio', () => {
    const r = premiosSugeridos(platos, [], 1, 10, new Set(['c', 'd']));
    expect(r.map((x) => x.product_id)).toEqual(['a', 'b']);
  });
  it('sin regla de puntos no sugiere nada', () => {
    expect(premiosSugeridos(platos, [], 0, 10)).toEqual([]);
  });
});

describe('foto del premio', () => {
  it('usa la propia y si no la del platillo', () => {
    expect(fotoDelPremio('p.jpg', 'x.jpg')).toBe('p.jpg');
    expect(fotoDelPremio(null, 'x.jpg')).toBe('x.jpg');
    expect(fotoDelPremio('', null)).toBeNull();
  });
  it('no guarda la foto del platillo: así sigue a la carta', () => {
    expect(fotoParaGuardar('x.jpg', 'x.jpg')).toBeNull();
    expect(fotoParaGuardar('p.jpg', 'x.jpg')).toBe('p.jpg');
    expect(fotoParaGuardar('  ', 'x.jpg')).toBeNull();
    expect(fotoParaGuardar('p.jpg', null)).toBe('p.jpg');
  });
});

describe('canjesPorPremio', () => {
  it('cuenta los canjes sin los de pedidos anulados', () => {
    const m = canjesPorPremio([
      { reward_id: 'r1', order_id: 'o1', tipo: 'REDEEM_REWARD' },
      { reward_id: 'r1', order_id: 'o2', tipo: 'REDEEM_REWARD' },
      { reward_id: 'r2', order_id: 'o3', tipo: 'REDEEM_REWARD' },
      { reward_id: null, order_id: 'o2', tipo: 'REFUND' },
      { reward_id: null, order_id: null, tipo: 'REDEEM' },
    ]);
    expect(m.get('r1')).toBe(1);
    expect(m.get('r2')).toBe(1);
  });
});
