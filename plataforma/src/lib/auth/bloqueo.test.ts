import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/* Lo que el servidor recuerda del bloqueo de pantalla: recargar no la abre, y
   una marca vencida no revive. */

const YO = '6909289b-900e-4985-af40-dfa60cde50b2';
const OTRA = '11111111-2222-3333-4444-555555555555';
const tarro = new Map<string, string>();

vi.mock('server-only', () => ({}));
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (n: string) => (tarro.has(n) ? { value: tarro.get(n) } : undefined),
    set: (n: string, v: string) => { if (v) tarro.set(n, v); else tarro.delete(n); },
  }),
  headers: async () => new Headers({ host: 'localhost:3000' }),
}));

const MIN = 60_000;
let b: typeof import('./bloqueo');
let ruta: typeof import('@/app/api/sesion/pantalla/route');
let actividad: typeof import('./session-activity');

beforeEach(async () => {
  process.env.LEOGIN_SECRET_KEY = 'clave-de-prueba';
  tarro.clear();
  vi.useFakeTimers({ now: new Date('2026-12-29T18:00:00Z') });
  b = await import('./bloqueo');
  ruta = await import('@/app/api/sesion/pantalla/route');
  actividad = await import('./session-activity');
});
afterEach(() => { vi.useRealTimers(); });

const bloqueada = async (id = YO) => (await b.bloqueoDe(id)).bloqueada;
const usuario = async (r: Response) => ((await r.json()) as { usuario: string | null }).usuario;

describe('bloqueo de pantalla', () => {
  it('sin encenderlo no bloquea ni deja marca al entrar', async () => {
    await actividad.writeSessionActivity(YO);
    vi.advanceTimersByTime(30 * 24 * 60 * MIN);
    expect(await bloqueada()).toBe(false);
    expect(tarro.has('leogin_pantalla')).toBe(false);
  });

  it('entrar deja la pantalla abierta, y sin usarla se cierra pasado el tiempo y el margen', async () => {
    await b.guardarMinutos(5);
    await actividad.writeSessionActivity(YO);
    expect(await bloqueada()).toBe(false);
    vi.advanceTimersByTime(5 * MIN + 30_000);
    expect(await bloqueada()).toBe(false);
    vi.advanceTimersByTime(31_000);
    expect(await bloqueada()).toBe(true);
  });

  it('la marca de una persona no abre la pantalla de otra', async () => {
    await b.guardarMinutos(5);
    await b.abrirPantalla(YO);
    expect(await bloqueada(OTRA)).toBe(true);
  });

  it('el uso la alarga; el latido de la sesión, no', async () => {
    await b.guardarMinutos(1);
    await b.abrirPantalla(YO);
    vi.advanceTimersByTime(90_000);
    expect(await usuario(await ruta.POST())).toBe(YO);
    vi.advanceTimersByTime(90_000);
    await actividad.renovarActividad(YO);
    vi.advanceTimersByTime(31_000);
    expect(await bloqueada()).toBe(true);
  });

  it('una marca vencida no revive: hace falta el PIN', async () => {
    await b.guardarMinutos(1);
    await b.abrirPantalla(YO);
    vi.advanceTimersByTime(10 * MIN);
    expect(await usuario(await ruta.POST())).toBeNull();
    expect(await bloqueada()).toBe(true);
  });

  it('bloquear quita la marca: recargar la sigue viendo bloqueada', async () => {
    await b.guardarMinutos(15);
    await b.abrirPantalla(YO);
    await ruta.DELETE();
    expect(await bloqueada()).toBe(true);
    expect(await usuario(await ruta.POST())).toBeNull();
  });

  it('dice cuánto lleva sin usarse, para que otra ventana no la bloquee de más', async () => {
    await b.guardarMinutos(5);
    await b.abrirPantalla(YO);
    vi.advanceTimersByTime(2 * MIN);
    expect(await (await ruta.GET()).json()).toEqual({ usuario: YO, sinUsoMs: 2 * MIN });
  });

  it('una marca tocada a mano no vale', async () => {
    await b.guardarMinutos(5);
    await b.abrirPantalla(YO);
    tarro.set('leogin_pantalla', tarro.get('leogin_pantalla')!.replace(YO, OTRA));
    expect(await bloqueada(OTRA)).toBe(true);
  });
});
