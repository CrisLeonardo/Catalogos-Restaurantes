/* ============================================================
   EL LOCAL QUE SE DIBUJA SOLO — geometría pura
   ------------------------------------------------------------
   Maqueta aprobada: docs/diseno/pedidos-restaurante-vivo (22-dic-2026).

   El dueño solo coloca cosas: mesas, cocina, barra, baños, entrada…
   (el mismo `FloorPlan` de siempre, en fracciones 0..1). De ahí sale
   el local visto desde arriba: las paredes rodean lo que hay, cada
   cuarto se pega a la pared que tiene cerca y se abre hacia el salón,
   la entrada abre el muro donde queda y en lo que sobra van ventanas.
   Nada de eso se guarda: se calcula cada vez.

   Unidades: el local mide siempre LOCAL_W (1000) de ancho y su FONDO
   se ajusta al hueco de la pantalla (`fondoDelLocal`), separando o
   juntando filas sin deformar los muebles. En una pantalla vertical el
   plano se gira 90° en el sentido del reloj —no se refleja: un espejo
   pondría la barra a la derecha cuando está a la izquierda—.

   Aquí no hay React ni DOM; lo pinta components/admin/salon/plano/.
   ============================================================ */

import type { FixtureKind, FloorFixture, FloorPlan } from '@/lib/theme/defaults';

export const LOCAL_W = 1000;
/** Grueso de la pared exterior. */
export const MURO = 10;
const FONDO_NORMAL = 820;
/** Aire entre una mesa y la pared. */
const AIRE = 40;
/** Medio hueco de la puerta de entrada. */
export const MEDIA_ENTRADA = 46;
/** Una mesa sin sillas anotadas se dibuja de cuatro. */
const SILLAS_NORMAL = 4;

export interface Limites { x0: number; y0: number; x1: number; y1: number }
export type Lado = 'top' | 'right' | 'bottom' | 'left';

export interface MesaMedida {
  n: number;
  cx: number;
  cy: number;
  sillas: number;
  /** De seis sillas en adelante la mesa es larga. */
  larga: boolean;
  /** Mesa cuadrada (el dueño la dibujó así) en vez de redonda. */
  cuadrada: boolean;
  /** Media anchura y media altura de la tapa, sin sillas. */
  a: number;
  b: number;
}

export interface PiezaMedida {
  id: string;
  kind: FixtureKind;
  label?: string;
  x: number; y: number; w: number; h: number;
}

export interface LocalMedido {
  mesas: MesaMedida[];
  piezas: PiezaMedida[];
  /** Radio de una mesa redonda. */
  radio: number;
  limites: Limites;
  /** Distancia entre las dos mesas más juntas (Infinity con una sola). */
  separacion: number;
}

const HORIZONTAL: Lado[] = ['top', 'bottom'];
const esHorizontal = (s: Lado) => HORIZONTAL.includes(s);

/** Terrazas, patios y azoteas van sin paredes: tablas y baranda. */
export function esAlAire(nombre: string | null | undefined): boolean {
  return /terraza|patio|jard[ií]n|azotea|rooftop|aire libre/i.test(nombre ?? '');
}

/** De cuántas sillas se dibuja. El dueño puede anotar 20: se dibujan 12. */
const sillasDe = (n: number | undefined) => Math.max(1, Math.min(12, Math.round(n || SILLAS_NORMAL)));

/** Media anchura × media altura de la tapa de una mesa. */
export function medidasDeMesa(sillas: number, radio: number, parada: boolean): { a: number; b: number } {
  if (sillas < 6) return { a: radio, b: radio };
  const porLado = Math.floor((sillas - 2) / 2);
  const largo = radio * (porLado >= 5 ? 2.6 : porLado >= 4 ? 2.2 : porLado >= 3 ? 1.75 : 1.45);
  const ancho = radio * 0.95;
  return parada ? { a: ancho, b: largo } : { a: largo, b: ancho };
}

/** Coloca mesas y piezas en unidades del dibujo y calcula por dónde van las paredes. */
export function medirLocal(plano: FloorPlan, nivel: string, girado: boolean, fondo = FONDO_NORMAL): LocalMedido {
  const punto = (p: { x: number; y: number }) => (girado
    ? { cx: (1 - p.y) * fondo, cy: p.x * LOCAL_W }
    : { cx: p.x * LOCAL_W, cy: p.y * fondo });

  const puestas = plano.tables.filter((t) => t.level === nivel).map((t) => ({ t, ...punto(t) }));
  let separacion = Infinity;
  puestas.forEach((p, i) => puestas.slice(i + 1).forEach((q) => {
    separacion = Math.min(separacion, Math.hypot(p.cx - q.cx, p.cy - q.cy));
  }));
  // Las mesas se achican solo si están muy juntas; nunca crecen de más.
  const radio = Math.max(30, Math.min(40, separacion * 0.24));

  const mesas: MesaMedida[] = puestas.map(({ t, cx, cy }) => {
    const sillas = sillasDe(t.seats);
    return {
      n: t.n, cx, cy, sillas,
      larga: sillas >= 6,
      cuadrada: t.shape === 'square',
      ...medidasDeMesa(sillas, radio, girado),
    };
  });

  const piezas: PiezaMedida[] = (plano.fixtures ?? []).filter((f) => f.level === nivel).map((f) => {
    const { cx, cy } = punto(f);
    const w = girado ? f.h * fondo : f.w * LOCAL_W;
    const h = girado ? f.w * LOCAL_W : f.h * fondo;
    return { id: f.id, kind: f.kind, label: f.label, x: cx - w / 2, y: cy - h / 2, w, h };
  });

  const L: Limites = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  const une = (x0: number, y0: number, x1: number, y1: number) => {
    L.x0 = Math.min(L.x0, x0); L.y0 = Math.min(L.y0, y0);
    L.x1 = Math.max(L.x1, x1); L.y1 = Math.max(L.y1, y1);
  };
  // Debajo de cada mesa va lo que le pasa: por eso el margen de abajo es mayor.
  for (const m of mesas) une(m.cx - m.a - AIRE, m.cy - m.b - AIRE, m.cx + m.a + AIRE, m.cy + m.b + AIRE + 18);
  for (const p of piezas) {
    if (p.kind === 'entrance') continue; // la entrada va EN la pared: no la empuja
    const aire = p.kind === 'kitchen' || p.kind === 'restroom' || p.kind === 'bar' ? 0 : 16;
    une(p.x - aire, p.y - aire, p.x + p.w + aire, p.y + p.h + aire);
  }
  if (L.x0 > L.x1) {
    const p = piezas[0];
    const cx = p ? p.x + p.w / 2 : (girado ? fondo : LOCAL_W) / 2;
    const cy = p ? p.y + p.h / 2 : (girado ? LOCAL_W : fondo) / 2;
    une(cx - 160, cy - 110, cx + 160, cy + 110);
  }
  return { mesas, piezas, radio, limites: L, separacion };
}

/** Margen del dibujo alrededor de las paredes (abajo cabe el tapete de la entrada). */
const MARGEN = 14;
const MARGEN_ABAJO = 28;

/** El rectángulo que se enseña del local. */
export function encuadreDelLocal(l: Limites): { x: number; y: number; w: number; h: number } {
  return { x: l.x0 - MARGEN, y: l.y0 - MARGEN, w: l.x1 - l.x0 + 2 * MARGEN, h: l.y1 - l.y0 + MARGEN + MARGEN_ABAJO };
}

/**
 * Qué tan hondo se dibuja el local para que llene el hueco que hay.
 * Separa o junta filas; los muebles conservan su tamaño.
 */
export function fondoDelLocal(plano: FloorPlan, nivel: string, girado: boolean, aspecto: number): number {
  let mejor = FONDO_NORMAL;
  let falta = Infinity;
  for (let h = 600; h <= 1100; h += 20) {
    const e = encuadreDelLocal(medirLocal(plano, nivel, girado, h).limites);
    const f = Math.abs(Math.log(e.w / e.h / aspecto));
    if (f < falta - 0.001) { falta = f; mejor = h; }
  }
  return mejor;
}

/** ¿El plano se ve más grande girado en este hueco? Solo se gira si gana de verdad. */
export function convieneGirar(plano: FloorPlan, nivel: string, ancho: number, alto: number): boolean {
  const escala = (girado: boolean) => {
    const e = encuadreDelLocal(medirLocal(plano, nivel, girado, fondoDelLocal(plano, nivel, girado, ancho / alto)).limites);
    return Math.min(ancho / e.w, alto / e.h);
  };
  return escala(true) > escala(false) * 1.15;
}

/* ── Cuartos, entradas y ventanas ─────────────────────────── */

export interface CuartoTrazado {
  pieza: PiezaMedida;
  /** Lleva el dibujo (dibujado con la espalda arriba) a su sitio y su giro. */
  transform: string;
  /** Largo a lo largo de la pared y fondo hacia el salón. */
  largo: number;
  fondo: number;
  /** Contra qué lado del dibujo quedó una pared exterior. */
  pared: boolean;
  ini: boolean;
  fin: boolean;
  /** Hacia dónde da la espalda. */
  atras: Lado;
}

export interface EntradaTrazada { id: string; transform: string; lado: Lado; centro: number }
export interface VentanaTrazada { lado: Lado; centro: number; medio: number; fija: number }

export interface LocalTrazado {
  cuartos: CuartoTrazado[];
  entradas: EntradaTrazada[];
  ventanas: VentanaTrazada[];
}

/** Hasta dónde un cuarto se considera «pegado» a la pared. */
const CERCA = 46;
const SE_PEGAN: FixtureKind[] = ['kitchen', 'restroom', 'bar'];

const n1 = (v: number) => Math.round(v * 10) / 10;

/** De lo colocado a las paredes: cuartos pegados, puerta abierta y ventanas. */
export function trazarLocal(local: Pick<LocalMedido, 'piezas'>, l: Limites, alAire: boolean): LocalTrazado {
  const { x0, y0, x1, y1 } = l;
  /** Tramos de cada pared que ya tienen algo: ahí no caben ventanas. */
  const ocupado: Record<Lado, [number, number][]> = { top: [], right: [], bottom: [], left: [] };
  const distancias = (p: PiezaMedida): Record<Lado, number> => ({
    top: p.y - y0, right: x1 - p.x - p.w, bottom: y1 - p.y - p.h, left: p.x - x0,
  });

  const cuartos = local.piezas.filter((p) => p.kind !== 'entrance').map((p0): CuartoTrazado => {
    const p = { ...p0 };
    const c = distancias(p);
    const toca: Partial<Record<Lado, true>> = {};
    if (!alAire && SE_PEGAN.includes(p.kind)) {
      for (const s of ['top', 'left', 'bottom', 'right'] as Lado[]) {
        if (c[s] >= CERCA) continue;
        toca[s] = true;
        if (s === 'top') { p.h += p.y - y0; p.y = y0; }
        if (s === 'left') { p.w += p.x - x0; p.x = x0; }
        if (s === 'bottom') p.h = y1 - p.y;
        if (s === 'right') p.w = x1 - p.x;
      }
    }
    const acostada = p.w >= p.h;
    const orden: Lado[] = acostada ? ['top', 'bottom', 'left', 'right'] : ['right', 'left', 'top', 'bottom'];
    // La espalda va a la pared que toca a lo largo; si no toca ninguna, a la más cercana.
    const atras = orden.find((s) => toca[s] && esHorizontal(s) === acostada)
      ?? (acostada ? 'top' : c.right <= c.left ? 'right' : 'left');
    for (const s of Object.keys(toca) as Lado[]) {
      ocupado[s].push(esHorizontal(s) ? [p.x, p.x + p.w] : [p.y, p.y + p.h]);
    }
    const [ini, fin] = ({
      top: ['left', 'right'], right: ['top', 'bottom'], bottom: ['right', 'left'], left: ['bottom', 'top'],
    } as Record<Lado, [Lado, Lado]>)[atras];
    const transform = {
      top: `translate(${n1(p.x)} ${n1(p.y)})`,
      right: `translate(${n1(p.x + p.w)} ${n1(p.y)}) rotate(90)`,
      bottom: `translate(${n1(p.x + p.w)} ${n1(p.y + p.h)}) rotate(180)`,
      left: `translate(${n1(p.x)} ${n1(p.y + p.h)}) rotate(-90)`,
    }[atras];
    return {
      pieza: p, transform, atras,
      largo: esHorizontal(atras) ? p.w : p.h,
      fondo: esHorizontal(atras) ? p.h : p.w,
      pared: !!toca[atras], ini: !!toca[ini], fin: !!toca[fin],
    };
  });

  const entradas = (alAire ? [] : local.piezas.filter((p) => p.kind === 'entrance')).map((p): EntradaTrazada => {
    const c = distancias(p);
    const lado = (Object.keys(c) as Lado[]).sort((a, b) => c[a] - c[b])[0];
    const h = esHorizontal(lado);
    const m = MEDIA_ENTRADA;
    const [de, a] = h ? [x0, x1] : [y0, y1];
    const medio = h ? p.x + p.w / 2 : p.y + p.h / 2;
    const centro = Math.max(de + m + 8, Math.min(a - m - 8, medio));
    ocupado[lado].push([centro - m - 14, centro + m + 14]);
    const g = MURO / 2;
    const transform = {
      bottom: `translate(${n1(centro)} ${n1(y1 + g)})`,
      top: `translate(${n1(centro)} ${n1(y0 - g)}) rotate(180)`,
      right: `translate(${n1(x1 + g)} ${n1(centro)}) rotate(-90)`,
      left: `translate(${n1(x0 - g)} ${n1(centro)}) rotate(90)`,
    }[lado];
    return { id: p.id, transform, lado, centro };
  });

  const ventanas: VentanaTrazada[] = [];
  if (!alAire) {
    for (const lado of ['top', 'right', 'bottom', 'left'] as Lado[]) {
      const h = esHorizontal(lado);
      const [de, a] = h ? [x0, x1] : [y0, y1];
      const g = MURO / 2;
      const fija = lado === 'top' ? y0 - g : lado === 'bottom' ? y1 + g : lado === 'left' ? x0 - g : x1 + g;
      let desde = de + 14;
      const libres: [number, number][] = [];
      for (const [u, v] of [...ocupado[lado].sort((p, q) => p[0] - q[0]), [a - 14, a] as [number, number]]) {
        if (u - desde > 120) libres.push([desde, u]);
        desde = Math.max(desde, v + 14);
      }
      for (const [u, v] of libres) {
        const cuantas = Math.max(1, Math.floor((v - u) / 170));
        const paso = (v - u) / cuantas;
        for (let k = 0; k < cuantas; k++) {
          ventanas.push({ lado, fija, centro: u + paso * (k + 0.5), medio: Math.min(52, paso * 0.34) });
        }
      }
    }
  }
  return { cuartos, entradas, ventanas };
}

/* ── Sin plano dibujado ───────────────────────────────────── */

/** El nivel que se inventa cuando el dueño no ha acomodado nada. */
export const NIVEL_AUTOMATICO = 'salon';

/**
 * Un salón ordenado en filas para quien todavía no acomodó el suyo:
 * las mismas mesas, en su orden, con más columnas que filas.
 */
export function planoAutomatico(numeros: number[], nombre = 'Salón'): FloorPlan {
  const total = Math.max(1, numeros.length);
  const cols = Math.max(1, Math.min(8, Math.ceil(Math.sqrt(total * 1.6))));
  const filas = Math.ceil(total / cols);
  // Mesas ni pegadas ni perdidas: el paso no pasa de un cuarto del local.
  const pasoX = Math.min(0.24, 0.9 / cols);
  const pasoY = Math.min(0.28, 0.9 / filas);
  return {
    enabled: true,
    levels: [{ id: NIVEL_AUTOMATICO, name: nombre }],
    fixtures: [],
    tables: numeros.map((n, i) => ({
      n,
      level: NIVEL_AUTOMATICO,
      x: 0.5 + ((i % cols) - (cols - 1) / 2) * pasoX,
      y: 0.5 + (Math.floor(i / cols) - (filas - 1) / 2) * pasoY,
      shape: 'circle' as const,
    })),
  };
}

/* ── Acomodar ─────────────────────────────────────────────── */

/** Tamaño con que nace cada pieza y dónde suele ir. */
export const PIEZA_NUEVA: Record<FixtureKind, { w: number; h: number; x: number; y: number }> = {
  kitchen:   { w: 0.34, h: 0.22, x: 0.18, y: 0.13 },
  bar:       { w: 0.30, h: 0.13, x: 0.56, y: 0.10 },
  reception: { w: 0.11, h: 0.07, x: 0.24, y: 0.92 },
  cashier:   { w: 0.11, h: 0.07, x: 0.08, y: 0.92 },
  restroom:  { w: 0.16, h: 0.12, x: 0.91, y: 0.09 },
  entrance:  { w: 0.12, h: 0.08, x: 0.42, y: 0.98 },
  wall:      { w: 0.24, h: 0.014, x: 0.50, y: 0.58 },
};

const acotar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const c2 = (v: number) => Math.round(v * 1000) / 1000;

/** Un lugar con aire para una mesa nueva en ese nivel. */
export function lugarParaMesa(plano: FloorPlan, nivel: string): { x: number; y: number } {
  const mesas = plano.tables.filter((t) => t.level === nivel);
  const piezas = (plano.fixtures ?? []).filter((f) => f.level === nivel);
  const cabe = (x: number, y: number) => mesas.every((t) => Math.hypot((t.x - x) * 1.2, t.y - y) > 0.19)
    && piezas.every((f) => Math.abs(f.x - x) > f.w / 2 + 0.075 || Math.abs(f.y - y) > f.h / 2 + 0.1);
  for (const y of [0.47, 0.7, 0.92, 0.24, 0.12]) {
    for (const x of [0.09, 0.26, 0.43, 0.6, 0.76, 0.92]) if (cabe(x, y)) return { x, y };
  }
  // Sin fila libre: el punto con más aire alrededor.
  let mejor = { x: 0.5, y: 0.5 };
  let aire = -Infinity;
  for (let y = 0.1; y < 0.95; y += 0.03) {
    for (let x = 0.06; x < 0.95; x += 0.03) {
      const d = Math.min(
        1,
        ...mesas.map((t) => Math.hypot((t.x - x) * 1.1, t.y - y) - 0.07),
        ...piezas.map((f) => Math.hypot(
          Math.max(0, Math.abs(f.x - x) - f.w / 2) * 1.1,
          Math.max(0, Math.abs(f.y - y) - f.h / 2),
        )),
      );
      if (d > aire) { aire = d; mejor = { x: c2(x), y: c2(y) }; }
    }
  }
  return mejor;
}

/** Una pieza nueva donde suele ir; la segunda del mismo tipo, un poco al lado. */
export function piezaNueva(plano: FloorPlan, nivel: string, kind: FixtureKind, id: string): FloorFixture {
  const { w, h, x, y } = PIEZA_NUEVA[kind];
  const ya = (plano.fixtures ?? []).filter((f) => f.kind === kind && f.level === nivel).length;
  return { id, level: nivel, kind, w, h, y, x: c2(Math.min(0.9, x + ya * 0.12)) };
}

/** Las mesas casi en fila quedan en fila (y las casi en columna, en columna). */
export function alinearMesas(plano: FloorPlan, nivel: string): FloorPlan {
  const tables = plano.tables.map((t) => ({ ...t }));
  const aqui = tables.filter((t) => t.level === nivel);
  const juntar = (eje: 'x' | 'y', tolerancia: number) => {
    const orden = [...aqui].sort((a, b) => a[eje] - b[eje]);
    let grupo: typeof aqui = [];
    const cerrar = () => {
      if (!grupo.length) return;
      const media = Math.round((grupo.reduce((s, t) => s + t[eje], 0) / grupo.length) * 100) / 100;
      for (const t of grupo) t[eje] = media;
      grupo = [];
    };
    for (const t of orden) {
      if (grupo.length && t[eje] - grupo[0][eje] > tolerancia) cerrar();
      grupo.push(t);
    }
    cerrar();
  };
  juntar('x', 0.07);
  juntar('y', 0.09);
  /* Dos mesas muy juntas pueden caer en el mismo punto: la segunda vuelve
     a donde estaba. Una mesa tapada por otra no se puede tocar. */
  aqui.forEach((t, i) => {
    if (aqui.slice(0, i).some((o) => Math.hypot(o.x - t.x, o.y - t.y) < 0.06)) {
      const antes = plano.tables.find((o) => o.n === t.n)!;
      t.x = antes.x; t.y = antes.y;
    }
  });
  return { ...plano, tables };
}

/** Un paso más grande (+1) o más chica (−1). El muro solo cambia de largo. */
export function cambiarTamano(f: FloorFixture, paso: 1 | -1): FloorFixture {
  const e = 1 + 0.12 * paso;
  if (f.kind === 'wall') {
    return f.w * LOCAL_W >= f.h * FONDO_NORMAL
      ? { ...f, w: c2(acotar(f.w * e, 0.06, 0.95)) }
      : { ...f, h: c2(acotar(f.h * e, 0.06, 0.95)) };
  }
  return { ...f, w: c2(acotar(f.w * e, 0.08, 0.7)), h: c2(acotar(f.h * (1 + 0.07 * paso), 0.06, 0.6)) };
}

/** Gira la pieza un cuarto de vuelta sin cambiarle el tamaño real. */
export function girarPieza(f: FloorFixture): FloorFixture {
  return {
    ...f,
    w: c2(acotar((f.h * FONDO_NORMAL) / LOCAL_W, 0.01, 0.95)),
    h: c2(acotar((f.w * LOCAL_W) / FONDO_NORMAL, 0.01, 0.95)),
  };
}

/** Lleva un punto del dibujo de vuelta a las fracciones que se guardan. */
export function puntoGuardado(x: number, y: number, girado: boolean, fondo: number): { x: number; y: number } {
  const p = girado ? { x: y / LOCAL_W, y: 1 - x / fondo } : { x: x / LOCAL_W, y: y / fondo };
  return { x: c2(acotar(p.x, 0.04, 0.96)), y: c2(acotar(p.y, 0.05, 0.98)) };
}
