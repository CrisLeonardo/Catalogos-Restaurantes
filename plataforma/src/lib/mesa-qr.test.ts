import { describe, expect, it } from 'vitest';
import { mesaDeQr } from './mesa-qr';

const local = { restaurantId: '3f2b7c1a-9d4e-4f8a-b1c2-5a6d7e8f9a0b', slug: 'rincon502' };

describe('el QR de una mesa leído desde la carta', () => {
  it('lee el número de los QR de este local, viejos y nuevos', () => {
    expect(mesaDeQr('https://distleogin.com/m/rincon502/7', local)).toBe(7);
    expect(mesaDeQr(`https://distleogin.com/m/${local.restaurantId.toUpperCase()}/12/`, local)).toBe(12);
    expect(mesaDeQr('https://rincon502.distleogin.com/?mesa=3', local)).toBe(3);
    expect(mesaDeQr('https://distleogin.com/m/rincon502?mesa=4', local)).toBe(4);
  });

  it('no toma la mesa de otro local ni de un código cualquiera', () => {
    expect(mesaDeQr('https://distleogin.com/m/otro-local/7', local)).toBeNull();
    expect(mesaDeQr('https://otro.distleogin.com/?mesa=3', local)).toBeNull();
    expect(mesaDeQr('https://distleogin.com/m/rincon502', local)).toBeNull();
    expect(mesaDeQr('https://distleogin.com/m/rincon502/0', local)).toBeNull();
    expect(mesaDeQr('WIFI:S:local;P:1234;;', local)).toBeNull();
    expect(mesaDeQr('7', local)).toBeNull();
  });
});
