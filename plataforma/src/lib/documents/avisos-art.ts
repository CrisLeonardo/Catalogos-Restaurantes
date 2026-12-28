/* ============================================================
   «¿ALÓ?», EL AVISO DE «PIDE SIN LLAMAR» (SOLO CLIENTE)
   Auditoría 2026-12-25, etapa 3 (maqueta aprobada el 2026-12-26).
   ------------------------------------------------------------
   Un aviso no es un letrero de color con un ícono: es la llamada que nadie
   contesta. Los demás avisos y el combo salen con su carta (`carta-art.ts` y
   `dato-art.ts`). Lo que dice sale de `lib/avisos-atrae.ts`.
   ============================================================ */

import {
  ANCHO, caja, colores, degradado, firma, L, logo, nombreAbajo, pedir, plato, rebote, salida, sinSombra, sombra,
  talla, tallaDe, tramo, txt,
  type C, type FormatoArt, type Letra, type Lienzo, type Marco,
} from '@/lib/documents/formatos-pincel';
import type { DatosAviso } from '@/lib/avisos-atrae';
import { renglones } from '@/lib/frases-atrae';

const ancho = (c: C, s: string, f: Letra, size: number): number => { c.font = f(size); return c.measureText(s).width; };

/** Lo que dice ese aviso; si le llegan los datos de otro, no se dibuja. */
const dice = <K extends DatosAviso['id']>({ d }: Lienzo, id: K): Extract<DatosAviso, { id: K }> | null =>
  (d.aviso?.id === id ? d.aviso as Extract<DatosAviso, { id: K }> : null);

/** La foto llega un poco más cerca y se asienta. */
const seAsienta = (m: Marco, t: number, dura = 4): Marco => ({ ...m, z: m.z + 0.08 * (1 - salida(tramo(t, 0, dura))) });

/** Lo de siempre abajo: quién es, dónde se pide y cómo se entrega. */
function abajo(l: Lienzo, color: string, y: number) {
  const { c, d } = l, x = 60 + logo(l, 60, y - 40, 84);
  nombreAbajo(c, d.restaurante, L.geistb, x, y, 1020 - x, 38, color);
  c.save();
  const fin = firma(l, 1020, y + 44, color);
  c.globalAlpha *= 0.88;
  // Si con la entrega queda diminuto, va solo cómo pedir.
  const w = fin - x - 24, todo = pedir(l);
  txt(c, talla(c, todo, L.geist, w, 28) < 21 ? d.pie : todo, x, y + 44, L.geist, 28, color, { align: 'left', w });
  c.restore();
}

/* ── Pide sin llamar: la llamada que no contestan ─────────── */

const llamada: FormatoArt = {
  poster: 9, dura: 4.5, letras: ['bricolage', 'geist'],
  marco: { x: 0, y: 150, w: ANCHO, h: 1040, z: 1.02 },
  draw(l) {
    const { c, d, t, alto } = l, a = dice(l, 'llamada'), p = colores('llamada', l);
    const rgb = [1, 3, 5].map((i) => parseInt(p.fondo.slice(i, i + 2), 16)).join(','), de = (x: number) => `rgba(${rgb},${x})`;
    c.fillStyle = p.fondo; c.fillRect(0, 0, ANCHO, alto);
    plato(l, seAsienta(llamada.marco, t, 4.5));
    degradado(c, 148, 520, [[0, de(1)], [0.28, de(0.62)], [1, de(0)]]);
    degradado(c, 690, 1192, [[0, de(0)], [0.3, de(0.42)], [0.62, de(0.86)], [1, de(1)]]);
    // Uno habla y del otro lado nadie contesta.
    a?.burbujas.forEach((s, i) => {
      const e = rebote(tramo(t, -0.3 + i * 0.75, 0.05 + i * 0.75));
      if (e <= 0) return;
      const w = ancho(c, s, L.bri, 86) + 88, h = 138, x = [56, 150, 96][i], y = 56 + i * 158;
      c.save(); c.translate(x, y + h); c.scale(e, e); c.translate(-x, -y - h);
      sombra(c, 'rgba(0,0,0,.28)', 22, 8);
      c.fillStyle = p.franja; caja(c, x, y, w, h, [h / 2, h / 2, h / 2, 14]); c.fill(); sinSombra(c);
      txt(c, s, x + w / 2, y + 98, L.bri, 86, p.enFranja);
      c.restore();
    });
    const e = salida(tramo(t, 2.2, 2.8)), ls = renglones(d.frase, 2), z = tallaDe(c, ls, L.bri, () => 960, ls.length > 1 ? 150 : 190), yb = 1090;
    c.save(); c.globalAlpha = e; c.translate(0, (1 - e) * 50);
    ls.forEach((s, i) => txt(c, s, 56, yb - (ls.length - 1 - i) * z * 0.96, L.bri, z, p.tinta, { align: 'left' }));
    if (a) txt(c, a.apoyo, 60, yb + 66, L.geist, 42, p.tinta, { align: 'left', w: 960 });
    c.fillStyle = p.tinta; c.globalAlpha = e * 0.28; c.fillRect(60, 1204, 960, 2); c.globalAlpha = e;
    abajo(l, p.tinta, 1266);
    c.restore();
  },
};

export const AVISOS_ART = { llamada };
