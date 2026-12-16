import { afterEach, describe, expect, it, vi } from 'vitest';
import { isKioskMode, saltaASeguimientoAlConfirmar, setKioskMode } from './kiosk';

function almacen(): Storage {
  const datos = new Map<string, string>();
  return {
    get length() { return datos.size; },
    clear: () => datos.clear(),
    getItem: (k) => datos.get(k) ?? null,
    key: (i) => [...datos.keys()][i] ?? null,
    removeItem: (k) => { datos.delete(k); },
    setItem: (k, v) => { datos.set(k, String(v)); },
  };
}

describe('kiosko al confirmar', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('fuera del kiosko salta a «Pedidos» para seguir el pedido', () => {
    vi.stubGlobal('sessionStorage', almacen());
    expect(saltaASeguimientoAlConfirmar()).toBe(true);
  });

  it('en el kiosko se queda en la confirmación con el número', () => {
    vi.stubGlobal('sessionStorage', almacen());
    setKioskMode(true);
    expect(isKioskMode()).toBe(true);
    expect(saltaASeguimientoAlConfirmar()).toBe(false);
  });

  it('sin sessionStorage (servidor) no es kiosko', () => {
    vi.stubGlobal('sessionStorage', undefined);
    expect(saltaASeguimientoAlConfirmar()).toBe(true);
  });
});
