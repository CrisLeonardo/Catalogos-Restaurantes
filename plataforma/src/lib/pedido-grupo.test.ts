import { describe, expect, it } from 'vitest';
import {
  conArticulo, cuentasDelGrupo, esCodigoGrupo, horaCorta, horasParaCerrar, limpiarPersona, lineasParaGrupo,
  mensajeCuenta, nombreConGrupo, nuevoCodigoGrupo, ordenarPorPersona, personaLibre, porPersona, primerNombre,
} from './pedido-grupo';

const GT = 'America/Guatemala';
const q = (n: number) => `Q${n.toFixed(2)}`;

describe('nombres', () => {
  it('se queda con el primero, sin espacios de más ni más de 24 letras', () => {
    expect(primerNombre('  Marcos   López ')).toBe('Marcos');
    expect(primerNombre('   ')).toBe('');
    expect(limpiarPersona('x'.repeat(60))).toHaveLength(24);
  });
  it('dos personas con el mismo nombre no se confunden', () => {
    expect(personaLibre('Ana', ['Marcos'])).toBe('Ana');
    expect(personaLibre('ana', ['Ana'])).toBe('ana 2');
    expect(personaLibre('Ana', ['Ana', 'Ana 2'])).toBe('Ana 3');
    expect(personaLibre('x'.repeat(24), ['x'.repeat(24)])).toHaveLength(23);
  });
});

describe('la hora', () => {
  it('ofrece 15, 30 y 60 minutos, en múltiplos de cinco', () => {
    const ahora = Date.parse('2026-12-23T18:03:20Z');
    expect(horasParaCerrar(ahora).map((h) => horaCorta(h, GT))).toEqual(['12:20', '12:35', '1:05']);
  });
  it('dice «la 1» y «las 12»', () => {
    expect(conArticulo('2026-12-23T18:30:00Z', GT)).toBe('las 12:30');
    expect(conArticulo('2026-12-23T19:00:00Z', GT)).toBe('la 1:00');
  });
});

describe('el código del enlace', () => {
  it('se puede generar y reconocer; lo demás se ignora', () => {
    expect(esCodigoGrupo(nuevoCodigoGrupo((n) => n - 1))).toBe(true);
    for (const malo of ['', 'corto', "a' or 1=1", undefined, ['abcdefgh'], 12]) expect(esCodigoGrupo(malo)).toBe(false);
  });
});

describe('lo que se guarda de cada carrito', () => {
  it('conserva la nota y deja fuera las recompensas de una cuenta', () => {
    const base = { productId: 'p', name: 'Taco', price: 10, quantity: 1, image_url: null };
    const r = lineasParaGrupo([
      { ...base, lineId: 'a', note: ' sin cebolla ' },
      { ...base, lineId: 'b', price: 0, rewardId: 'r1' },
    ]);
    expect(r).toEqual([{ ...base, lineId: 'a', note: 'sin cebolla' }]);
  });
});

describe('el pedido ya enviado', () => {
  const items = [
    { persona: 'Marcos', subtotal: 62, n: 1 }, { persona: 'Ana', subtotal: 48, n: 2 },
    { persona: 'Marcos', subtotal: 10, n: 3 }, { persona: 'Beto', subtotal: 66.5, n: 4 },
  ];
  it('separa por persona sin perder renglones, y deja igual los pedidos de siempre', () => {
    expect(porPersona(items, (i) => i.persona)?.map((g) => [g.persona, g.items.length])).toEqual([['Marcos', 2], ['Ana', 1], ['Beto', 1]]);
    expect(ordenarPorPersona(items).map((i) => i.n)).toEqual([1, 3, 2, 4]);
    expect(porPersona([{ persona: null }, {} as { persona?: string }], (i) => i.persona)).toBeNull();
  });
  it('se llama «Marcos López y 2 más»', () => {
    expect(nombreConGrupo('Marcos López', items)).toBe('Marcos López y 2 más');
    expect(nombreConGrupo('Marcos', [{ persona: null }])).toBe('Marcos');
    expect(nombreConGrupo('Marcos', undefined)).toBe('Marcos');
  });
  it('dice cuánto debe cada quien, sin cobrarle a quien pagó, y el envío aparte', () => {
    const c = cuentasDelGrupo({ cliente: 'Marcos López', items, envio: 15, descuento: 5 })!;
    expect(c.personas).toEqual([{ persona: 'Ana', debe: 48 }, { persona: 'Beto', debe: 66.5 }]);
    expect(mensajeCuenta('Rincón 502', c, q)).toBe(
      'Lo de Rincón 502:\nAna: Q48.00\nBeto: Q66.50\nEnvío, entre todos: Q15.00\nDescuento, entre todos: −Q5.00',
    );
  });
  it('si nadie más pidió, no hay cuentas', () => {
    expect(cuentasDelGrupo({ cliente: 'Marcos', items: [{ persona: 'Marcos', subtotal: 5 }] })).toBeNull();
    expect(cuentasDelGrupo({ cliente: 'Marcos', items: [{ persona: null, subtotal: 5 }] })).toBeNull();
  });
});
