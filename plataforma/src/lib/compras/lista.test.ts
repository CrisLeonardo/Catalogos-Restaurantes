import { describe, expect, it } from 'vitest';
import {
  agrupar, diasDesdeConteo, plural, qCorto, resumir, subtotalDe, textoCantidad, textoCantidadLargo,
  textoHay, textoParaCompartir, type RenglonCompra,
} from './lista';

function r(p: Partial<RenglonCompra>): RenglonCompra {
  return {
    id: p.id ?? Math.random().toString(36), ingredientId: null, productId: null, supplierId: null, proveedor: null,
    descripcion: 'Algo', unidad: 'unidad', hay: null, tener: null, presentacionNombre: null, presentacionCantidad: null,
    cantidad: 1, costoEstimado: null, costoReal: null, aMano: false, orden: 0, compradoAt: null, ...p,
  };
}

describe('cómo se dice la cantidad', () => {
  it('usa la presentación con su plural', () => {
    expect(textoCantidad(r({ cantidad: 1, presentacionNombre: 'caja de 20 lb' }))).toBe('1 caja');
    expect(textoCantidad(r({ cantidad: 3, presentacionNombre: 'garrafa de 5 L' }))).toBe('3 garrafas');
    expect(textoCantidad(r({ cantidad: 2, presentacionNombre: 'quintal' }))).toBe('2 quintales');
    expect(textoCantidadLargo(r({ cantidad: 7, presentacionNombre: 'paquete de 8' }))).toBe('7 paquetes de 8');
  });
  it('sin presentación usa la unidad corta', () => {
    expect(textoCantidad(r({ cantidad: 18, unidad: 'lbs' }))).toBe('18 lb');
    expect(textoCantidad(r({ cantidad: 25, unidad: 'unidad' }))).toBe('25');
    expect(textoCantidad(r({ cantidad: 2.5, unidad: 'L' }))).toBe('2.5 L');
  });
  it('plurales', () => {
    expect(plural('fardo')).toBe('fardos');
    expect(plural('costal')).toBe('costales');
    expect(plural('lápiz')).toBe('lápices');
  });
  it('dice cuánto hay y cuánto se debe tener', () => {
    expect(textoHay(r({ hay: 12, tener: 30, unidad: 'lbs' }))).toBe('hay 12 de 30 lb');
    expect(textoHay(r({}))).toBeNull();
  });
});

describe('dinero', () => {
  it('el precio real manda sobre el estimado', () => {
    expect(subtotalDe(r({ cantidad: 1, costoEstimado: 150, costoReal: 160 }))).toBe(160);
    expect(subtotalDe(r({ cantidad: 18, costoEstimado: 32 }))).toBe(576);
    expect(subtotalDe(r({ cantidad: 2 }))).toBeNull();
  });
  it('resume lo pendiente y lo comprado sin sumar «sin precio» como cero', () => {
    const res = resumir([
      r({ cantidad: 18, costoEstimado: 32 }),
      r({ cantidad: 2 }),
      r({ cantidad: 1, costoEstimado: 150, costoReal: 160, compradoAt: '2026-12-07T10:00:00Z' }),
    ]);
    expect(res).toEqual({ porComprar: 2, totalPorComprar: 576, sinPrecio: 1, comprados: 1, totalComprado: 160 });
  });
  it('formato corto', () => {
    expect(qCorto(2365)).toBe('Q2,365');
    expect(qCorto(12.5)).toBe('Q12.50');
  });
});

describe('agrupar por proveedor', () => {
  it('ordena por nombre y deja «Sin proveedor» al final', () => {
    const g = agrupar([
      r({ descripcion: 'Bolsas', orden: 9 }),
      r({ descripcion: 'Tomate', supplierId: 'm', proveedor: 'Mercado La Terminal', costoEstimado: 150, orden: 2 }),
      r({ descripcion: 'Carne', supplierId: 'c', proveedor: 'Carnes Don Beto', cantidad: 18, costoEstimado: 32, orden: 1 }),
    ]);
    expect(g.map((x) => x.nombre)).toEqual(['Carnes Don Beto', 'Mercado La Terminal', 'Sin proveedor']);
    expect(g[0].subtotal).toBe(576);
    expect(g[2].sinPrecio).toBe(1);
  });
});

describe('conteo', () => {
  const ahora = Date.parse('2026-12-07T12:00:00Z');
  it('mide desde el conteo más viejo', () => {
    expect(diasDesdeConteo(['2026-12-07T09:00:00Z', '2026-12-02T09:00:00Z'], ahora)).toBe(5);
  });
  it('si algo nunca se contó, no hay fecha', () => {
    expect(diasDesdeConteo(['2026-12-07T09:00:00Z', null], ahora)).toBeNull();
    expect(diasDesdeConteo([], ahora)).toBeNull();
  });
});

describe('texto para compartir', () => {
  it('lleva solo lo pendiente, por proveedor', () => {
    const t = textoParaCompartir('Rincón 502', 'sáb 12 dic', [
      r({ descripcion: 'Carne molida', supplierId: 'c', proveedor: 'Carnes Don Beto', cantidad: 18, unidad: 'lbs', costoEstimado: 32 }),
      r({ descripcion: 'Tomate', supplierId: 'm', proveedor: 'Mercado', cantidad: 1, presentacionNombre: 'caja de 20 lb', costoEstimado: 150, compradoAt: 'x' }),
    ]);
    expect(t).toBe('*Compras · Rincón 502 · sáb 12 dic*\n≈ Q576\n\n*Carnes Don Beto* (Q576)\n• Carne molida: 18 lb');
  });
});
