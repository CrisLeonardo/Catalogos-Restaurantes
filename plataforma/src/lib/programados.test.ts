import { describe, expect, it } from 'vitest';
import type { WeeklyHours } from '@/lib/hours';
import {
  anticipoDe, cuandoLargo, enEspera, fraseProgramado, esHoraProgramable, faltaPara, franjasProgramables, hora12,
  horaDeMostradorValida, horaDesdeAhora, prepararDesde,
} from './programados';

const TZ = 'America/Guatemala'; // UTC-6, sin horario de verano
// Lunes a sábado de 8:00 a 22:00; domingo cerrado.
const HORARIO: WeeklyHours = {
  '1': [['08:00', '22:00']], '2': [['08:00', '22:00']], '3': [['08:00', '22:00']],
  '4': [['08:00', '22:00']], '5': [['08:00', '22:00']], '6': [['08:00', '22:00']],
};
const gt = (local: string) => new Date(`${local}-06:00`);

describe('pedidos programados', () => {
  it('el anticipo es el tiempo estimado del local, nunca menos de 20 minutos', () => {
    expect(anticipoDe(null)).toBe(20);
    expect(anticipoDe(15)).toBe(20);
    expect(anticipoDe(35)).toBe(35);
  });

  it('abierto: la primera hora da tiempo de prepararlo y va de 15 en 15', () => {
    const franjas = franjasProgramables({ hours: HORARIO, timezone: TZ, ahora: gt('2026-12-01T10:07:00'), anticipoMin: 20 });
    expect(franjas[0].etiqueta).toBe('Hoy');
    expect(franjas[0].horas.slice(0, 3).map((h) => h.etiqueta)).toEqual(['10:30', '10:45', '11:00']);
    expect(franjas[1].etiqueta).toBe('Mañana');
  });

  it('solo horas dentro del horario, y el arranque de cocina también tiene que caer abierto', () => {
    const franjas = franjasProgramables({ hours: HORARIO, timezone: TZ, ahora: gt('2026-12-01T10:00:00'), anticipoMin: 20 });
    const manana = franjas.find((d) => d.etiqueta === 'Mañana')!;
    // A las 8:00 abre, pero la cocina tendría que empezar a las 7:40: la primera es 8:30
    // (8:15 empezaría 7:55, todavía cerrado).
    expect(manana.horas[0].etiqueta).toBe('08:30');
    // 22:00 ya está cerrado.
    expect(manana.horas.at(-1)!.etiqueta).toBe('21:45');
  });

  it('cerrado ahora: ofrece desde que abre; el domingo cerrado no aparece', () => {
    const franjas = franjasProgramables({ hours: HORARIO, timezone: TZ, ahora: gt('2026-12-05T23:00:00'), anticipoMin: 20 }); // sábado de noche
    expect(franjas.map((d) => d.etiqueta).slice(0, 2)).toEqual(['Lun 7', 'Mar 8']);
    expect(franjas[0].horas[0].etiqueta).toBe('08:30');
  });

  it('no pasa de 7 días', () => {
    const franjas = franjasProgramables({ hours: HORARIO, timezone: TZ, ahora: gt('2026-12-01T10:00:00'), anticipoMin: 20 });
    const ultima = new Date(franjas.at(-1)!.horas.at(-1)!.iso).getTime();
    expect(ultima - gt('2026-12-01T10:00:00').getTime()).toBeLessThanOrEqual(7 * 24 * 3600_000);
  });

  it('un feriado cerrado no ofrece horas ese día', () => {
    const franjas = franjasProgramables({
      hours: HORARIO, exceptions: { '2026-12-02': [] }, timezone: TZ, ahora: gt('2026-12-01T10:00:00'), anticipoMin: 20,
    });
    expect(franjas.some((d) => d.clave === '2026-12-02')).toBe(false);
  });

  it('el servidor solo acepta una hora que se ofrece', () => {
    const franjas = franjasProgramables({ hours: HORARIO, timezone: TZ, ahora: gt('2026-12-01T10:00:00'), anticipoMin: 20 });
    expect(esHoraProgramable(franjas[0].horas[0].iso, franjas)).toBe(true);
    expect(esHoraProgramable(gt('2026-12-01T10:31:00').toISOString(), franjas)).toBe(false);
    expect(esHoraProgramable(gt('2026-12-06T12:00:00').toISOString(), franjas)).toBe(false); // domingo
    expect(esHoraProgramable('no-es-fecha', franjas)).toBe(false);
  });

  it('pasa a cocina su hora menos el anticipo, nunca antes de ahora', () => {
    expect(prepararDesde(gt('2026-12-02T13:00:00').toISOString(), 20, gt('2026-12-01T10:00:00'))).toBe(gt('2026-12-02T12:40:00').toISOString());
    expect(prepararDesde(gt('2026-12-01T10:10:00').toISOString(), 20, gt('2026-12-01T10:00:00'))).toBe(gt('2026-12-01T10:00:00').toISOString());
  });

  it('en espera mientras no llega su hora de preparar', () => {
    const o = { status: 'NEW', programado_para: gt('2026-12-02T13:00:00').toISOString(), preparar_desde: gt('2026-12-02T12:40:00').toISOString() };
    expect(enEspera(o, gt('2026-12-02T12:39:00'))).toBe(true);
    expect(enEspera(o, gt('2026-12-02T12:40:00'))).toBe(false);
    expect(enEspera({ ...o, status: 'PREP' }, gt('2026-12-01T10:00:00'))).toBe(false);
    expect(enEspera({ status: 'NEW' }, gt('2026-12-01T10:00:00'))).toBe(false);
  });

  it('dice la hora como se lee', () => {
    const ahora = gt('2026-12-01T10:00:00');
    expect(hora12(gt('2026-12-02T13:00:00'), TZ)).toBe('1:00 p. m.');
    expect(cuandoLargo(gt('2026-12-02T13:00:00').toISOString(), ahora, TZ)).toBe('mañana 1:00 p. m.');
    expect(cuandoLargo(gt('2026-12-01T20:30:00').toISOString(), ahora, TZ)).toBe('hoy 8:30 p. m.');
    expect(cuandoLargo(gt('2026-12-03T08:30:00').toISOString(), ahora, TZ)).toBe('jue 3 8:30 a. m.');
    expect(faltaPara(gt('2026-12-01T12:10:00').toISOString(), ahora)).toBe('en 2 h 10 min');
    expect(fraseProgramado(gt('2026-12-01T19:00:00').toISOString(), ahora, TZ)).toBe('Programado para hoy 7:00 p. m.');
    expect(faltaPara(gt('2026-12-03T10:00:00').toISOString(), ahora)).toBe('en 2 días');
  });

  it('mostrador: «en 30 min» redondea al cuarto de hora; acepta hasta 7 días', () => {
    const ahora = gt('2026-12-01T10:07:00');
    expect(horaDesdeAhora(30, ahora)).toBe(gt('2026-12-01T10:45:00').toISOString());
    expect(horaDeMostradorValida(gt('2026-12-01T10:30:00').toISOString(), ahora)).toBe(true);
    expect(horaDeMostradorValida(gt('2026-12-01T10:10:00').toISOString(), ahora)).toBe(false);
    expect(horaDeMostradorValida(gt('2026-12-09T10:10:00').toISOString(), ahora)).toBe(false);
  });
});
