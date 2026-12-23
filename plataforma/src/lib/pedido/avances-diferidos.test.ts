import { describe, expect, it } from 'vitest';
import {
  avancesResueltos, conAvances, esSoloCambioDeEstado, PLAZO_CONFIRMACION_MS, type AvanceDiferido,
} from './avances-diferidos';

const avance = (p: Partial<AvanceDiferido> = {}): AvanceDiferido => ({
  desde: 'READY', destino: 'SERVED', vence: 4000, enviadoEn: null, ...p,
});

describe('conAvances', () => {
  it('pinta el pedido ya en su estado nuevo', () => {
    const pedidos = [{ id: 'a', status: 'PREP' as const }, { id: 'b', status: 'NEW' as const }];
    expect(conAvances(pedidos, { a: avance({ desde: 'PREP', destino: 'READY' }) }).map((p) => p.status)).toEqual(['READY', 'NEW']);
  });

  it('lo que sale del tablero se queda mientras se puede deshacer', () => {
    const pedidos = [{ id: 'a', status: 'READY' as const }];
    for (const destino of ['SERVED', 'DELIVERED'] as const) {
      expect(conAvances(pedidos, { a: avance({ destino }) })[0].status).toBe('READY');
    }
  });

  it('si otra pantalla ya lo movió, manda lo que dice el servidor', () => {
    const pedidos = [{ id: 'a', status: 'DELIVERED' as const }];
    expect(conAvances(pedidos, { a: avance() })[0].status).toBe('DELIVERED');
  });

  it('sin avances devuelve la misma lista (no provoca repintados)', () => {
    const pedidos = [{ id: 'a', status: 'READY' as const }];
    expect(conAvances(pedidos, {})).toBe(pedidos);
  });
});

describe('avancesResueltos', () => {
  it('suelta el avance cuando la lectura ya trae el estado nuevo', () => {
    expect(avancesResueltos({ a: avance({ enviadoEn: 10 }) }, () => 'SERVED', 20)).toEqual(['a']);
  });

  it('conserva el que sigue en espera', () => {
    expect(avancesResueltos({ a: avance() }, () => 'READY', 20)).toEqual([]);
  });

  it('suelta el enviado sin confirmación pasado el plazo', () => {
    const a = avance({ enviadoEn: 0 });
    expect(avancesResueltos({ a }, () => 'READY', PLAZO_CONFIRMACION_MS - 1)).toEqual([]);
    expect(avancesResueltos({ a }, () => 'READY', PLAZO_CONFIRMACION_MS + 1)).toEqual(['a']);
  });

  it('un pedido que desapareció de la lista se suelta solo si ya salió', () => {
    expect(avancesResueltos({ a: avance() }, () => undefined, 20)).toEqual([]);
    expect(avancesResueltos({ a: avance({ enviadoEn: 5 }) }, () => undefined, 20)).toEqual(['a']);
  });
});

describe('esSoloCambioDeEstado', () => {
  const base = { status: 'READY', total: 12, order_type: 'DINE_IN', table_number: 4 };
  it('un avance de estado se aplica sin volver a leer', () => {
    expect(esSoloCambioDeEstado(base, { ...base, status: 'SERVED', total: '12.00' })).toBe(true);
  });
  it('si cambió el total (platos nuevos o anulados) hay que leer de nuevo', () => {
    expect(esSoloCambioDeEstado(base, { ...base, status: 'SERVED', total: 20 })).toBe(false);
  });
  it('sin cambio de estado hay que leer de nuevo (puede ser un plato)', () => {
    expect(esSoloCambioDeEstado(base, { ...base })).toBe(false);
  });
});
