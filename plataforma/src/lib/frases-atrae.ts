/* ============================================================
   QUÉ PLATILLO ES Y QUÉ SE DICE DE ÉL (auditoría 2026-12-25, etapa 1)
   ------------------------------------------------------------
   Reglas puras. Un capuchino, un caldo y una pizza no se anuncian igual:
   de aquí salen el tipo de platillo (por su nombre y, si no alcanza, por
   su sección de la carta), la hora del día y las frases de cada cartel.

   Una frase habla del antojo, nunca de un dato: nada de ingredientes, de
   precios ni de promesas que Leogin no sepa. Todas se pueden cambiar.
   `\n` marca dónde cambia de renglón.
   ============================================================ */

import { paraBuscar } from '@/lib/atrae-clientes';

export type TipoPlatillo =
  | 'cafe' | 'desayuno' | 'sopa' | 'carne' | 'pizza' | 'marisco' | 'hamburguesa' | 'alitas' | 'antojito'
  | 'pasta' | 'ensalada' | 'asiatico' | 'postre' | 'pan' | 'bebida' | 'general';

/* ── Qué platillo es ──────────────────────────────────────── */

/* Gana la palabra que sale primero en el nombre: en español el platillo va
   delante («Pastel de café» es un postre, «Caldo de mariscos» es un caldo). */
const PALABRAS: readonly [Exclude<TipoPlatillo, 'general'>, RegExp][] = [
  ['cafe', /\b(cafe|cafes|cafecito|capuchino|capuccino|cappuccino|latte|espresso|expreso|americano|mocha|mocaccino|moka|macchiato|cortado|te|chai|infusion|chocolate caliente)\b/],
  ['desayuno', /\b(desayuno|desayunos|huevo|huevos|omelet|omelette|panqueque|panqueques|pancakes?|waffles?|avena|granola|chilaquiles)\b/],
  ['sopa', /\b(sopa|sopas|caldo|caldos|crema de|consome|pozole|ramen|kak ?ik|menudo|cocido|tapado)\b/],
  ['carne', /\b(puyazo|lomito|lomo|churrasco|parrillada|parrilladas|carne|carnes|bistec|steak|ribeye|rib eye|t-?bone|new york|asado|entrana|arrachera|chorizo|longaniza)\b/],
  ['pizza', /\b(pizza|pizzas|calzone|focaccia)\b/],
  ['marisco', /\b(ceviche|ceviches|camaron|camarones|marisco|mariscos|pescado|mojarra|robalo|tilapia|salmon|atun|concha|conchas|pulpo|langosta|coctel de)\b/],
  ['hamburguesa', /\b(hamburguesa|hamburguesas|burger|burgers|cheeseburger|sandwich|sandwiches|emparedado|club|hot ?dogs?|shuco|shucos|torta|tortas|panini|baguette|wrap|pan con(?! (?:ajo|mantequilla))|panes con(?! (?:ajo|mantequilla)))\b/],
  ['alitas', /\b(alita|alitas|wings?|costilla|costillas|ribs|tenders?|nuggets?|boneless|pollo (?:frito|dorado|broaster|crujiente|empanizado))\b/],
  ['antojito', /\b(taco|tacos|burrito|burritos|quesadilla|quesadillas|nacho|nachos|gringa|gringas|garnacha|garnachas|tostada|tostadas|enchilada|enchiladas|pupusa|pupusas|chuchito|chuchitos|tamal|tamales|tamalito|tamalitos|paches|dobladas|flautas|birria|papas|empanada|empanadas)\b/],
  ['pasta', /\b(pasta|pastas|espagueti|spaghetti|fettuccine|fetuccini|alfredo|lasana|lasagna|ravioles|ravioli|noquis|macarrones|carbonara|penne)\b/],
  ['ensalada', /\b(ensalada|ensaladas|bowl|bowls|poke|vegetariano|vegetariana|vegano|vegana)\b/],
  ['asiatico', /\b(sushi|rollo|rollos|rolls?|maki|nigiri|chao ?mein|chow ?mein|chaumin|arroz frito|wantan|wonton|dumplings?|gyozas?|teriyaki|pad thai)\b/],
  ['postre', /\b(postre|postres|helado|helados|pastel|pasteles|flan|churro|churros|crepa|crepas|crepe|crepes|brownie|cheesecake|pie|pays?|tiramisu|malteada|malteadas|milk ?shake|sundae|banana split|platanos? (?:en|con)|mole de platano|rellenitos?|tres leches|gelatina|cupcakes?|galletas?)\b/],
  ['pan', /\b(pan|panes|croissant|cuernito|champurradas?|donas?|donuts?|concha dulce|muffins?|pan dulce|cubilete|cubiletes|rol de canela|roles de canela)\b/],
  ['bebida', /\b(bebida|bebidas|limonada|naranjada|jugo|jugos|licuado|licuados|smoothies?|frapp?e|frappuccino|horchata|jamaica|tamarindo|agua|gaseosa|gaseosas|soda|coca|cerveza|cervezas|michelada|micheladas|cubetazo|margarita|mojito|coctel|cocteles|sangria|vino|vinos|batido|granizada|granizadas)\b/],
];

const FRIO = /\b(frapp?e|frappuccino|frio|fria|iced|helado|granizad[oa])\b/;
const SALADO = /\b(pollo|jamon|queso|champinones?|carne|salada|espinaca|camaron|camarones)\b/;
const DULCE = /\b(dulce|dulces|panaderia|pan|panes|pasteleria|pasteles|postres?|reposteria|tradicional|oriental|zacapaneca|de arroz)\b/;

function porPalabras(texto: string): TipoPlatillo | null {
  let mejor: { tipo: TipoPlatillo; en: number } | null = null;
  for (const [tipo, re] of PALABRAS) {
    const en = texto.search(re);
    if (en >= 0 && (!mejor || en < mejor.en)) mejor = { tipo, en };
  }
  return mejor?.tipo ?? null;
}

/** De qué tipo es un platillo. Sin una palabra que lo diga queda en «general»: sus frases le sirven a cualquiera. */
export function tipoDePlatillo(nombre: string, categoria?: string | null): TipoPlatillo {
  const n = paraBuscar(nombre), c = paraBuscar(categoria ?? '');
  const tipo = porPalabras(n);
  // Un café frío no «se arregla a las tres»: es una bebida.
  if (tipo === 'cafe' && FRIO.test(n)) return 'bebida';
  // Las crepas saladas no son postre.
  if (tipo === 'postre' && /\bcrep[ae]s?\b/.test(n) && SALADO.test(n)) return 'general';
  // Aquí la quesadilla también es pan dulce.
  if (tipo === 'antojito' && /\bquesadillas?\b/.test(n) && (DULCE.test(n) || DULCE.test(c))) return 'pan';
  return tipo ?? porPalabras(c) ?? 'general';
}

/**
 * De quién habla una reseña: 2 = nombra ese platillo, 1 = uno de los suyos
 * («la mejor hamburguesa» y un Doble Bacon), 0 = de ninguno («todo rico»),
 * -1 = de otro. Una que habla de la hamburguesa no va sobre la foto de la limonada.
 */
export function hablaDe(resena: string, nombre: string, categoria?: string | null): -1 | 0 | 1 | 2 {
  const dichas = new Set(paraBuscar(resena).split(/[^a-z0-9]+/));
  if (paraBuscar(nombre).split(/[^a-z0-9]+/).some((p) => p.length >= 5 && dichas.has(p))) return 2;
  const de = tipoDePlatillo(resena);
  return de === 'general' ? 0 : de === tipoDePlatillo(nombre, categoria) ? 1 : -1;
}

/** Lo que no es una comida completa: no lleva «Ya está el almuerzo». */
const DE_ANTOJO: ReadonlySet<TipoPlatillo> = new Set(['cafe', 'postre', 'pan', 'bebida']);
export const esDeAntojo = (t: TipoPlatillo): boolean => DE_ANTOJO.has(t);

/* ── A qué hora ───────────────────────────────────────────── */

export type Momento = 'manana' | 'mediodia' | 'tarde' | 'noche';

/** La parte del día; null si la fecha viene sin hora (los otros días de la semana llegan a medianoche en punto). */
export function momentoDe(f: Date | null | undefined): Momento | null {
  if (!f) return null;
  const h = f.getHours();
  if (h === 0 && f.getMinutes() === 0 && f.getSeconds() === 0 && f.getMilliseconds() === 0) return null;
  if (h >= 5 && h < 11) return 'manana';
  if (h >= 11 && h < 15) return 'mediodia';
  return h >= 15 && h < 18 ? 'tarde' : 'noche';
}

export type Comida = 'desayuno' | 'almuerzo' | 'cena' | 'refacción';

/** Qué comida anuncia el menú: manda el platillo y, si sirve para cualquiera, la hora. */
export function comidaDe(tipo: TipoPlatillo, momento: Momento | null): Comida {
  if (tipo === 'desayuno') return 'desayuno';
  if (esDeAntojo(tipo)) return 'refacción';
  return momento === 'tarde' || momento === 'noche' ? 'cena' : 'almuerzo';
}

const ARTICULO: Record<Comida, string> = { desayuno: 'el', almuerzo: 'el', cena: 'la', 'refacción': 'la' };
export const conArticulo = (c: Comida): string => `${ARTICULO[c]} ${c}`;

/* ── Las frases ───────────────────────────────────────────── */

/** Cómo entra la frase: alrededor del plato (dos renglones), de un grito (dos o tres palabras) o en tres renglones cortos. */
export type Corte = 'vuelta' | 'grito' | 'bocado';

/** Una frase, o la frase con las horas en que tiene sentido. */
type Frase = string | readonly [string, ...Momento[]];

const F: Record<TipoPlatillo, Record<Corte, readonly Frase[]>> = {
  cafe: {
    vuelta: ['Un cafecito\ny hablamos', ['Las tres de la tarde\nse arreglan así', 'mediodia', 'tarde'], ['Primero esto,\ndespués el mundo', 'manana'], 'La plática\nempieza con una taza'],
    grito: ['Un ratito', 'Huele a pausa', 'Otra taza'],
    bocado: ['Una taza\ny seguimos', 'Lo demás\npuede\nesperar', 'Siéntate\nun ratito'],
  },
  desayuno: {
    vuelta: ['Hoy no se desayuna\nde pie', 'El día empieza\ncon algo calientito', 'Cinco minutos más,\npero en la mesa'],
    grito: ['Buenos días', 'Ya amaneció', 'Hoy sí desayuno'],
    bocado: ['Buenos\ndías,\nhambre', 'Levantarse\nasí, sí', 'Primero\nesto'],
  },
  sopa: {
    vuelta: ['Para el frío, para la goma\ny porque sí', 'Hasta la última\ncucharada', 'Sóplale primero,\nplaticamos después'],
    grito: ['Hasta el fondo', 'Sóplale primero', 'Otra cucharada'],
    bocado: ['Sóplale\nprimero', 'Hasta\nel fondo', 'Cuchara\nen mano'],
  },
  carne: {
    vuelta: ['El domingo se hizo\npara esto', 'Primero se oye,\ndespués se come', 'Hoy se come\ncomo se debe'],
    grito: ['Ya huele', 'Con hambre', 'Sin prisa'],
    bocado: ['Ven con\nhambre\nde verdad', 'Primero\nse oye', 'Afila\nel cuchillo'],
  },
  pizza: {
    vuelta: ['La última rebanada\nse negocia', 'Nadie pide pizza\npara guardar', 'Se pide para dos,\nllegan cuatro'],
    grito: ['La última es mía', 'Sin cubiertos', 'Otra rebanada'],
    bocado: ['La última\nes mía', 'Sin\ncubiertos', 'Una más\ny ya'],
  },
  marisco: {
    vuelta: ['Sabe a playa,\nqueda a la vuelta', 'Con limón\ny sin prisa', 'Hoy el mar\nqueda cerca'],
    grito: ['Sabe a playa', 'Más limón', 'Con limón'],
    bocado: ['Sabe\na playa', 'Exprime\nel limón', 'Hoy toca\nmar'],
  },
  hamburguesa: {
    vuelta: ['Se come con las dos manos\ny sin hablar', 'Una mordida\ny se te pasa', 'Vas a necesitar\nservilletas'],
    grito: ['Con todo', 'A dos manos', 'Abre grande'],
    bocado: ['Se come\ncon las\ndos manos', 'Abre\ngrande', 'Con las\ndos manos\ny en paz'],
  },
  alitas: {
    vuelta: ['La primera por hambre,\nlas demás por gusto', 'Se vale mancharse\nlos dedos', 'La última\nse pelea'],
    grito: ['Trae servilletas', 'Con las manos', 'Una más'],
    bocado: ['La primera\nes por\nhambre', 'Trae\nservilletas', 'Se come\ncon las\nmanos'],
  },
  antojito: {
    vuelta: ['Nunca es solo uno,\nni lo intentes', 'La salsa aparte,\nel antojo no', 'Uno para la foto,\nlos demás para ti'],
    grito: ['Uno más', 'Otra orden', 'Con salsa'],
    bocado: ['Pide uno.\nVas a\nquerer dos', 'Uno más\ny ya', '¿Le pones\nsalsa?'],
  },
  pasta: {
    vuelta: ['El pan es para la salsa\nque queda', 'Una cuchara grande\ny ninguna prisa', ['Hoy se cena\ncon calma', 'tarde', 'noche']],
    grito: ['Con calma', 'Sin prisa', 'Repite'],
    bocado: ['El pan es\npara la\nsalsa', 'Con calma\ny tenedor', 'Repite y\nno digas\nnada'],
  },
  ensalada: {
    vuelta: ['Ligero,\npero con ganas', 'Lo fresco también\nes antojo', 'Comer bien\nno es comer triste'],
    grito: ['Con ganas', 'Algo fresco', 'Algo verde'],
    bocado: ['Fresco\ny con\nganas', 'Lo verde\ntambién\nantoja', 'Hoy algo\nfresco'],
  },
  asiatico: {
    vuelta: ['Palillos o tenedor,\ntú decides', 'Se pide para uno,\nse acaban dos', 'El antojo\nque no falla'],
    grito: ['Con palillos', 'Para compartir', 'Otra ronda'],
    bocado: ['¿Palillos\no tenedor?', 'Se pide\npara\ncompartir', 'Otro\nbocado'],
  },
  postre: {
    vuelta: ['Siempre queda\nun huequito', 'Primero el postre,\nluego vemos', 'Compartir\nes opcional'],
    grito: ['Algo dulce', 'Dos cucharas', 'Primero el postre'],
    bocado: ['Primero\nel postre', 'Pide dos\ncucharas', 'Queda un\nhuequito'],
  },
  pan: {
    vuelta: ['¿Con café\no con más café?', 'Uno para ahora,\notro para el camino', 'Huele a casa\ndesde la esquina'],
    grito: ['¿Con café?', 'Para remojar', 'Otro pedacito'],
    bocado: ['¿Con café\no con más\ncafé?', 'Uno para\nel camino', 'Otro\npedacito'],
  },
  bebida: {
    vuelta: ['La primera\nes por la sed', 'Para bajar el día\nde un trago', 'Una pausa\nque se toma'],
    grito: ['Qué sed', '¡Salud!', 'Otro trago'],
    bocado: ['Qué sed,\n¿no?', 'La primera\nes por\nla sed', 'Un trago\ny seguimos'],
  },
  general: {
    vuelta: ['Quien lo prueba,\nrepite', 'Se come con los ojos\nprimero', 'Se acaba antes\nque la plática'],
    grito: ['Hoy sí', 'Con hambre', 'Se antoja'],
    bocado: ['¿Ya hay\nhambre?', 'Una probada\ny repites', 'Hoy se\ncome bien'],
  },
};

export const TIPOS_DE_PLATILLO = Object.keys(F) as TipoPlatillo[];

/** Las frases listas de un corte para ese platillo, a esa hora; sin hora, solo las que valen siempre. */
export function frasesDe(tipo: TipoPlatillo, corte: Corte, momento: Momento | null = null): string[] {
  return F[tipo][corte].flatMap((x) => (typeof x === 'string' ? [x] : momento && x.slice(1).includes(momento) ? [x[0]] : []));
}

/* ── Partir en renglones ──────────────────────────────────── */

const NO_CIERRAN = new Set(['a', 'al', 'con', 'de', 'del', 'el', 'en', 'es', 'la', 'las', 'lo', 'los', 'no', 'o', 'para', 'por', 'que', 'se', 'sin', 'su', 'tu', 'un', 'una', 'y']);

/**
 * La frase en `n` renglones o menos. Si el dueño puso los saltos, se
 * respetan; si no, se reparte parejo, sin dejar un «de» colgando al final.
 */
export function renglones(frase: string, n: number): string[] {
  const puestos = frase.split('\n').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (puestos.length > 1) return puestos.length <= n ? puestos : [...puestos.slice(0, n - 1), puestos.slice(n - 1).join(' ')];
  const ps = (puestos[0] ?? '').split(' ').filter(Boolean);
  if (!ps.length) return [];
  let mejor: { ls: string[]; costo: number } | null = null;
  const probar = (desde: number, ls: string[]) => {
    if (desde === ps.length) {
      const costo = Math.max(...ls.map((l) => l.length)) + ls.slice(0, -1).reduce((s, l) => s + (NO_CIERRAN.has(paraBuscar(l.split(' ').at(-1)!)) ? 4 : /[,.;:?!]$/.test(l) ? -4 : 0), 0);
      if (!mejor || costo < mejor.costo) mejor = { ls, costo };
      return;
    }
    if (ls.length === n) return;
    for (let i = desde + 1; i <= ps.length; i++) probar(i, [...ls, ps.slice(desde, i).join(' ')]);
  };
  // Más de una docena de palabras no cabe en ningún cartel: se reparte lo primero.
  if (ps.length > 14) ps.length = 14;
  probar(0, []);
  return (mejor as { ls: string[] } | null)?.ls ?? [ps.join(' ')];
}

/** «Las tres de la tarde\nse arreglan así» → en un solo renglón, para leerla o citarla. */
export const enUnRenglon = (frase: string): string => frase.replace(/\s*\n\s*/g, ' ').trim();

/* ── El nombre ────────────────────────────────────────────── */

const CORTES = new Set(['a', 'al', 'con', 'de', 'del', 'en', 'sin', 'estilo', 'para', 'y']);

/**
 * El nombre que cabe en grande: entero si cabe y, si no, hasta la última
 * preposición que quepa («Caldo de res con verduras» → «Caldo de res»).
 * Nunca corta una palabra.
 */
export function nombreCorto(nombre: string, max = 20): string {
  const limpio = nombre.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim() || nombre.trim();
  if (limpio.length <= max) return limpio;
  const ps = limpio.split(' ');
  const cortes = ps.flatMap((p, i) => (i > 0 && CORTES.has(p.toLowerCase()) ? [i] : []));
  const corte = cortes.filter((i) => ps.slice(0, i).join(' ').length <= max).at(-1) ?? cortes[0];
  const cabeza = corte ? ps.slice(0, corte) : ps;
  // «Alitas BBQ 8 unidades» queda en «Alitas BBQ»: un número solo no dice nada.
  while (cabeza.length > 1 && (cabeza.join(' ').length > max || /^\d+$/.test(cabeza[cabeza.length - 1]))) cabeza.pop();
  return cabeza.join(' ');
}

const FEMENINAS = new Set(['carne', 'sal', 'miel', 'leche', 'nieve', 'coliflor', 'torre']);
const MASCULINAS = new Set(['agua']);

/** «Puyazo y lomito», pero «puyazo e hilachas»: lo que las une antes de esa palabra. */
export const yDe = (sigue: string): 'y' | 'e' => (/^h?[ií](?![aeoáéó])/i.test(sigue.trim()) ? 'e' : 'y');

/** El, La, Los o Las, por la primera palabra: para «LA PIZZA» de la lotería. */
export function articuloDe(nombre: string): 'El' | 'La' | 'Los' | 'Las' {
  const p = (nombre.trim().split(/\s+/)[0] ?? '').toLowerCase();
  if (MASCULINAS.has(p)) return 'El';
  if (FEMENINAS.has(p)) return 'La';
  if (/as$/.test(p) || /iones$/.test(p)) return 'Las';
  if (/s$/.test(p)) return 'Los';
  if (/(a|ión|dad)$/.test(p)) return 'La';
  return 'El';
}
