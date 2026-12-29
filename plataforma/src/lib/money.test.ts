/**
 * El dinero se escribe de una sola manera (auditoría 2026-10-02, T-01).
 * Con el locale 'es' de antes, Q1146 salía «Q1146,00».
 */
import { describe, it, expect } from 'vitest';
import { fmtMoney, fmtCurrency, leerMonto } from './money';

describe('fmtMoney', () => {
  it('punto decimal y coma de miles, también en 4 cifras', () => {
    expect(fmtMoney(1146)).toBe('Q1,146.00');
    expect(fmtMoney(2794.1)).toBe('Q2,794.10');
    expect(fmtMoney(698)).toBe('Q698.00');
  });

  it('sin decimales para precios de plan', () => {
    expect(fmtMoney(349, 'GTQ', 0)).toBe('Q349');
    expect(fmtMoney(1499, 'GTQ', 0)).toBe('Q1,499');
  });

  it('otra moneda conocida y una desconocida', () => {
    expect(fmtMoney(12.5, 'USD')).toBe('$12.50');
    expect(fmtMoney(3, 'CRC')).toBe('CRC 3.00');
  });

  it('nunca escribe NaN', () => {
    expect(fmtMoney(Number.NaN)).toBe('Q0.00');
  });

  it('el signo va antes del símbolo', () => {
    expect(fmtMoney(-5)).toBe('−Q5.00');
    expect(fmtCurrency(-1146.5, { symbol: 'Q', position: 'prefix', locale: 'es-GT' })).toBe('−Q1,146.50');
    expect(fmtCurrency(-5, { symbol: ' Bs', position: 'suffix', locale: 'es-GT' })).toBe('−5.00 Bs');
  });
});

/** La moneda que configuró el restaurante (REN-06: eran cuatro copias). */
describe('fmtCurrency', () => {
  it('símbolo delante, con los separadores de su país', () => {
    expect(fmtCurrency(1234.5, { symbol: 'Q', position: 'prefix', locale: 'es-GT' })).toBe('Q1,234.50');
  });

  it('símbolo detrás y sin centavos para el plano', () => {
    expect(fmtCurrency(412, { symbol: ' €', position: 'suffix', locale: 'es-GT' }, 0)).toBe('412 €');
  });

  it('un locale guardado que no existe cae a es-GT en vez de romper', () => {
    expect(fmtCurrency(1146, { symbol: 'Q', position: 'prefix', locale: 'xx_INVALIDO!!' })).toBe('Q1,146.00');
  });
});

describe('leerMonto', () => {
  it.each([
    ['1,250', 1250], ['Q1,250.00', 1250], ['1,250.50', 1250.5], ['1.250', 1.25], ['1.250,50', 1250.5], ['12,345,678.9', 12345678.9],
    ['45,50', 45.5], ['45,5', 45.5], ['Q 45.5', 45.5], ['Q.45.00', 45], ['Q.45', 45], ['45.00 quetzales', 45], ['0.125', 0.125], ['12.005', 12.005],
    ['1250', 1250], ['-10', -10], [12.345, 12.345],
  ])('«%s» es %d', (escrito, monto) => expect(leerMonto(escrito)).toBe(monto));
  it.each(['', '  ', 'abc', '1,25,0', '1,250,5', null, undefined])('«%s» no es un monto', (escrito) => expect(leerMonto(escrito)).toBeNaN());
});
