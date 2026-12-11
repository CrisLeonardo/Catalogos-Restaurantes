import { describe, expect, it } from 'vitest';
import { formatoFecha } from './formato-fecha';

describe('motor de fechas reutilizado, con memoria acotada', () => {
  it('comparte el formato para la misma configuración', () => {
    const opciones = { timeZone: 'America/Guatemala', hour: '2-digit' } as const;
    expect(formatoFecha('es-GT', opciones)).toBe(formatoFecha('es-GT', { ...opciones }));
  });

  it('mantiene separados idiomas, zonas y opciones', () => {
    const base = formatoFecha('es-GT', { timeZone: 'UTC', hour: 'numeric' });
    expect(formatoFecha('en-US', { timeZone: 'UTC', hour: 'numeric' })).not.toBe(base);
    expect(formatoFecha('es-GT', { timeZone: 'America/Guatemala', hour: 'numeric' })).not.toBe(base);
    expect(formatoFecha('es-GT', { timeZone: 'UTC', hour: '2-digit' })).not.toBe(base);
  });

  it('no fija la hora ni el horario de verano en el resultado', () => {
    const opciones = { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' } as const;
    const formato = formatoFecha('en-US', opciones);
    expect(formato.format(new Date('2026-03-08T06:30:00Z'))).toBe('01:30');
    expect(formato.format(new Date('2026-03-08T07:30:00Z'))).toBe('03:30');
  });

  it('coincide con el formato nativo de fecha local', () => {
    const fecha = new Date('2026-12-11T03:00:00Z');
    for (const timeZone of ['America/Guatemala', 'UTC', 'Asia/Kathmandu']) {
      expect(formatoFecha('en-CA', { timeZone }).format(fecha))
        .toBe(fecha.toLocaleDateString('en-CA', { timeZone }));
    }
  });

  it('evita acumular todas las configuraciones entre restaurantes', () => {
    const inicial = formatoFecha('es-MX', { timeZone: 'UTC' });
    for (let i = 0; i < 80; i++) formatoFecha(`en-US-x-f${i}`, { timeZone: 'UTC' });
    expect(formatoFecha('es-MX', { timeZone: 'UTC' })).not.toBe(inicial);
  });

  it('una zona inválida sigue dejando decidir el respaldo al llamador', () => {
    expect(() => formatoFecha('es-GT', { timeZone: 'zona-inexistente' })).toThrow(RangeError);
  });
});
