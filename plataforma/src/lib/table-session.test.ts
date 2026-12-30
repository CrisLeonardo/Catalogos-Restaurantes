import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MARCA_MESA, escaneadaEn, getScannedTable, renewScannedTable, setScannedTable } from './table-session';

const HORA = 3_600_000;
const AHORA = new Date('2026-12-28T19:00:00Z').getTime();

function telefono({ state = null, standalone, comoApp = false }: { state?: unknown; standalone?: boolean; comoApp?: boolean } = {}) {
  vi.stubGlobal('window', {
    navigator: { standalone },
    history: { state },
    matchMedia: () => ({ matches: comoApp }),
  });
}

describe('la mesa que trae la dirección', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(AHORA);
    const datos = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => datos.get(k) ?? null,
      setItem: (k: string, v: string) => void datos.set(k, v),
      removeItem: (k: string) => void datos.delete(k),
    });
  });
  afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('cuenta en el navegador', () => {
    telefono();
    expect(escaneadaEn()).toBe(AHORA);
  });

  it('cuenta cuando Android abre el QR en la app instalada', () => {
    telefono({ comoApp: true });
    expect(escaneadaEn()).toBe(AHORA);
  });

  it('no cuenta desde el ícono de iPhone, que guarda la dirección vieja', () => {
    telefono({ standalone: true });
    expect(escaneadaEn()).toBeNull();
  });

  it('al recargar conserva la hora del escaneo, y a las dos horas ya no cuenta', () => {
    telefono({ state: { [MARCA_MESA]: AHORA - HORA } });
    expect(escaneadaEn()).toBe(AHORA - HORA);
    telefono({ state: { [MARCA_MESA]: AHORA - 3 * HORA } });
    expect(escaneadaEn()).toBeNull();
  });

  it('recargar no alarga la mesa: vence dos horas después del escaneo', () => {
    telefono();
    setScannedTable('r1', 1, AHORA - HORA);
    setScannedTable('r1', 1, AHORA - HORA);
    expect(getScannedTable('r1')).toBe(1);
    vi.setSystemTime(AHORA + 1.5 * HORA);
    expect(getScannedTable('r1')).toBeNull();
  });

  it('enviar un pedido vuelve a empezar el plazo, y recargar no lo recorta', () => {
    telefono();
    setScannedTable('r1', 4, AHORA - 1.5 * HORA);
    renewScannedTable('r1');
    setScannedTable('r1', 4, AHORA - 1.5 * HORA);
    vi.setSystemTime(AHORA + 1.5 * HORA);
    expect(getScannedTable('r1')).toBe(4);
  });

  it('una mesa vencida no revive al enviar un pedido', () => {
    telefono();
    setScannedTable('r1', 4, AHORA - 3 * HORA);
    renewScannedTable('r1');
    expect(getScannedTable('r1')).toBeNull();
  });

  it('escanear otra mesa la cambia aunque la anterior sea más reciente', () => {
    telefono();
    setScannedTable('r1', 4);
    setScannedTable('r1', 7, AHORA - HORA);
    expect(getScannedTable('r1')).toBe(7);
  });
});
