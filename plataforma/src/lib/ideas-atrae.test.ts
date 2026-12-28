import { describe, expect, it } from 'vitest';
import type { DatosAtrae, PlatilloAtrae } from '@/lib/atrae-clientes';
import { edicionDeIdea, enlaceDeIdea, horaFloja, ideaDeLaUrl, ideasDeHoy, leerSenales, precioSuma, semanaDeIdeas, type SenalesAtrae } from '@/lib/ideas-atrae';
import { leQueda } from '@/lib/formatos-atrae';
import { tipoDePlatillo } from '@/lib/frases-atrae';
import type { ProductOptionGroup } from '@/types';

const plato = (id: string, x: Partial<PlatilloAtrae> = {}): PlatilloAtrae => ({ id, nombre: `Plato ${id}`, precioTexto: 'Q50', foto: `/${id}.webp`, puntos: null, masPedido: false, lugar: null, nuevo: false, ...x });
const datos = (x: Partial<DatosAtrae> = {}): DatosAtrae => ({
  restaurantName: 'Rincón', direccion: 'r.distleogin.com', enlace: 'https://r.distleogin.com', enLinea: true, llevar: true, domicilio: true,
  lealtad: null, platillos: ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id, i) => plato(id, { lugar: i, masPedido: i === 0 })), premios: [], horario: null, ...x,
});
const horasDe = (dia: number, h: Record<number, number>) => Array.from({ length: 7 }, (_, d) => Array.from({ length: 24 }, (_, i) => (d === dia ? h[i] ?? 0 : 0)));
const senales = (x: Partial<SenalesAtrae> = {}): SenalesAtrae => ({ dias: 20, horas: horasDe(-1, {}), platillos: {}, agotados: [], ...x });
// Miércoles 6 de enero de 2027, 9 de la mañana: sin fecha especial cerca.
const MIE = new Date(2027, 0, 6, 9);
const base = (d: DatosAtrae, s: SenalesAtrae | null = null, mejor: string | null = null) => ({ datos: d, senales: s, mejor });

describe('las señales', () => {
  it('se leen limpias y sin forma no se leen', () => {
    expect(leerSenales(null)).toBeNull();
    expect(leerSenales({ horas: 'x' })).toBeNull();
    const s = leerSenales({ dias: 12, horas: [[3, 15, 2], [9, 1, 5]], platillos: [{ id: 'a', ultimo: '2027-01-01T00:00:00Z', total: 4, porDia: [0, 0, 0, 4, 0, 0, 0] }, { total: 1 }], agotados: [{ id: 'a', hora: 14 }] })!;
    expect(s.horas[3][15]).toBe(2);
    expect(Object.keys(s.platillos)).toEqual(['a']);
    expect(s.agotados).toEqual([{ id: 'a', hora: 14 }]);
  });
  it('la hora floja necesita diez días de ventas y horas abiertas', () => {
    const horas = horasDe(3, { 11: 8, 12: 12, 13: 10, 14: 6, 15: 0, 16: 1, 17: 6, 18: 12, 19: 10 });
    const abierto = () => true;
    expect(horaFloja(senales({ horas }), 3, abierto)).toEqual({ desde: 15, hasta: 17 });
    expect(horaFloja(senales({ horas, dias: 5 }), 3, abierto)).toBeNull();
    expect(horaFloja(senales({ horas }), 3, (h) => h < 15 || h > 16)).toBeNull();
    expect(horaFloja(senales({ horas: horasDe(3, { 11: 5, 12: 5, 13: 5, 14: 5, 15: 5 }) }), 3, abierto)).toBeNull();
  });
  it('un combo cuyo precio sale de sus partes no lleva oferta sola', () => {
    const g = (priceDelta: number, type: 'combo' | 'multi') => [{ id: 'g', name: 'Incluye', type, choices: [{ id: 'c', name: 'Papas', priceDelta }] }] as unknown as ProductOptionGroup[];
    expect(precioSuma(g(10, 'combo'))).toBe(true);
    expect(precioSuma(g(0, 'combo'))).toBe(false);
    expect(precioSuma(g(10, 'multi'))).toBe(false);
    expect(precioSuma(null)).toBe(false);
  });
});

describe('las ideas de hoy', () => {
  it('sin señales no afirma nada de sus ventas', () => {
    const ideas = ideasDeHoy(base(datos({ platillos: [plato('a')] })), MIE);
    expect(ideas).toHaveLength(1);
    expect(ideas[0].motivo).toBe('Le toca salir a este platillo.');
  });
  it('lo que ayer se acabó y lo que queda poco van primero', () => {
    const d = datos({ platillos: [plato('a', { lugar: 0 }), plato('b', { quedan: 5 }), plato('c')] });
    const ideas = ideasDeHoy(base(d, senales({ agotados: [{ id: 'c', hora: 14 }] })), MIE);
    expect(ideas[0]).toMatchObject({ formato: 'pelicula', motivo: 'Ayer se acabó a las 2 p. m. Avisa temprano que hoy sí hay.' });
    expect(ideas[1]).toMatchObject({ formato: 'quedan', respuestas: { quedan: 5 }, motivo: 'Tu inventario marca que quedan 5 porciones.' });
  });
  it('en la hora floja propone la oferta y dice que falta el precio', () => {
    const horas = horasDe(3, { 11: 8, 12: 12, 13: 10, 14: 6, 17: 6, 18: 12, 19: 10 });
    const i = ideasDeHoy(base(datos(), senales({ horas })), MIE).find((x) => x.formato === 'hora')!;
    expect(i).toMatchObject({ porCompletar: true, respuestas: { desde: 15, hasta: 17 }, motivo: 'Los miércoles, de 3 a 5, casi no te entran pedidos.' });
    expect(ideasDeHoy(base(datos(), senales({ horas })), new Date(2027, 0, 6, 16, 30)).some((x) => x.formato === 'hora')).toBe(false);
  });
  it('dos motivos sobre el mismo platillo no se pisan', () => {
    const horas = horasDe(3, { 11: 8, 12: 12, 13: 10, 14: 6, 17: 6, 18: 12, 19: 10 });
    // Sea cual sea el favorito del día, la hora floja sigue saliendo con otro.
    for (const id of ['a', 'b', 'c', 'd', 'e']) {
      const s = senales({ horas, platillos: { [id]: { ultimo: MIE.toISOString(), total: 9, porDia: [0, 0, 0, 9, 0, 0, 0] } } });
      const ideas = ideasDeHoy(base(datos({ resenas: [{ texto: 'Todo riquísimo', quien: null }] }), s), MIE);
      expect(ideas.map((i) => i.formato)).toEqual(expect.arrayContaining(['hora', 'resena']));
      expect(ideas.some((i) => /cuando más te lo piden/.test(i.motivo) && i.pieza.ref === id)).toBe(true);
    }
  });
  it('no repite platillo y no propone los que no tienen foto', () => {
    const d = datos({ platillos: [plato('a', { nuevo: true, quedan: 3 }), plato('b', { foto: null, quedan: 1, nuevo: true })], resenas: [{ texto: 'Todo riquísimo', quien: null }] });
    const claves = ideasDeHoy(base(d, senales()), MIE).map((i) => i.pieza.clave);
    expect(new Set(claves).size).toBe(claves.length);
    expect(claves).not.toContain('platillo:b');
  });
  it('propone el cartel que mejor le ha funcionado, si no pide un dato', () => {
    const con = (m: string) => ideasDeHoy(base(datos(), null, m), MIE).some((i) => /más pedidos te trajo/.test(i.motivo));
    expect(con('cruce')).toBe(true);
    // Un general ya no sale en el panel, y «Lo que trae» pide una descripción que lo enumere.
    expect(con('rotulo')).toBe(false);
    expect(con('trae')).toBe(false);
    // Ya no se ofrece: aunque haya traído pedidos, no se propone.
    expect(con('recibo')).toBe(false);
    expect(con('quedan')).toBe(false);
  });
  it('dice cuándo se pidió por última vez solo si antes se pedía', () => {
    const s = (total: number) => senales({ platillos: { a: { ultimo: new Date(2026, 11, 28, 9).toISOString(), total, porDia: [0, 0, 0, 0, 0, 0, 0] } } });
    expect(ideasDeHoy(base(datos(), s(4)), MIE).some((i) => i.motivo === 'Hace 9 días que nadie lo pide.')).toBe(true);
    expect(ideasDeHoy(base(datos(), s(1)), MIE).some((i) => /nadie lo pide/.test(i.motivo))).toBe(false);
  });
});

describe('las ideas con cartel propio', () => {
  const PLATILLOS = [['a', 'Pizza Pepperoni'], ['b', 'Pizza Margarita'], ['c', 'Alitas BBQ'], ['d', 'Capuchino'], ['e', 'Flan']].map(([id, nombre], i) => plato(id, { nombre, lugar: i }));
  const de = (f: Date, x: Partial<DatosAtrae> = {}) => ideasDeHoy(base(datos({ platillos: PLATILLOS, ...x })), f);

  it('una fecha que se acerca trae su cartel y su fecha', () => {
    const [i] = de(new Date(2027, 4, 8, 9));
    expect(i).toMatchObject({ formato: 'fechas', fijo: true, respuestas: { fecha: 'madre' }, motivo: 'Pasado mañana es el Día de la Madre: que te aparten con tiempo.' });
    expect(de(new Date(2027, 0, 15, 9))[0]).toMatchObject({ formato: 'fechas', respuestas: { fecha: 'quincena' }, motivo: 'Hoy es quincena: hay con qué darse un gusto.' });
  });
  it('el viernes es para los que se piden al salir, no para un capuchino', () => {
    const v = de(new Date(2027, 0, 8, 9)).find((i) => /^Es viernes/.test(i.motivo))!;
    expect(v).toMatchObject({ formato: 'grito', motivo: 'Es viernes: dales una razón para salir.' });
    expect(['a', 'b', 'c']).toContain(v.pieza.ref);
    expect(de(MIE).some((i) => /^Es viernes/.test(i.motivo))).toBe(false);
    expect(de(new Date(2027, 0, 8, 9), { platillos: [plato('d', { nombre: 'Capuchino' })] }).some((i) => /^Es viernes/.test(i.motivo))).toBe(false);
  });
  it('parte la foto solo con otro de lo mismo y pone a escoger si hay cuatro', () => {
    const formatos = (platillos: PlatilloAtrae[]) => Array.from({ length: 5 }, (_, i) => de(new Date(2027, 0, 4 + i, 9), { platillos })).flat().map((i) => [i.formato, i.pieza.ref]);
    const todos = formatos(PLATILLOS);
    expect(todos.filter(([f]) => f === 'mitades').every(([, ref]) => ref === 'a' || ref === 'b')).toBe(true);
    expect(todos.some(([f]) => f === 'mitades')).toBe(true);
    expect(todos.some(([f]) => f === 'cual')).toBe(true);
    const pocos = formatos(PLATILLOS.slice(1, 4)).map(([f]) => f);
    expect(pocos).not.toContain('mitades');
    expect(pocos).not.toContain('cual');
  });
  it('la reseña sale con el platillo del que habla', () => {
    const con = (...textos: string[]) => de(MIE, { resenas: textos.map((texto) => ({ texto, quien: null })) }).find((i) => i.formato === 'resena');
    expect(con('Las alitas, de otro mundo')?.pieza.ref).toBe('c');
    expect(['a', 'b']).toContain(con('La mejor pizza que he probado')?.pieza.ref);
    // Si habla de algo que no tiene foto en la carta, va la que sigue.
    expect(con('El ceviche, buenísimo', 'Todo riquísimo')?.respuestas).toEqual({ resena: 'Todo riquísimo' });
    expect(con('El ceviche, buenísimo')).toBeUndefined();
  });
  it('en la semana a cada platillo le toca uno que le queda', () => {
    for (let i = 0; i < 60; i++) for (const { idea } of semanaDeIdeas(base(datos({ platillos: PLATILLOS })), new Date(2027, 0, 1 + i, 9))) {
      if (idea?.formato) expect(leQueda(idea.formato, tipoDePlatillo(idea.pieza.nombre)), `${idea.formato} con ${idea.pieza.nombre}`).toBe(true);
    }
  });
});

describe('la semana', () => {
  it('son siete días sin repetir platillo ni formato', () => {
    const s = semanaDeIdeas(base(datos()), MIE);
    expect(s).toHaveLength(7);
    const claves = s.map((d) => d.idea!.pieza.clave), formatos = s.map((d) => d.idea!.formato ?? d.idea!.pieza.tipo);
    expect(new Set(claves).size).toBe(7);
    expect(new Set(formatos).size).toBe(7);
    // Con dos platillos el cartel solo se repite cuando ya salieron los seis que no piden nada.
    const pocos = semanaDeIdeas(base(datos({ platillos: [plato('a'), plato('b')] })), MIE).filter((d) => d.idea?.formato).map((d) => d.idea!.formato);
    expect(new Set(pocos).size).toBe(Math.min(6, pocos.length));
  });
  it('«¿Qué es?» no sale solo: lo escoge el dueño', () => {
    for (let i = 0; i < 28; i++) {
      expect(semanaDeIdeas(base(datos()), new Date(2026, 11, 1 + i, 9)).some((d) => d.idea?.formato === 'quees')).toBe(false);
    }
  });
  it('no repite el motivo de la reseña ni el de una fecha', () => {
    const s = semanaDeIdeas(base(datos({ resenas: [{ texto: 'Todo riquísimo', quien: null }] }), senales()), new Date(2026, 11, 23, 9));
    const motivos = s.map((d) => d.idea!.motivo);
    expect(motivos.filter((m) => /cinco estrellas/.test(m)).length).toBeLessThanOrEqual(1);
    expect(motivos.filter((m) => /fin de año/.test(m)).every((m, i, a) => a.indexOf(m) === i)).toBe(true);
    expect(motivos.slice(1).some((m) => /^(Hoy|Mañana|Pasado)/.test(m))).toBe(false);
  });
  it('el día que cierra lo dice y no propone nada', () => {
    const semana = Object.fromEntries(['0', '2', '3', '4', '5', '6'].map((d) => [d, [['11:00', '21:00']]]));
    const s = semanaDeIdeas(base(datos({ horario: { semana, excepciones: null, zona: 'America/Guatemala' } as DatosAtrae['horario'] })), MIE);
    expect(s.filter((d) => d.cerrado).map((d) => d.fecha.getDay())).toEqual([1]);
  });
  it('lo que solo vale hoy no aparece mañana', () => {
    const d = datos({ platillos: datos().platillos.map((p) => (p.id === 'b' ? { ...p, quedan: 4 } : p)) });
    const s = semanaDeIdeas(base(d, senales()), MIE);
    expect(s.map((x) => x.idea?.formato === 'quedan')).toEqual([true, false, false, false, false, false, false]);
  });
});

describe('abrir una idea', () => {
  const pieza = { clave: 'platillo:a', tipo: 'platillo' as const, grupo: 'platillos' as const, nombre: 'Plato a', foto: '/a.webp', ref: 'a' };
  it('respeta lo que el dueño dejó, salvo que el motivo pida ese formato', () => {
    const idea = { pieza, formato: 'redondo' as const, motivo: '' };
    expect(edicionDeIdea(idea, undefined)).toEqual({ formato: 'redondo' });
    expect(edicionDeIdea(idea, { formato: 'loteria' })).toEqual({ formato: 'loteria' });
    expect(edicionDeIdea(idea, { titulo: 'La mía' })).toEqual({ titulo: 'La mía' });
    expect(edicionDeIdea(idea, { formato: 'hora', frases: { redondo: 'x' } })).toEqual({ formato: 'redondo', frases: { redondo: 'x' } });
    expect(edicionDeIdea({ ...idea, fijo: true }, { formato: 'loteria' })).toEqual({ formato: 'redondo' });
  });
  it('viaja en el enlace y vuelve igual', () => {
    const i = { pieza, formato: 'hora' as const, motivo: '', respuestas: { desde: 15, hasta: 17 } };
    const u = new URL(enlaceDeIdea(i), 'https://x');
    expect(u.searchParams.get('pieza')).toBe('platillo:a');
    expect(ideaDeLaUrl(Object.fromEntries(u.searchParams))).toEqual({ formato: 'hora', fijo: true, respuestas: { desde: 15, hasta: 17 } });
    const f = new URL(enlaceDeIdea({ pieza, formato: 'fechas', motivo: '', respuestas: { fecha: 'madre' } }), 'https://x');
    expect(ideaDeLaUrl(Object.fromEntries(f.searchParams))).toEqual({ formato: 'fechas', fijo: true, respuestas: { fecha: 'madre' } });
    expect(ideaDeLaUrl({ formato: 'fechas', fecha: 'inventada' })?.respuestas).toBeUndefined();
    expect(ideaDeLaUrl({ formato: 'nada' })).toBeNull();
    expect(ideaDeLaUrl({ formato: 'camioneta' })).toBeNull();
    expect(ideaDeLaUrl({ formato: 'hora', desde: '99', hasta: '17' })?.respuestas).toBeUndefined();
  });
});

describe('los avisos y los combos', () => {
  const partes = [{ id: 'a', nombre: 'Pizza' }, { id: 'b', nombre: 'Gaseosa' }];
  it('un combo recién puesto se propone con todo lo que trae', () => {
    const ideas = ideasDeHoy(base(datos({ platillos: [plato('a'), plato('b'), plato('z', { nombre: 'Combo Pizza', nuevo: true, partes })] })), MIE);
    expect(ideas.find((i) => i.pieza.ref === 'z')).toMatchObject({ formato: 'suma', fijo: true });
  });
  it('una fecha que se acerca se anuncia con un platillo, nunca con el premio ni con un aviso', () => {
    const d = datos({ premios: [{ id: 'r', titulo: 'Flan', puntos: 30, foto: '/r.webp' }], lealtad: { puntosPorMonto: 1, monto: 10, montoTexto: 'Q10', premio: { titulo: 'Flan', puntos: 30 }, bienvenida: 50, primerDoble: true } });
    // Del 26 al 31 de diciembre: cada día le toca de base una pieza distinta.
    for (let dia = 26; dia <= 31; dia++) for (const i of ideasDeHoy(base(d), new Date(2026, 11, dia, 9))) {
      if (/fin de año|año nuevo/i.test(i.motivo)) expect(i, `${dia}`).toMatchObject({ pieza: { tipo: 'platillo' }, formato: 'fechas' });
    }
  });
  it('si el cartel que más trajo es un aviso o un combo, no se le pone a cualquier platillo', () => {
    for (const mejor of ['letrero', 'suma']) {
      expect(ideasDeHoy(base(datos(), null, mejor), MIE).some((i) => i.formato === mejor)).toBe(false);
    }
  });
});
