import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const sonido = vi.hoisted(() => ({
  desbloqueado: true,
  ajustes: { volume: 0.7, orderNag: true, waiterNag: true, kitchenNag: true },
  sonaron: [] as string[],
}));

vi.mock('./sounds', () => ({
  isAudioUnlocked: () => sonido.desbloqueado,
  loadSoundSettings: () => sonido.ajustes,
  sonarAviso: (k: string) => { sonido.sonaron.push(k); },
  ultimoSonido: () => 0,
}));

import { esperaDesde, INSISTE_CADA_MS, INSISTE_TOPE_MS, porAtender, tocaInsistir } from './insistencia';

describe('tocaInsistir', () => {
  const ahora = 10_000_000;
  it('espera 20 s desde la última vez', () => {
    expect(tocaInsistir([ahora - 25_000], ahora - 19_000, ahora)).toBe(false);
    expect(tocaInsistir([ahora - 25_000], ahora - INSISTE_CADA_MS, ahora)).toBe(true);
  });
  it('se calla a los 30 minutos', () => {
    expect(tocaInsistir([ahora - INSISTE_TOPE_MS], 0, ahora)).toBe(false);
    expect(tocaInsistir([ahora - INSISTE_TOPE_MS + 1_000], 0, ahora)).toBe(true);
  });
  it('basta con que una cosa siga dentro del tope', () => {
    expect(tocaInsistir([ahora - INSISTE_TOPE_MS * 2, ahora - 60_000], 0, ahora)).toBe(true);
  });
});

describe('esperaDesde', () => {
  it('lo recién llegado cuenta desde ahora aunque el reloj del servidor difiera', () => {
    expect(esperaDesde('2020-01-01T00:00:00Z', true, 500)).toBe(500);
  });
  it('lo que ya estaba cuenta desde que se creó y nunca en el futuro', () => {
    const t = Date.parse('2026-12-29T12:00:00Z');
    expect(esperaDesde('2026-12-29T12:00:00Z', false, t + 60_000)).toBe(t);
    expect(esperaDesde('2026-12-29T12:00:00Z', false, t - 60_000)).toBe(t - 60_000);
  });
});

describe('porAtender', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-29T12:00:00Z'));
    sonido.desbloqueado = true;
    sonido.ajustes = { volume: 0.7, orderNag: true, waiterNag: true, kitchenNag: true };
    sonido.sonaron = [];
  });
  afterEach(() => {
    (['order', 'waiter', 'kitchen', 'attention'] as const).forEach((k) => porAtender(k, []));
    vi.advanceTimersByTime(INSISTE_CADA_MS * 2);
    vi.useRealTimers();
  });

  it('insiste cada 20 s hasta que se atiende', () => {
    porAtender('order', [Date.now()]);
    vi.advanceTimersByTime(19_000);
    expect(sonido.sonaron).toEqual([]);
    vi.advanceTimersByTime(2_000);
    expect(sonido.sonaron).toEqual(['order']);
    vi.advanceTimersByTime(20_000);
    expect(sonido.sonaron).toEqual(['order', 'order']);
    porAtender('order', []);
    vi.advanceTimersByTime(60_000);
    expect(sonido.sonaron).toHaveLength(2);
  });

  it('con el interruptor apagado no insiste, y al encenderlo vuelve', () => {
    sonido.ajustes = { ...sonido.ajustes, waiterNag: false };
    porAtender('waiter', [Date.now()]);
    vi.advanceTimersByTime(90_000);
    expect(sonido.sonaron).toEqual([]);
    sonido.ajustes = { ...sonido.ajustes, waiterNag: true };
    vi.advanceTimersByTime(1_000);
    expect(sonido.sonaron).toEqual(['waiter']);
  });

  it('sin permiso de sonido no encola nada', () => {
    sonido.desbloqueado = false;
    porAtender('kitchen', [Date.now()]);
    vi.advanceTimersByTime(120_000);
    expect(sonido.sonaron).toEqual([]);
  });

  it('dos tipos a la vez suenan uno después del otro', () => {
    porAtender('order', [Date.now()]);
    porAtender('waiter', [Date.now()]);
    vi.advanceTimersByTime(21_000);
    expect(sonido.sonaron).toEqual(['order']);
    vi.advanceTimersByTime(3_000);
    expect(sonido.sonaron).toEqual(['order', 'waiter']);
  });
});
