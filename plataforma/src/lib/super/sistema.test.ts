import { describe, expect, it } from 'vitest';
import { cadaCuanto, lineaDeCorreos, lineaDeRevision, lineasDeTareas, type TareaCruda } from './sistema';

const AHORA = Date.parse('2026-12-24T18:30:00Z');
const hace = (min: number) => new Date(AHORA - min * 60_000).toISOString();
const tarea = (o: Partial<TareaCruda> = {}): TareaCruda => ({ nombre: 'leogin-billing-daily', horario: '0 13 * * *', activa: true, corrio_en: hace(330), bien: true, mensaje: null, ...o });

describe('las tareas de Leogin', () => {
  it('lee cada cuánto corre', () => {
    expect([cadaCuanto('* * * * *'), cadaCuanto('*/10 * * * *'), cadaCuanto('7 * * * *'), cadaCuanto('30 4 * * *')]).toEqual([1, 10, 60, 1440]);
  });

  it('una que se pasó de su hora está detenida, y una diaria de esta mañana no', () => {
    expect(lineasDeTareas([tarea()], AHORA)).toEqual([{ clave: 'cobros', nombre: 'Cobros del mes', estado: 'bien', detalle: expect.stringMatching(/^Corrió /) }]);
    expect(lineasDeTareas([tarea({ corrio_en: hace(27 * 60) })], AHORA)[0]).toMatchObject({ estado: 'mal', detalle: expect.stringMatching(/^Se detuvo/) });
    expect(lineasDeTareas([tarea({ nombre: 'leogin-vitrina-archivo', horario: '*/10 * * * *', corrio_en: hace(20) })], AHORA)[0].estado).toBe('bien');
    expect(lineasDeTareas([tarea({ nombre: 'leogin-vitrina-archivo', horario: '*/10 * * * *', corrio_en: hace(40) })], AHORA)[0].estado).toBe('mal');
  });

  it('apagada, fallida y sin estrenar se distinguen', () => {
    expect(lineasDeTareas([tarea({ activa: false })], AHORA)[0]).toMatchObject({ estado: 'mal', detalle: 'Está apagada' });
    expect(lineasDeTareas([tarea({ bien: false, mensaje: 'deadlock' })], AHORA)[0].detalle).toMatch(/^Falló .+: deadlock$/);
    expect(lineasDeTareas([tarea({ corrio_en: null, bien: null })], AHORA)[0]).toMatchObject({ estado: 'espera' });
  });

  it('junta las parecidas, y basta con que una falle', () => {
    const archivo = (n: string, bien: boolean) => tarea({ nombre: `leogin-archive-abandoned${n}`, horario: '0 * * * *', corrio_en: hace(30), bien });
    expect(lineasDeTareas([archivo('-hourly', true), archivo('-delivery-hourly', false)], AHORA)).toMatchObject([{ clave: 'pedidos', estado: 'mal' }]);
    expect(lineasDeTareas([tarea({ nombre: 'leogin_purge_invitations' }), tarea({ nombre: 'leogin-tarea-nueva' })], AHORA)).toMatchObject([{ clave: 'limpieza', estado: 'bien' }]);
  });

  it('la revisión no sale con las demás: que el reloj la pida no dice que corriera', () => {
    expect(lineasDeTareas([tarea({ nombre: 'leogin-revision-de-cada-hora', horario: '7 * * * *' })], AHORA)).toEqual([]);
  });
});

describe('la revisión de cada hora', () => {
  const con = (o: Partial<NonNullable<Parameters<typeof lineaDeRevision>[0]['ultima']>>) => lineaDeRevision({ encendida: true, ultima: { pedida_en: hace(20), terminada_en: hace(19), bien: true, ...o } }, AHORA).estado;
  it('apagada es algo por atender', () => {
    expect(lineaDeRevision({ encendida: false, ultima: null }, AHORA).estado).toBe('mal');
    expect(lineaDeRevision({ encendida: true, ultima: null }, AHORA).estado).toBe('espera');
  });
  it('distingue terminada, fallida, sin respuesta y corriendo', () => {
    expect([con({}), con({ bien: false }), con({ terminada_en: null, bien: null }), con({ pedida_en: hace(1), terminada_en: null, bien: null }), con({ pedida_en: hace(200) })])
      .toEqual(['bien', 'mal', 'mal', 'espera', 'mal']);
  });
});

it('un correo que no salió se dice aunque otros sí', () => {
  expect(lineaDeCorreos({ conectado: true, enviados: 3, sinSalir: 1 })).toMatchObject({ estado: 'mal', detalle: expect.stringContaining('1 no salió') });
  expect(lineaDeCorreos({ conectado: true, enviados: 0, sinSalir: 0 }).estado).toBe('bien');
  expect(lineaDeCorreos({ conectado: false, enviados: 0, sinSalir: 0 }).estado).toBe('mal');
});
