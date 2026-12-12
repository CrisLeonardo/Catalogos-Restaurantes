import { describe, expect, it } from 'vitest';
import { nextLabel, nextStatus, pasoDeEntrega } from './order-status';

describe('nextStatus', () => {
  it('sin opciones sigue el recorrido de siempre', () => {
    expect(nextStatus('NEW', 'PICKUP')).toBe('PREP');
    expect(nextStatus('PREP', 'PICKUP')).toBe('READY');
    expect(nextStatus('READY', 'DINE_IN')).toBe('SERVED');
    expect(nextStatus('READY', 'DELIVERY')).toBe('TRANSIT');
    expect(nextStatus('TRANSIT', 'DELIVERY')).toBe('DELIVERED');
  });

  it('quien prepara también entrega: de En cocina a la entrega de cada tipo', () => {
    const flujo = { saltarListo: true };
    expect(nextStatus('PREP', 'PICKUP', flujo)).toBe('DELIVERED');
    expect(nextStatus('PREP', 'DINE_IN', flujo)).toBe('SERVED');
    expect(nextStatus('PREP', 'DELIVERY', flujo)).toBe('TRANSIT');
    // El resto de pasos no cambia.
    expect(nextStatus('NEW', 'PICKUP', flujo)).toBe('PREP');
    expect(nextStatus('TRANSIT', 'DELIVERY', flujo)).toBe('DELIVERED');
  });

  it('el paso de entrega coincide con el que acepta la migración 218', () => {
    expect(pasoDeEntrega('DINE_IN')).toBe('SERVED');
    expect(pasoDeEntrega('DELIVERY')).toBe('TRANSIT');
    expect(pasoDeEntrega('PICKUP')).toBe('DELIVERED');
  });
});

describe('nextLabel', () => {
  it('sin «Listo», el botón de En cocina dice la entrega', () => {
    expect(nextLabel('PREP', 'PICKUP')).toBe('Marcar listo');
    expect(nextLabel('PREP', 'PICKUP', { saltarListo: true })).toBe('Entregado al cliente');
    expect(nextLabel('PREP', 'DINE_IN', { saltarListo: true })).toBe('Servido en mesa');
    expect(nextLabel('PREP', 'DELIVERY', { saltarListo: true })).toBe('Salió a entregar');
  });
});
