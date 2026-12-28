/* ============================================================
   «EL COMBO»: LA SUMA DE LO QUE TRAE (auditoría 2026-12-25, etapa 3)
   ------------------------------------------------------------
   Reglas puras. El cartel dice qué trae, cuánto cuesta y, si se sabe,
   cuánto costaría por separado. El precio nunca vive solo en la imagen:
     · si el platillo ya es un combo, sale el de su carta;
     · si no, el dueño escoge con qué va y su precio, y el combo se crea en
       la carta (`lib/actions/combo-atrae.ts`) antes de poder compartirlo.
   ============================================================ */

import { enFrase, type PlatilloAtrae } from '@/lib/atrae-clientes';
import { conMoneda, nombreCorto, numeroDelPrecio, type RespuestasFormato } from '@/lib/formatos-atrae';
import { tipoDePlatillo } from '@/lib/frases-atrae';
import { grupoEsObligatorio } from '@/lib/menu/opciones';
import type { ProductOptionChoice, ProductOptionGroup } from '@/types';

/** Con cuántos platillos más se arma desde el cartel. */
export const MAX_ACOMPANAN = 2;
/** Los renglones que caben en la suma. */
const RENGLONES = 4;

/* ── De un platillo de la carta ───────────────────────────── */

/** Lo que trae un combo; undefined si no lo es. */
export function partesDe(options: readonly ProductOptionGroup[] | null | undefined): PlatilloAtrae['partes'] {
  const partes = (options ?? []).filter((g) => g.type === 'combo').flatMap((g) => g.choices ?? []).map((c) => ({ id: c.id, nombre: c.name }));
  return partes.length ? partes : undefined;
}

export interface ParteDelCombo { nombre: string; foto: string | null; precioTexto: string | null }

export interface ComboDelCartel {
  partes: ParteDelCombo[];
  /** El de la carta o el que escribió el dueño; vacío si todavía no lo pone. */
  precio: string;
  /** Lo que suman por separado («Q142»), si se sabe el precio de cada cosa. */
  suman: string;
  /** Lo mismo, para el cartel: vacío si el combo no sale más barato. */
  separado: string;
  /** El platillo de la carta que se cobra a ese precio; null = todavía no existe. */
  enCarta: { id: string; nombre: string } | null;
  /** Las fotos de lo que lo acompaña, si todas tienen: van lado a lado. */
  juntas: string[];
  /** La foto es la de lo primero que trae; si no, enseña el combo entero. */
  deLaPrimera: boolean;
}

/** Este platillo ya es un combo que se puede enseñar como suma. */
export const esCombo = (p: PlatilloAtrae | undefined): boolean => (p?.partes?.length ?? 0) >= 2;

const sinCombos = (todos: readonly PlatilloAtrae[], ref: string) => todos.filter((p) => p.id !== ref && !p.partes && (numeroDelPrecio(p.precioTexto) ?? 0) > 0);

/**
 * Con qué se puede juntar, lo más natural primero: con un plato, algo de
 * tomar; con un café, algo dulce. Un combo dentro de otro no.
 */
export function paraElCombo(todos: readonly PlatilloAtrae[], de: PlatilloAtrae): PlatilloAtrae[] {
  const tipo = (p: PlatilloAtrae) => tipoDePlatillo(p.nombre, p.categoria);
  const suyo = tipo(de);
  const va = (p: PlatilloAtrae) => {
    const t = tipo(p);
    if (suyo === 'cafe') return t === 'postre' || t === 'pan';
    if (suyo === 'bebida') return t !== 'bebida' && t !== 'cafe';
    return suyo === 'postre' || suyo === 'pan' ? t === 'cafe' : t === 'bebida';
  };
  const xs = sinCombos(todos, de.id);
  return [...xs.filter(va), ...xs.filter((p) => !va(p))];
}

/** ¿Se puede armar un combo con este platillo? Hace falta su precio y otro con que juntarlo. */
export const seArmaCombo = (todos: readonly PlatilloAtrae[], de: PlatilloAtrae): boolean =>
  !de.partes && (numeroDelPrecio(de.precioTexto) ?? 0) > 0 && sinCombos(todos, de.id).length > 0;

/**
 * Lo que lo acompaña: lo que escogió el dueño. Si no ha tocado nada, lo del
 * combo que ya armó con ese platillo y, si no hay, lo primero que le va.
 */
export function losQueVan(todos: readonly PlatilloAtrae[], de: PlatilloAtrae, con: readonly string[] | undefined): PlatilloAtrae[] {
  const xs = sinCombos(todos, de.id);
  const los = (ids: readonly string[]) => ids.flatMap((id) => xs.find((p) => p.id === id) ?? []);
  if (con) return los([...new Set(con)]).slice(0, MAX_ACOMPANAN);
  for (const c of todos) {
    if (c.partes?.[0]?.id !== de.id || c.partes.length > MAX_ACOMPANAN + 1) continue;
    const suyos = los(c.partes.slice(1).map((p) => p.id));
    if (suyos.length === c.partes.length - 1) return suyos;
  }
  return paraElCombo(todos, de).slice(0, 1);
}

/** Ese combo trae justo esos platillos, en cualquier orden. */
export const traeJusto = (partes: readonly { id: string }[] | undefined, ids: readonly string[]): boolean =>
  partes?.length === ids.length && ids.every((id) => partes.some((x) => x.id === id));

/** Lo que cuestan por separado, escrito como los demás precios; vacío si falta alguno. */
function suma(precios: readonly (string | null)[], comoEste: string): string {
  const ns = precios.map((t) => (t ? numeroDelPrecio(t) : null));
  return ns.length > 1 && ns.every((n) => n !== null && n > 0) ? conMoneda(comoEste, Math.round(ns.reduce<number>((a, b) => a + b!, 0) * 100) / 100) : '';
}

/** El nombre de un combo no es una de sus partes: «Combo familiar» no se suma, «Hamburguesa» sí. */
const NOMBRE_DE_COMBO = /\b(combo|paquete|promo|promoción|men[uú]|desayuno|almuerzo|cena|parrillada|bandeja|plato|picada|box|kit|para (dos|tres|cuatro|seis|compartir))\b/i;

/** Todo lo que el cartel necesita saber del combo de ese platillo. */
export function comboDe(todos: readonly PlatilloAtrae[], p: PlatilloAtrae, r: Pick<RespuestasFormato, 'con' | 'precioCombo'>): ComboDelCartel {
  const buscar = (id: string) => todos.find((x) => x.id === id);
  if (esCombo(p)) {
    const partes = p.partes!.map(({ id, nombre }): ParteDelCombo => { const x = buscar(id); return { nombre, foto: x?.foto ?? null, precioTexto: x?.precioTexto ?? null }; });
    const separado = suma(partes.map((x) => x.precioTexto), p.precioTexto);
    // Las que son platillos de la carta (`precioTexto`) se escogieron desde aquí: ya están todas.
    const solas = NOMBRE_DE_COMBO.test(p.nombre) || partes.some((x) => x.precioTexto || enFrase(x.nombre) === enFrase(p.nombre));
    return {
      partes: solas ? partes : [{ nombre: p.nombre, foto: p.foto, precioTexto: null }, ...partes],
      precio: p.precioTexto, suman: separado, separado: masBarato(p.precioTexto, separado) ? separado : '', enCarta: { id: p.id, nombre: p.nombre },
      // Si le pusieron su propia foto, esa enseña el combo entero.
      juntas: solas && partes[0].foto === p.foto ? fotosDe(partes) : [], deLaPrimera: !solas || partes[0].foto === p.foto,
    };
  }
  const con = losQueVan(todos, p, r.con), partes = [p, ...con];
  const hecho = con.length ? todos.find((x) => traeJusto(x.partes, partes.map((y) => y.id))) : undefined;
  const precio = hecho?.precioTexto ?? (r.precioCombo && r.precioCombo > 0 ? conMoneda(p.precioTexto, r.precioCombo) : '');
  const separado = suma(partes.map((x) => x.precioTexto), p.precioTexto);
  return {
    partes: partes.map((x) => ({ nombre: x.nombre, foto: x.foto, precioTexto: x.precioTexto })),
    precio, suman: separado, separado: !precio || masBarato(precio, separado) ? separado : '', enCarta: hecho ? { id: hecho.id, nombre: hecho.nombre } : null,
    juntas: fotosDe(partes), deLaPrimera: true,
  };
}

const masBarato = (precio: string, separado: string): boolean => (numeroDelPrecio(precio) ?? 0) < (numeroDelPrecio(separado) ?? 0);

/** Hasta tres fotos caben lado a lado; si a una le falta, sale solo la principal. */
const fotosDe = (partes: readonly { foto: string | null }[]): string[] =>
  partes.length <= MAX_ACOMPANAN + 1 && partes.every((x) => x.foto) ? partes.slice(1).map((x) => x.foto!) : [];

/** Los renglones de la suma: si trae más de los que caben, se dice cuántas cosas faltan. */
export function renglonesDelCombo(partes: readonly { nombre: string }[]): string[] {
  const ns = partes.map((p) => nombreCorto(p.nombre, 24));
  return ns.length <= RENGLONES ? ns : [...ns.slice(0, RENGLONES - 1), `y ${ns.length - RENGLONES + 1} cosas más`];
}

/** Qué falta para compartirlo; null = nada. */
export function faltaEnCombo(c: ComboDelCartel): string | null {
  if (c.enCarta) return null;
  if (c.partes.length < 2) return 'Elige con qué va.';
  if (!c.precio) return 'Escribe el precio del combo.';
  return c.separado && masBarato(c.precio, c.separado) ? null : 'El combo tiene que costar menos que por separado.';
}

/* ── Para crearlo en la carta ─────────────────────────────── */

export interface PlatilloParaCombo { id: string; name: string; options: readonly ProductOptionGroup[] | null }

/** «Pizza suprema, pan con ajo y gaseosa». */
export function listaDicha(nombres: readonly string[]): string {
  const [primero = '', ...resto] = nombres.map((n) => n.trim());
  const xs = [primero, ...resto.map(enFrase)];
  return xs.length < 2 ? primero : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;
}

/** «Combo Pizza suprema»; si ya hay otro con ese nombre, dice con qué va, y después lleva número. */
export function nombreDelCombo(nombres: readonly string[], usados: readonly string[]): string {
  const igual = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const libre = (n: string) => !usados.some((u) => igual(u, n));
  const base = `Combo ${nombres[0].trim()}`.slice(0, 100), conQue = `${base} con ${listaDicha(nombres.slice(1).map(enFrase))}`.slice(0, 116);
  if (libre(base)) return base;
  if (libre(conQue)) return conQue;
  let i = 2;
  while (!libre(`${conQue} ${i}`)) i++;
  return `${conQue} ${i}`;
}

/** Lo que cuesta escoger cada opción, contando desde la más barata: el precio del combo ya cubre esa. */
function desdeLaMasBarata(g: ProductOptionGroup): ProductOptionChoice[] {
  const de = (c: ProductOptionChoice) => Number(c.priceDelta) || 0, menor = Math.min(...g.choices.map(de));
  return g.choices
    .map((c) => ({ id: c.id, name: c.name, priceDelta: Math.round((de(c) - menor) * 100) / 100 }))
    .sort((a, b) => a.priceDelta - b.priceDelta || Number(b.id === g.defaultChoiceId) - Number(a.id === g.defaultChoiceId));
}

/**
 * Los grupos del combo. Cada parte lleva el id de su platillo, y así el
 * cartel sabe después que ese combo es este. Si una parte obliga a escoger
 * (el tamaño, el sabor), el combo también lo pregunta: sin eso la cocina no
 * sabría qué servir.
 */
export function opcionesDelCombo(partes: readonly PlatilloParaCombo[]): ProductOptionGroup[] {
  const aparte: ProductOptionGroup[] = [];
  const choices = partes.map((p): ProductOptionChoice => {
    const pide = (p.options ?? []).filter((g) => grupoEsObligatorio(g) && g.choices?.length);
    // Una sola pregunta de «elige uno» va dentro de su parte; las demás, como grupos del combo.
    const [dentro] = pide.filter((g) => g.type === 'single');
    for (const g of pide) {
      if (g === dentro) continue;
      const choices = g.type === 'single' ? desdeLaMasBarata(g) : g.choices;
      const { defaultChoiceId, ...resto } = g;
      // Marcada de entrada solo si no sube el precio: el del cartel es el que se ve al abrirlo.
      const marcada = choices.some((c) => c.id === defaultChoiceId && !c.priceDelta) ? { defaultChoiceId } : {};
      aparte.push({ ...resto, ...marcada, id: `${p.id.slice(0, 8)}-${g.id}`.slice(0, 60), name: `${g.name} · ${nombreCorto(p.name, 30)}`.slice(0, 60), choices });
    }
    return { id: p.id, name: p.name.trim().slice(0, 60), priceDelta: 0, ...(dentro ? { variants: desdeLaMasBarata(dentro).slice(0, 20) } : {}) };
  });
  return [{ id: 'combo', name: 'Incluye', type: 'combo' as const, choices }, ...aparte].slice(0, 10);
}
