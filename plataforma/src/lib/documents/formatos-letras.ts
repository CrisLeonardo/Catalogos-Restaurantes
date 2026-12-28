import {
  Alfa_Slab_One, Archivo, Bagel_Fat_One, Bodoni_Moda, Bowlby_One, Bricolage_Grotesque, Caprasimo,
  Dela_Gothic_One, League_Gothic, Old_Standard_TT, Shrikhand,
} from 'next/font/google';

/* ============================================================
   LAS LETRAS DE LOS CARTELES (plan 2026-12-23, etapa 1)
   ------------------------------------------------------------
   Cada formato tiene su letra: el rótulo pintado, la lotería, el sello del
   horno. Salen de nuestro dominio (next/font)
   como las demás. Ninguna se precarga y este módulo solo lo importan los
   formatos: nadie baja estas letras hasta que ve un cartel que las usa.

   Anton, Fraunces, Playfair y Geist ya las declara la app (layout.tsx y
   catalog-fonts.ts) y viven como variables en <html>: aquí no se repiten.
   ============================================================ */

/* next/font exige literales en cada llamada (sin variables ni `...`). */
const slab = Alfa_Slab_One({ subsets: ['latin'], preload: false, display: 'swap', weight: '400' });
const archivo = Archivo({ subsets: ['latin'], preload: false, display: 'swap', axes: ['wdth'] });
const bagel = Bagel_Fat_One({ subsets: ['latin'], preload: false, display: 'swap', weight: '400' });
const bodoni = Bodoni_Moda({ subsets: ['latin'], preload: false, display: 'swap', style: ['normal', 'italic'] });
const bowlby = Bowlby_One({ subsets: ['latin'], preload: false, display: 'swap', weight: '400' });
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], preload: false, display: 'swap' });
const caprasimo = Caprasimo({ subsets: ['latin'], preload: false, display: 'swap', weight: '400' });
const dela = Dela_Gothic_One({ subsets: ['latin'], preload: false, display: 'swap', weight: '400' });
const league = League_Gothic({ adjustFontFallback: false, subsets: ['latin'], preload: false, display: 'swap', axes: ['wdth'] });
const imprenta = Old_Standard_TT({ subsets: ['latin'], preload: false, display: 'swap', weight: ['400', '700'] });
const imprentaCursiva = Old_Standard_TT({ subsets: ['latin'], preload: false, display: 'swap', weight: '400', style: 'italic' });
const shrikhand = Shrikhand({ subsets: ['latin'], preload: false, display: 'swap', weight: '400' });

/** La familia de una letra que ya declara la app, leída de <html>. */
const deLaApp = (variable: string, respaldo: string) => () => {
  const f = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return f || respaldo;
};
const fija = (f: { style: { fontFamily: string } }) => () => f.style.fontFamily;

/** Familia de cada letra, para escribir en un canvas. Solo en el navegador. */
export const FAMILIAS = {
  slab: fija(slab),
  archivo: fija(archivo),
  bagel: fija(bagel),
  bodoni: fija(bodoni),
  bowlby: fija(bowlby),
  bricolage: fija(bricolage),
  caprasimo: fija(caprasimo),
  dela: fija(dela),
  league: fija(league),
  imprenta: fija(imprenta),
  imprentaCursiva: fija(imprentaCursiva),
  shrikhand: fija(shrikhand),
  anton: deLaApp('--font-anton', 'Impact, sans-serif'),
  fraunces: deLaApp('--font-fraunces', 'Georgia, serif'),
  playfair: deLaApp('--font-playfair', 'Georgia, serif'),
  geist: deLaApp('--font-geist-sans', 'Helvetica, Arial, sans-serif'),
} as const;

export type NombreFamilia = keyof typeof FAMILIAS;
