import { describe, expect, it } from 'vitest';
import { MAX_FRASE } from './en-linea-atrae';
import {
  codigoDe, cuantasHojas, disenosPara, fraseImpresa, frasesImpresas, hojaDe, leeA, medidaDeTamano, mesasDeLaUrl, mesasEnPalabras, piezasEnHoja, porHoja, repartir, TAMANOS,
} from './impresos';

const TODOS = Object.values(TAMANOS).flat();

describe('las piezas en la hoja carta', () => {
  it('ninguna se sale ni se encima', () => {
    for (const t of TODOS) {
      const hoja = hojaDe(t), ps = piezasEnHoja(t);
      expect(ps).toHaveLength(porHoja(t));
      ps.forEach((p, i) => {
        expect(p.x).toBeGreaterThanOrEqual(-0.01);
        expect(p.y).toBeGreaterThanOrEqual(-0.01);
        expect(p.x + p.w).toBeLessThanOrEqual(hoja.w + 0.01);
        expect(p.y + p.h).toBeLessThanOrEqual(hoja.h + 0.01);
        for (const q of ps.slice(i + 1)) expect(p.x + p.w <= q.x + 0.01 || p.y + p.h <= q.y + 0.01).toBe(true);
      });
    }
  });

  it('lo impreso queda a 5 mm o más del borde, donde la impresora sí llega', () => {
    for (const t of TODOS) {
      const o = t.orilla ?? 0, hoja = hojaDe(t);
      for (const p of piezasEnHoja(t)) {
        expect(p.x + o).toBeGreaterThanOrEqual(5);
        expect(p.y + o).toBeGreaterThanOrEqual(5);
        expect(hoja.w - p.x - p.w + o).toBeGreaterThanOrEqual(5);
      }
    }
  });

  it('el código mide 3 cm o más, y cabe en su pieza', () => {
    for (const t of TODOS) {
      expect(t.codigo).toBeGreaterThanOrEqual(30);
      for (const d of disenosPara(t)) {
        expect(codigoDe(t, d)).toBeGreaterThanOrEqual(t.codigo);
        expect(codigoDe(t, d)).toBeLessThan(Math.min(t.w, t.h) * 0.7);
      }
    }
    expect(leeA(36)).toBe(35);
  });

  it('12 mesas de pie salen en 6 hojas; con 13, la última va a medias', () => {
    const [normal] = TAMANOS.pie, mesas = Array.from({ length: 13 }, (_, i) => i + 1);
    expect(cuantasHojas(12, normal)).toBe(6);
    expect(repartir(mesas, normal).at(-1)).toEqual([13]);
    expect(repartir(mesas, normal).flat()).toEqual(mesas);
  });

  it('lo que no es de una mesa llena la hoja', () => {
    expect(repartir(null, TAMANOS.bolsa[0])).toEqual([Array(8).fill(null)]);
  });

  it('dice la medida como se compra el acrílico', () => {
    expect(medidaDeTamano(TAMANOS.pie[0])).toBe('10 × 12 cm');
    expect(medidaDeTamano(TAMANOS.pie[1])).toBe('6.5 × 12 cm');
    expect(medidaDeTamano(TAMANOS.acrilico[1])).toBe('14 × 21.5 cm');
  });
});

describe('lo que dicen', () => {
  const lugares = ['mesas', 'mostrador', 'bolsa'] as const;

  it('cada diseño tiene frases que caben, y la primera es la suya', () => {
    for (const l of lugares) for (const t of TODOS) for (const d of disenosPara(t)) for (const pide of [true, false]) {
      const fs = frasesImpresas(l, d, pide);
      expect(fs.length).toBeGreaterThan(1);
      expect(new Set(fs).size).toBe(fs.length);
      fs.forEach((f) => expect(f.length).toBeLessThanOrEqual(MAX_FRASE));
      expect(fraseImpresa(l, d, pide)).toBe(fs[0]);
    }
  });

  it('sin pedidos no promete pedir, ni con una frase guardada de antes', () => {
    for (const l of lugares) for (const d of disenosPara({ w: 1, h: 2 })) {
      frasesImpresas(l, d, false).forEach((f) => expect(f).not.toMatch(/p[ií]de|pídelo/i));
      frasesImpresas(l, d, true).filter((f) => /p[ií]de/i.test(f)).forEach((f) => expect(fraseImpresa(l, d, false, f)).not.toBe(f));
    }
  });

  it('en la mesa nadie está en su casa', () => {
    for (const d of disenosPara({ w: 1, h: 2 })) expect(frasesImpresas('mesas', d, true).join(' ')).not.toMatch(/casa|en línea/i);
  });

  it('la suya manda', () => {
    expect(fraseImpresa('mesas', 'tinta', true, '  Buen provecho.  ')).toBe('Buen provecho.');
  });
});

describe('las mesas escogidas', () => {
  it('de la dirección, solo las que existen', () => {
    expect(mesasDeLaUrl('14,13,13,99,x,0', 20)).toEqual([13, 14]);
    expect(mesasDeLaUrl('99', 20)).toBeNull();
    expect(mesasDeLaUrl(undefined, 20)).toBeNull();
  });

  it('en palabras', () => {
    expect(mesasEnPalabras([5])).toBe('5');
    expect(mesasEnPalabras([13, 14])).toBe('13 y 14');
    expect(mesasEnPalabras([1, 2, 3, 7])).toBe('1 a 3 y 7');
    expect(mesasEnPalabras([1, 3, 5, 6, 7])).toBe('1, 3 y 5 a 7');
  });
});
