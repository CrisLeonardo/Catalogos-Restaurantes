/* ============================================================
   QUÉ PUBLICAR HOY, Y POR QUÉ (plan 2026-12-23, etapa 3)
   ------------------------------------------------------------
   Reglas puras. La sugerencia deja de ser «hoy toca este»: llega con un
   motivo que el dueño reconoce («Ayer se acabó a las 2 p. m.», «De 3 a 5
   casi no te entran pedidos»). Todo sale de sus ventas de cuatro semanas,
   sus existencias, su horario y sus calificaciones (migración 221). Sin
   datos suficientes no se afirma nada: queda la sugerencia de siempre.
   ============================================================ */

import {
  catalogoDePiezas, hora12, horarioDelDia, piezaSugerida,
  type DatosAtrae, type Edicion, type Pieza, type PlatilloAtrae,
} from '@/lib/atrae-clientes';
import { esCombo } from '@/lib/combo-atrae';
import { esFecha, fechaCercana, fechaDeEsosDias, masDias, type FechaCerca } from '@/lib/fechas-atrae';
import { enElPanel } from '@/lib/formato-ids';
import {
  esDePlatillo, esDeSalir, esFormato, formatoDelDia, formatoPorId, formatosQueLeVan, horaCorta, leQueda, LISTOS, paraLaMitad, pideRespuesta, seOfrece,
  type FormatoId, type QuePlatillo, type RespuestasFormato,
} from '@/lib/formatos-atrae';
import { esDeAntojo, hablaDe, tipoDePlatillo } from '@/lib/frases-atrae';
import type { ProductOptionGroup } from '@/types';

/* ── Las señales ───────────────────────────────────────────── */

export interface SenalPlatillo {
  /** La última vez que se pidió (ISO). */
  ultimo: string | null;
  /** Unidades en cuatro semanas. */
  total: number;
  /** Unidades por día de la semana, de domingo a sábado. */
  porDia: number[];
}

export interface SenalesAtrae {
  /** Días con al menos un pedido en cuatro semanas. */
  dias: number;
  /** [día de la semana][hora] → pedidos. */
  horas: number[][];
  platillos: Record<string, SenalPlatillo>;
  /** Los que ayer vendieron la última porción, y a qué hora (0–23). */
  agotados: { id: string; hora: number }[];
}

const entero = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.max(0, Math.floor(x)) : 0);

/** Lo que responde la base, limpio; null si no tiene la forma esperada. */
export function leerSenales(x: unknown): SenalesAtrae | null {
  if (!x || typeof x !== 'object') return null;
  const o = x as { dias?: unknown; horas?: unknown; platillos?: unknown; agotados?: unknown };
  if (!Array.isArray(o.horas) || !Array.isArray(o.platillos)) return null;
  const horas = Array.from({ length: 7 }, () => new Array<number>(24).fill(0));
  for (const f of o.horas) {
    if (!Array.isArray(f)) continue;
    const [d, h, n] = f.map(entero);
    if (d < 7 && h < 24) horas[d][h] += n;
  }
  const platillos: Record<string, SenalPlatillo> = {};
  for (const p of o.platillos as { id?: unknown; ultimo?: unknown; total?: unknown; porDia?: unknown }[]) {
    if (typeof p?.id !== 'string') continue;
    const porDia = Array.isArray(p.porDia) && p.porDia.length === 7 ? p.porDia.map(entero) : new Array<number>(7).fill(0);
    platillos[p.id] = { ultimo: typeof p.ultimo === 'string' ? p.ultimo : null, total: entero(p.total), porDia };
  }
  const agotados = (Array.isArray(o.agotados) ? o.agotados as { id?: unknown; hora?: unknown }[] : [])
    .filter((a) => typeof a?.id === 'string' && typeof a.hora === 'number')
    .map((a) => ({ id: a.id as string, hora: entero(a.hora) }));
  return { dias: entero(o.dias), horas, platillos, agotados };
}

/** Con menos días de ventas que estos no se dice «casi nadie pide a esta hora». */
const DIAS_MINIMOS = 10;

/**
 * Dos horas seguidas en las que ese día casi no entra nadie, con el local
 * abierto: entre la primera y la última hora con ventas, y con menos de la
 * cuarta parte de lo que entra en una hora normal. null si no hay.
 */
export function horaFloja(s: SenalesAtrae, dia: number, abierto: (hora: number) => boolean): { desde: number; hasta: number } | null {
  if (s.dias < DIAS_MINIMOS) return null;
  const h = s.horas[dia] ?? [];
  const con = h.flatMap((n, i) => (n > 0 ? [i] : []));
  if (con.length < 3) return null;
  const primera = con[0], ultima = con[con.length - 1];
  const media = h.reduce((a, b) => a + b, 0) / (ultima - primera + 1);
  let mejor: { desde: number; n: number } | null = null;
  for (let i = primera + 1; i + 1 < ultima; i++) {
    const n = h[i] + h[i + 1];
    if (abierto(i) && abierto(i + 1) && n / 2 < media / 4 && (!mejor || n < mejor.n)) mejor = { desde: i, n };
  }
  return mejor ? { desde: mejor.desde, hasta: mejor.desde + 2 } : null;
}

/** El precio de estos platillos sale de sumar sus partes: una oferta sobre el precio base mentiría. */
export function precioSuma(options: readonly ProductOptionGroup[] | null | undefined): boolean {
  return (options ?? []).some((g) => g.type === 'combo' && g.choices?.some((c) => Number(c.priceDelta) || c.variants?.some((v) => Number(v.priceDelta))));
}

/* ── Las ideas ─────────────────────────────────────────────── */

export interface Idea {
  pieza: Pieza;
  /** null = el que le toca: cada premio y cada aviso tiene el suyo. */
  formato: FormatoId | null;
  /** El motivo pide justo ese formato («Quedan pocas»): gana aunque el dueño haya elegido otro. */
  fijo?: boolean;
  motivo: string;
  /** Lo que ya se sabe del dato que pide el formato. */
  respuestas?: RespuestasFormato;
  /** Le falta algo que solo sabe el dueño (el precio de la oferta): se termina en Atrae clientes. */
  porCompletar?: boolean;
}

const DIA = ['domingos', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábados'];

function diaDelAnio(f: Date): number {
  return Math.floor((Date.UTC(f.getFullYear(), f.getMonth(), f.getDate()) - Date.UTC(f.getFullYear(), 0, 0)) / 86_400_000);
}

function rotar<T>(xs: readonly T[], n: number): T[] {
  if (!xs.length) return [];
  const k = n % xs.length;
  return [...xs.slice(k), ...xs.slice(0, k)];
}

/** ¿Abre ese día? Sin horario puesto no se sabe, y se toma como que sí. */
export function abreElDia(d: DatosAtrae, f: Date): boolean {
  return !d.horario?.semana || horarioDelDia(d.horario, f) !== null;
}

function abiertoEn(d: DatosAtrae, f: Date): (hora: number) => boolean {
  const clave = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`;
  const tramos = d.horario?.excepciones?.[clave] ?? d.horario?.semana?.[String(f.getDay()) as '0'];
  if (!tramos) return () => true;
  return (h) => tramos.some(([a, c]) => {
    const de = Number(a.slice(0, 2)), hasta = Number(c.slice(0, 2));
    return hasta > de ? h >= de && h < hasta : h >= de || h < hasta;
  });
}

/** Lo que se sabe para decidir. */
interface Base {
  datos: DatosAtrae;
  senales: SenalesAtrae | null;
  /** El formato que más pedidos le trajo a este restaurante; null si aún no se sabe. */
  mejor: string | null;
}

const queEs = (p: PlatilloAtrae): QuePlatillo => ({ ref: p.id, nombre: p.nombre, categoria: p.categoria, trae: !!p.trae?.length });

/** Los platillos de los que se puede hacer un cartel. */
const conFoto = (d: DatosAtrae) => d.platillos.filter((p) => p.foto);

const tipoDe = (p: PlatilloAtrae) => tipoDePlatillo(p.nombre, p.categoria);

/** Hay otro del mismo tipo con quien partir la foto: una pizza y otra pizza, no una sopa y un pastel. */
function tieneOtraMitad(d: DatosAtrae, p: PlatilloAtrae): boolean {
  const otra = paraLaMitad(conFoto(d), p.id).find((x) => x.id !== p.id);
  return !!otra && tipoDe(p) !== 'general' && tipoDe(otra) === tipoDe(p);
}

/** Los cinco que más se piden, empezando cada día por otro. */
const populares = (d: DatosAtrae, n: number) => rotar([...conFoto(d)].sort((a, b) => (a.lugar ?? 99) - (b.lugar ?? 99)).slice(0, 5), n);

/** Lo que solo vale hoy: va primero, en este orden. */
function urgentes({ datos, senales }: Base, piezaDe: (p: PlatilloAtrae) => Pieza | undefined): Idea[] {
  const out: Idea[] = [];
  const poner = (p: PlatilloAtrae | undefined, i: Omit<Idea, 'pieza'>) => { const pieza = p && piezaDe(p); if (pieza) out.push({ pieza, ...i }); };
  const porId = new Map(conFoto(datos).map((p) => [p.id, p]));

  for (const a of senales?.agotados ?? []) {
    poner(porId.get(a.id), { formato: 'pelicula', fijo: true, motivo: `Ayer se acabó a las ${hora12(`${a.hora}:00`)} Avisa temprano que hoy sí hay.` });
  }
  const pocos = conFoto(datos).filter((p) => p.quedan && p.quedan <= 8).sort((a, b) => (a.lugar ?? 99) - (b.lugar ?? 99))[0];
  if (pocos?.quedan) {
    const n = pocos.quedan;
    poner(pocos, { formato: 'quedan', fijo: true, respuestas: { quedan: n }, motivo: `Tu inventario marca que ${n === 1 ? 'queda 1 porción' : `quedan ${n} porciones`}.` });
  }
  return out;
}

/** Lo que vale para un día cualquiera de la semana. `yaSalen` = los platillos que ya tienen otro motivo. */
function deEseDia({ datos, senales, mejor }: Base, piezaDe: (p: PlatilloAtrae) => Pieza | undefined, f: Date, ahora: Date, yaSalen: Set<string>): Idea[] {
  const out: Idea[] = [];
  const platos = conFoto(datos);
  const dow = f.getDay(), n = diaDelAnio(f);
  const poner = (p: PlatilloAtrae | undefined, i: Omit<Idea, 'pieza' | 'formato' | 'fijo'> & { formato?: FormatoId }) => {
    const pieza = p && piezaDe(p);
    if (!pieza) return;
    yaSalen.add(p.id);
    out.push({ pieza, ...i, formato: i.formato ?? formatoDelDia(queEs(p), f), fijo: !!i.formato });
  };
  // El motivo vale con cualquiera de los que más se piden: si uno ya sale por otra cosa, toca el que sigue.
  const popular = (corrido: number, sirve: (p: PlatilloAtrae) => boolean = () => true) => {
    const xs = populares(datos, n + corrido).filter(sirve);
    return xs.find((p) => !yaSalen.has(p.id)) ?? xs[0];
  };

  // El que se pide ese día más que ningún otro día.
  const favorito = platos
    .map((p) => ({ p, s: senales?.platillos[p.id] }))
    .filter(({ s }) => !!s && s.porDia[dow] >= 5 && s.porDia.every((x, i) => i === dow || x < s.porDia[dow]))
    .sort((a, b) => b.s!.porDia[dow] - a.s!.porDia[dow])[0]?.p;
  if (favorito) poner(favorito, { motivo: `Los ${DIA[dow]} es cuando más te lo piden.` });

  const floja = senales ? horaFloja(senales, dow, abiertoEn(datos, f)) : null;
  const esHoy = f.toDateString() === ahora.toDateString();
  if (floja && !(esHoy && ahora.getHours() >= floja.hasta - 1)) {
    poner(popular(0), {
      formato: 'hora', porCompletar: true, respuestas: { desde: floja.desde, hasta: floja.hasta },
      motivo: `Los ${DIA[dow]}, de ${horaCorta(floja.desde)} a ${horaCorta(floja.hasta)}, casi no te entran pedidos.`,
    });
  }

  // Lo que antes se pedía y dejó de pedirse.
  if (senales && senales.dias >= DIAS_MINIMOS) {
    const olvidados = platos.flatMap((p) => {
      const s = senales.platillos[p.id];
      const hace = s?.ultimo ? Math.floor((ahora.getTime() - Date.parse(s.ultimo)) / 86_400_000) : 0;
      return s && s.total >= 3 && hace >= 6 ? [{ p, hace }] : [];
    });
    const o = rotar(olvidados, n)[0];
    if (o) poner(o.p, { motivo: `Hace ${o.hace} días que nadie lo pide.` });
  }

  const nuevo = rotar(platos.filter((p) => p.nuevo), n)[0];
  // Un combo recién puesto sale con todo lo que trae.
  if (nuevo) poner(nuevo, { ...(esCombo(nuevo) ? { formato: 'suma' as const } : {}), motivo: 'Es nuevo en tu carta: que lo conozcan.' });

  // La reseña va con el platillo del que habla; si es de uno sin foto, sirve la siguiente.
  for (const resena of datos.resenas ?? []) {
    const habla = (p: PlatilloAtrae) => hablaDe(resena.texto, p.nombre, p.categoria), mejorQueHay = Math.max(-1, ...platos.map(habla));
    if (mejorQueHay < 0) continue;
    const suyos = platos.filter((p) => habla(p) === mejorQueHay);
    poner(popular(2, (p) => suyos.includes(p)) ?? suyos[0], { formato: 'resena', respuestas: { resena: resena.texto }, motivo: 'Un cliente te dejó cinco estrellas y esto escribió.' });
    break;
  }

  // El viernes, y el sábado si es hoy: el grito del cartel es el día.
  if (dow === 5 || (dow === 6 && esHoy)) {
    poner(popular(3, (p) => esDeSalir(tipoDe(p))), { formato: 'grito', motivo: `Es ${dow === 5 ? 'viernes' : 'sábado'}: dales una razón para salir.` });
  }

  if (esFormato(mejor) && esDePlatillo(mejor) && !formatoPorId(mejor).pide) {
    poner(popular(1, (p) => seOfrece(mejor, tipoDe(p)) && (mejor !== 'trae' || !!p.trae?.length)), { formato: mejor, motivo: `${formatoPorId(mejor).nombre} es el cartel que más pedidos te trajo.` });
  }
  return out;
}

/** Las que valen cualquier día y le dan aire a la semana: no todo es un platillo solo. */
function deVariar({ datos }: Base, piezaDe: (p: PlatilloAtrae) => Pieza | undefined, f: Date): Idea[] {
  const platos = populares(datos, diaDelAnio(f));
  const con = (p: PlatilloAtrae | undefined, formato: FormatoId, motivo: string): Idea[] => { const pieza = p && piezaDe(p); return pieza ? [{ pieza, formato, fijo: true, motivo }] : []; };
  return [
    ...con(platos.find((p) => tieneOtraMitad(datos, p)), 'mitades', 'Quien ve dos juntos se antoja de los dos.'),
    ...(conFoto(datos).length >= 4 ? con(platos[0], 'cual', 'Ponlos a escoger: te contestan con un número.') : []),
  ];
}

const porQueEste = (p: PlatilloAtrae | undefined): string =>
  p?.masPedido ? 'Es lo que más te piden esta semana.'
    : p?.nuevo ? 'Es nuevo en tu carta: que lo conozcan.'
      : p?.lugar != null ? 'Está entre lo que más te piden esta semana.' : 'Le toca salir a este platillo.';

/** La sugerencia de siempre, con el porqué que sí se sabe. */
function deSiempre(datos: DatosAtrae, piezas: readonly Pieza[], f: Date): Idea | null {
  const pieza = piezaSugerida(piezas, f);
  if (!pieza) return null;
  const p = datos.platillos.find((x) => x.id === pieza.ref);
  const motivo = pieza.tipo === 'platillo'
    ? porQueEste(p)
    : pieza.tipo === 'premio' ? 'Recuérdales que con sus puntos se lo llevan.'
      : pieza.tipo === 'bienvenida' ? 'Para quien todavía no te ha pedido.'
        : pieza.tipo === 'horario' ? 'Para que sepan a qué hora encontrarte.'
          : datos.enLinea ? 'Para que sepan que ya se pide en línea.' : 'Para que vean tu carta antes de venir.';
  return { pieza, formato: pieza.tipo === 'platillo' && pieza.foto ? formatoDelDia({ ref: pieza.ref ?? pieza.clave, nombre: pieza.nombre, categoria: pieza.categoria, trae: pieza.trae }, f) : null, motivo };
}

/**
 * Lo que el dueño dejó en esa pieza, con el formato de la idea. Si ya la
 * había puesto a su gusto se respeta, salvo que el motivo pida ese formato o
 * que el suyo necesite un dato de hoy que aquí no se tiene.
 */
export function edicionDeIdea(i: Idea, e: Edicion | undefined): Edicion | undefined {
  if (!i.formato) return e;
  if (!i.fijo && e) {
    if (e.formato === 'clasico') return e;
    if (e.formato ? !pideRespuesta(e.formato) : e.antetitulo || e.titulo || e.estilo || e.color || e.verPrecio === false || e.verPuntos === false) return e;
  }
  return { ...e, formato: i.formato };
}

/** El enlace de una idea a Atrae clientes: abre esa pieza en ese formato y con lo que ya se sabe. */
export function enlaceDeIdea(i: Idea): string {
  const q = new URLSearchParams({ pieza: i.pieza.clave });
  if (i.formato) q.set('formato', i.formato);
  if (i.respuestas?.desde !== undefined && i.respuestas.hasta !== undefined) { q.set('desde', String(i.respuestas.desde)); q.set('hasta', String(i.respuestas.hasta)); }
  if (i.respuestas?.fecha) q.set('fecha', i.respuestas.fecha);
  return `/admin/qr?${q}`;
}

export function ideaDeLaUrl(q: Record<string, string | string[] | undefined>): Pick<Idea, 'formato' | 'fijo' | 'respuestas'> | null {
  // Un enlace de antes puede traer uno que ya no sale en el panel.
  const formato = esFormato(q.formato) ? enElPanel(q.formato) : null;
  if (!formato) return null;
  const hora = (x: unknown) => (typeof x === 'string' && /^\d{1,2}$/.test(x) && Number(x) < 24 ? Number(x) : undefined);
  const desde = hora(q.desde), hasta = hora(q.hasta);
  const respuestas: RespuestasFormato = { ...(desde !== undefined && hasta !== undefined ? { desde, hasta } : {}), ...(esFecha(q.fecha) ? { fecha: q.fecha } : {}) };
  return { formato, fijo: true, respuestas: Object.keys(respuestas).length ? respuestas : undefined };
}

const claveDe = (i: Idea) => `${i.pieza.clave}|${i.formato ?? ''}`;

function sinRepetir(ideas: readonly Idea[]): Idea[] {
  const vistas = new Set<string>(), platos = new Set<string>();
  return ideas.filter((i) => {
    if (vistas.has(claveDe(i)) || platos.has(i.pieza.clave)) return false;
    vistas.add(claveDe(i));
    platos.add(i.pieza.clave);
    return true;
  });
}

/** Una fecha que se acerca no es otra pieza: es el motivo de la que toca, con el cartel de esa fecha si lleva foto. */
function deFecha(siempre: Idea, x: FechaCerca, f: Date, esHoy: boolean): Idea {
  const motivo = `${fechaCercana(f, esHoy)}: ${x.id === 'quincena' ? 'hay con qué darse un gusto.' : x.faltan ? 'que te aparten con tiempo.' : 'que se acuerden de ti.'}`;
  return siempre.formato ? { ...siempre, formato: 'fechas', fijo: true, respuestas: { fecha: x.id }, motivo } : { ...siempre, motivo };
}

function armar(base: Base, f: Date, ahora: Date): Idea[] {
  const piezas = catalogoDePiezas(base.datos, f);
  const porRef = new Map(piezas.filter((p) => p.tipo === 'platillo').map((p) => [p.ref, p]));
  const piezaDe = (p: PlatilloAtrae) => porRef.get(p.id);
  const esHoy = f.toDateString() === ahora.toDateString();
  const siempre = deSiempre(base.datos, piezas, f);
  const cerca = fechaDeEsosDias(f);
  // Si hoy toca el premio o un aviso, la fecha se anuncia con un platillo: el cartel del premio no habla de ella.
  const [popular] = populares(base.datos, diaDelAnio(f)), delPopular = popular && piezaDe(popular);
  const conPlato = !siempre?.formato && delPopular ? { pieza: delPopular, formato: formatoDelDia(queEs(popular), f), motivo: '' } : siempre;
  const porFecha = cerca && conPlato ? [deFecha(conPlato, cerca, f, esHoy)] : [];
  // Los motivos de cada día se turnan, para que no salga siempre el mismo primero.
  const deHoy = esHoy ? urgentes(base, piezaDe) : [];
  const yaSalen = new Set([...deHoy, ...porFecha].flatMap((i) => (i.pieza.tipo === 'platillo' && i.pieza.ref ? [i.pieza.ref] : [])));
  const delDia = deEseDia(base, piezaDe, f, ahora, yaSalen);
  // Lo que se sabe de sus ventas va antes que lo que vale cualquier día. La fecha que aún está lejos se turna con lo demás.
  const conRazon = cerca && cerca.faltan > 2 ? rotar([...porFecha, ...delDia], diaDelAnio(f)) : [...porFecha, ...rotar(delDia, diaDelAnio(f))];
  const deTurno = rotar([...(siempre ? [siempre] : []), ...deVariar(base, piezaDe, f)], diaDelAnio(f));
  // De respaldo, el resto de lo que más se pide: siempre hay otra idea.
  const resto = rotar(conFoto(base.datos).slice(0, 14), diaDelAnio(f)).flatMap((p): Idea[] => {
    const pieza = piezaDe(p);
    return pieza ? [{ pieza, formato: formatoDelDia(queEs(p), f), motivo: porQueEste(p) }] : [];
  });
  return sinRepetir([...deHoy, ...conRazon, ...deTurno, ...resto]);
}

/** Las de hoy, la primera primero. «Otra idea» pasa a la siguiente. */
export function ideasDeHoy(base: Base, ahora: Date): Idea[] {
  return armar(base, ahora, ahora).slice(0, 6);
}

/** Los formatos que le quedan bien a esa pieza, empezando por el que ya tenía; después, los demás que salen solos. */
function losQueLeVan(p: Pieza, desde: FormatoId, conMenu: boolean): FormatoId[] {
  const tipo = tipoDePlatillo(p.nombre, p.categoria), van = formatosQueLeVan(tipo, p.trae);
  // «Ya está» se arma solo si hay con qué, y «Lo que trae», si el platillo lo dice.
  const otros: FormatoId[] = [...(conMenu && !esDeAntojo(tipo) ? ['yaesta' as const] : []), ...LISTOS.filter((x) => (x !== 'trae' || p.trae) && leQueda(x, tipo))];
  return [...rotar(van, Math.max(0, van.indexOf(desde))), ...otros.filter((x) => !van.includes(x))];
}

export interface DiaDeSemana {
  fecha: Date;
  /** null = ese día no abre (o no hay nada que publicar). */
  idea: Idea | null;
  cerrado: boolean;
}

/** Los próximos siete días, sin repetir formato ni platillo mientras haya de dónde. */
export function semanaDeIdeas(base: Base, ahora: Date): DiaDeSemana[] {
  const formatos = new Set<string>(), piezas = new Set<string>(), motivos = new Set<string>();
  return Array.from({ length: 7 }, (_, i) => {
    const fecha = i ? masDias(ahora, i) : ahora;
    if (!abreElDia(base.datos, fecha)) return { fecha, idea: null, cerrado: true };
    const ideas = armar(base, fecha, ahora);
    // Ni el mismo platillo, ni el mismo motivo, ni otra vez el formato que un motivo pide.
    const nueva = (x: Idea) => !piezas.has(x.pieza.clave) && !(x.fijo && x.formato && formatos.has(x.formato));
    const elegida = (i === 0 ? ideas[0] : ideas.find((x) => nueva(x) && !motivos.has(x.motivo)) ?? ideas.find(nueva) ?? ideas.find((x) => !piezas.has(x.pieza.clave)) ?? ideas[0]) ?? null;
    // Si ese formato ya salió en la semana y el motivo no lo pide, toca uno de los que faltan.
    const libre = elegida?.formato && !elegida.fijo && formatos.has(elegida.formato)
      ? losQueLeVan(elegida.pieza, elegida.formato, base.datos.platillos.length >= 3).find((x) => !formatos.has(x)) : undefined;
    const idea = elegida && libre ? { ...elegida, formato: libre } : elegida;
    if (idea) { formatos.add(idea.formato ?? idea.pieza.tipo); piezas.add(idea.pieza.clave); motivos.add(idea.motivo); }
    return { fecha, idea, cerrado: false };
  });
}
