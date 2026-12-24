import { describe, expect, it, vi } from 'vitest';
import type { WeeklyHours } from '@/lib/hours';
import {
  anticipoDe, cuandoLargo, enEspera, fraseProgramado, esHoraProgramable, faltaPara, franjasProgramables, hora12,
  horaDeMostradorValida, horaDesdeAhora, prepararDesde,
  hayHorasProgramables, esHoraProgramableAhora, type ConfigProgramacion,
  semanaProgramable, momentoDelDia, minutoCercano, fechaCompleta,
} from './programados';

const TZ = 'America/Guatemala'; // UTC-6, sin horario de verano
// Lunes a sábado de 8:00 a 22:00; domingo cerrado.
const HORARIO: WeeklyHours = {
  '1': [['08:00', '22:00']], '2': [['08:00', '22:00']], '3': [['08:00', '22:00']],
  '4': [['08:00', '22:00']], '5': [['08:00', '22:00']], '6': [['08:00', '22:00']],
};
const gt = (local: string) => new Date(`${local}-06:00`);

describe('pedidos programados', () => {
  it('para WhatsApp dice la fecha entera y la hora, sin «hoy» ni «mañana»', () => {
    expect(fechaCompleta(gt('2026-12-24T15:30:00').toISOString(), TZ)).toMatch(/^jueves,? 24 de diciembre, 3:30 p\. m\.$/);
  });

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

describe('comprobaciones de programación sin generar la semana', () => {
  const casos: Array<{ nombre: string; input: ConfigProgramacion }> = [
    { nombre: 'abierto', input: { hours: HORARIO, timezone: TZ, ahora: gt('2026-12-01T10:07:00'), anticipoMin: 20 } },
    { nombre: 'sábado de noche', input: { hours: HORARIO, timezone: TZ, ahora: gt('2026-12-05T23:00:00'), anticipoMin: 35 } },
    { nombre: 'sin horario', input: { hours: null, timezone: TZ, ahora: gt('2026-12-01T10:07:00'), anticipoMin: 20 } },
    { nombre: 'siempre cerrado', input: { hours: {}, timezone: TZ, ahora: gt('2026-12-01T10:00:00'), anticipoMin: 20 } },
    { nombre: 'feriado y horario excepcional', input: { hours: HORARIO, exceptions: { '2026-12-01': [], '2026-12-02': [['16:00', '18:00']] }, timezone: TZ, ahora: gt('2026-12-01T10:00:00'), anticipoMin: 20 } },
    { nombre: 'turno nocturno', input: { hours: { '5': [['20:00', '02:00']] }, timezone: TZ, ahora: gt('2026-12-04T23:00:00'), anticipoMin: 40 } },
    { nombre: 'cambio de hora de primavera', input: { hours: null, timezone: 'America/New_York', ahora: new Date('2026-03-08T06:20:00Z'), anticipoMin: 20, dias: 1 } },
    { nombre: 'hora repetida de otoño', input: { hours: { '0': [['00:00', '04:00']] }, timezone: 'America/New_York', ahora: new Date('2026-11-01T04:00:00Z'), anticipoMin: 20, dias: 1 } },
    { nombre: 'zona con desfase de 45 minutos', input: { hours: HORARIO, timezone: 'Asia/Kathmandu', ahora: new Date('2026-12-01T04:00:00Z'), anticipoMin: 35, dias: 1 } },
    { nombre: 'anticipo mayor que la ventana', input: { hours: null, timezone: TZ, ahora: gt('2026-12-01T10:00:00'), anticipoMin: 1800, dias: 1 } },
  ];

  it.each(casos)('coincide con las horas ofrecidas: $nombre', ({ input }) => {
    const franjas = franjasProgramables(input);
    const ofrecidas = new Set(franjas.flatMap((d) => d.horas.map((h) => new Date(h.iso).getTime())));
    expect(hayHorasProgramables(input)).toBe(ofrecidas.size > 0);
    const desde = Math.floor(input.ahora.getTime() / (15 * 60_000)) * 15 * 60_000 - 15 * 60_000;
    const hasta = input.ahora.getTime() + (input.dias ?? 7) * 86_400_000 + 30 * 60_000;
    for (let t = desde; t <= hasta; t += 15 * 60_000) {
      for (const ms of [t, t + 1, t + 7 * 60_000]) {
        expect(esHoraProgramableAhora(new Date(ms).toISOString(), input)).toBe(ofrecidas.has(ms));
      }
    }
    for (const iso of ['no-es-fecha', '2026-01-01T00:00:00Z', '2030-01-01T00:00:00Z']) {
      expect(esHoraProgramableAhora(iso, input)).toBe(false);
    }
  });

  it('verifica todas las horas ofrecidas, incluidos los dos lados del cambio de hora', () => {
    for (const { input } of casos) {
      for (const dia of franjasProgramables(input)) for (const hora of dia.horas) {
        expect(esHoraProgramableAhora(hora.iso, input)).toBe(true);
      }
    }
  });

  it('la carta termina al encontrar una hora, sin formatear las demás', () => {
    const espia = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
    try {
      expect(hayHorasProgramables(casos[0].input)).toBe(true);
      expect(espia.mock.calls.length).toBeLessThanOrEqual(4);
    } finally { espia.mockRestore(); }
  });

  it('la semana del selector trae 7 días seguidos, abiertos o no', () => {
    const semana = semanaProgramable(gt('2026-12-05T21:30:00'), TZ); // sábado
    expect(semana.map((d) => d.corto)).toEqual(['Hoy', 'Mañ', 'lun', 'mar', 'mié', 'jue', 'vie']);
    expect(semana.map((d) => d.num)).toEqual(['5', '6', '7', '8', '9', '10', '11']);
    expect(semana[1].clave).toBe('2026-12-06');
  });

  it('el momento del día cambia con la hora', () => {
    expect([8, 11, 12, 14, 15, 18, 19, 21].map((h) => momentoDelDia(h).nombre))
      .toEqual(['Desayuno', 'Desayuno', 'Mediodía', 'Mediodía', 'Tarde', 'Tarde', 'Noche', 'Noche']);
  });

  it('la rueda de minutos se queda en el disponible más cercano', () => {
    expect(minutoCercano([30, 45], 0)).toBe(30);
    expect(minutoCercano([0, 15, 30, 45], 30)).toBe(30);
    expect(minutoCercano([0, 30], 15)).toBe(0);
    expect(minutoCercano([], 15)).toBeNull();
  });
});
