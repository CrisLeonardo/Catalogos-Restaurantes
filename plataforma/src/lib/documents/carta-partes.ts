/* ============================================================
   LAS PARTES DE UN CARTEL HECHO CON SU CARTA (SOLO CLIENTE)
   ------------------------------------------------------------
   Lo que comparten los de un platillo, un premio y la primera vez
   (`carta-art.ts`) con los que llevan un dato del dueño (`dato-art.ts`): cómo
   entra cada cosa, el pie con su precio, el velo sobre la foto y el logo
   donde no hay lugar a lo ancho.
   ============================================================ */

import type { DatosAviso } from '@/lib/avisos-atrae';
import {
  baseEn, bloque, cerca, enMovimiento, firmaEn, lleno, logoEn, mide, pon, renglones,
  type Bloque, type EscenaDeCarta, type Titular,
} from '@/lib/documents/carta-pincel';
import { ALTO, ANCHO, L, plato, salida, tamano, tramo, type C, type Letra, type Lienzo, type Marco } from '@/lib/documents/formatos-pincel';
import { tonoDe } from '@/lib/documents/foto-luz';
import { conAlfa, type Tinta } from '@/lib/en-linea-atrae';

/** Lo que dice ese aviso; null si le llegan los datos de otro. */
export const dice = <K extends DatosAviso['id']>({ d }: Lienzo, id: K): Extract<DatosAviso, { id: K }> | null =>
  (d.aviso?.id === id ? d.aviso as Extract<DatosAviso, { id: K }> : null);

/** Entra entre los segundos `a` y `b`, desde `dy` más abajo. */
export function llega(s: EscenaDeCarta, a: number, b: number, dy: number, pinta: () => void) {
  const p = enMovimiento(s) ? tramo(s.t, a, b) : 1;
  if (!p) return;
  s.c.save();
  if (p < 1) { s.c.globalAlpha = p; s.c.translate(0, dy * (1 - salida(p))); }
  pinta();
  s.c.restore();
}

/** Un titular, un renglón tras otro. */
export function llegaTitular(s: EscenaDeCarta, t: Titular, desde = 0.1, paso = 0.28) {
  for (let i = 0; i < t.filas; i++) llega(s, desde + i * paso, desde + 0.55 + i * paso, 46, () => t.pinta(s, i));
}

/** Los renglones de un titular: el último en el color de la carta. */
export const conAcento = (ls: readonly string[]) => ls.map((t, i) => [{ t, suyo: i === ls.length - 1 }]);
export const enBloque = (s: EscenaDeCarta, tinta: Pick<Tinta, 'texto' | 'acento'>, ls: readonly string[], o: Bloque) => bloque(s, tinta, conAcento(ls), o);

/** «hecho con leogin», a tanto del borde de abajo. */
export const firmaA = (s: EscenaDeCarta, color: string, bottom: number, x?: number) => firmaEn(s, color, ALTO - bottom - 6, x);

/** La foto en su lugar, que llega un poco más cerca y se acomoda. */
export const foto = (s: EscenaDeCarta, m: Marco) => plato(s, { ...m, z: m.z * cerca(s) });

/** «Pide en línea, a domicilio o para llevar». */
export const dondePedir = ({ d }: EscenaDeCarta): string => (d.entrega ? `${d.pie}, ${d.entrega.toLocaleLowerCase('es')}` : d.pie);

/** Lo mismo que `renglones`, repartido parejo: sin una palabra sola al final. */
export function parejo(c: C, s: string, f: Letra, z: number, w: number, n: number): string[] {
  let ls = renglones(c, s, f, z, w, n);
  if (ls.length < 2 || ls.at(-1)!.endsWith('…')) return ls;
  // Más angosto que su palabra más larga no puede quedar: la cortaría.
  const larga = Math.max(...s.split(/\s+/).map((p) => mide(c, p, f, z)));
  for (let a = Math.min(w, Math.max(w * 0.5, larga)), b = w, i = 0; i < 7; i++) {
    const q = (a + b) / 2, van = renglones(c, s, f, z, q, n);
    if (van.length === ls.length && !van.at(-1)!.endsWith('…')) { ls = van; b = q; } else a = q;
  }
  return ls;
}

const PRECIO = { z: 86, em: -0.045, w: 430 } as const;
/** Lo que queda a la izquierda del precio. */
const junto = (s: EscenaDeCarta): number => { const { precio } = s.d.plato; return 952 - (precio ? Math.min(PRECIO.w, mide(s.c, precio, s.cue7, PRECIO.z, PRECIO.em)) + 30 : 0); };
/** El nombre no cabe al lado del precio y va en dos renglones. */
export const enDosFilas = (s: EscenaDeCarta, f = s.cue7, z = 38): boolean => mide(s.c, s.d.plato.nombre, f, z, -0.02) * 0.76 > junto(s);

/** Qué es, cómo se pide y cuánto cuesta. `enGrande` = el nombre con la letra de la carta, de ese tamaño, si le cabe en un renglón. */
export function pie(s: EscenaDeCarta, color: string, bottom: number, enGrande?: number, abajo = dondePedir(s)) {
  const { c, d } = s, base = ALTO - bottom, { nombre, precio } = d.plato, w = junto(s), top = base - 37;
  if (precio) pon(c, precio, 1016, base - 74 + baseEn(c, s.cue7, 86, 0.86), s.cue7, { ...PRECIO, align: 'right', color });
  c.save();
  c.globalAlpha *= 0.86;
  pon(c, abajo, 64, top + baseEn(c, s.cue5, 29, 1.27), s.cue5, { z: 29, color, w });
  c.restore();
  const grande = !!enGrande && !enDosFilas(s, s.dis, enGrande * s.m.escala), f = grande ? s.dis : s.cue7, z = grande ? enGrande! * s.m.escala : 38;
  // Un nombre largo pasa a dos renglones antes que quedar diminuto.
  const cabe = !enDosFilas(s, f, z), zn = cabe ? z : z * 0.82, ls = cabe ? [nombre] : renglones(c, nombre, f, zn, w * 0.98, 2);
  ls.forEach((t, i) => pon(c, t, 64, top - 8 - (ls.length - i) * zn * 1.1 + baseEn(c, f, zn, 1.1), f, { z: zn, em: -0.02, color, w }));
}

/** El logo y, al lado o debajo, el nombre partido: para donde no hay lugar a lo ancho. */
export function marcaAngosta(s: EscenaDeCarta, tinta: Tinta, o: { x: number; w: number; top?: number; bottom?: number; debajo?: true }) {
  const { c, d, f } = s, im = f.logo ?? null, [iw, ih] = im ? tamano(im) : [0, 1], solo = iw / ih > 1.9;
  const hl = im ? (solo ? 88 : 80) : 0, wm = solo ? 230 : 140, wl = im ? Math.min(wm, (hl * iw) / ih) : 0, z = 27 * Math.max(0.86, s.m.escala);
  const ls = solo ? [] : renglones(c, d.restaurante, s.dis7, z, o.debajo ? o.w : o.w - wl - 18, 3), ht = ls.length * z * 1.1;
  const alto = o.debajo ? hl + (hl && ht ? 18 : 0) + ht : Math.max(hl, ht), y = o.top ?? ALTO - o.bottom! - alto;
  let x = o.x;
  if (im) { const ancho = logoEn(c, im, x, o.debajo ? y + hl / 2 : y + alto / 2, wm, hl, tinta.fondo); if (!o.debajo) x += ancho + 18; }
  const yt = o.debajo ? y + alto - ht : y + (alto - ht) / 2;
  ls.forEach((t, i) => pon(c, t, x, yt + i * z * 1.1 + baseEn(c, s.dis7, z, 1.1), s.dis7, { z, em: -0.01, color: tinta.texto }));
}

/** Un velo de izquierda a derecha, en esa franja. */
export function veloDeLado(c: C, y: number, h: number, pasos: readonly (readonly [number, string])[]) {
  const g = c.createLinearGradient(0, 0, ANCHO, 0);
  pasos.forEach(([p, col]) => g.addColorStop(p / 100, col));
  c.fillStyle = g;
  c.fillRect(0, y, ANCHO, h);
}

/** La tinta que le toca a esa foto, y su mismo color de fondo a medio cubrir. */
export function sobreLaFoto(s: EscenaDeCarta) {
  const t = s.p.sobreFoto(tonoDe(s.f.plato).luz);
  lleno(s.c, t.fondo);
  return { t, h: t.fondo, cl: t.clara, a: (x: number) => conAlfa(t.fondo, x) };
}

/* ── Los números ──────────────────────────────────────────── */

/** Hay letras cuyos números bailan arriba y abajo del renglón: en grande, una hora así no se lee. */
export function letraDeLaHora(s: EscenaDeCarta): Letra {
  const { c } = s;
  c.save();
  c.font = s.dis(200);
  const alto = (t: string) => c.measureText(t).actualBoundingBoxAscent, bailan = alto('1') < alto('H') * 0.86;
  c.restore();
  // La que la releva se le parece: con remates, o ancha y lisa.
  return !bailan ? s.dis : s.m.cursiva ? L.bodo8 : L.archia;
}
