import {
  Alfa_Slab_One, Bodoni_Moda, Bowlby_One, Bricolage_Grotesque, Bungee, Caveat_Brush,
  Fredericka_the_Great, Old_Standard_TT, Shrikhand, UnifrakturCook,
} from 'next/font/google';

/* ============================================================
   LAS LETRAS DE LOS DOCE FORMATOS (plan 2026-12-23, etapa 1)
   ------------------------------------------------------------
   Cada formato tiene la letra de lo que imita: el rótulo pintado, la
   lotería, el periódico, la pizarra. Salen de nuestro dominio (next/font)
   como las demás. Ninguna se precarga y este módulo solo lo importan los
   formatos: nadie baja estas letras hasta que ve un cartel que las usa.

   Anton, Playfair e IBM Plex Mono ya las declara la app (layout.tsx y
   catalog-fonts.ts) y viven como variables en <html>: aquí no se repiten.
   ============================================================ */

/* next/font exige literales en cada llamada (sin variables ni `...`). */
const slab = Alfa_Slab_One({ subsets: ['latin'], preload: false, display: 'swap', weight: '400' });
const bodoni = Bodoni_Moda({ subsets: ['latin'], preload: false, display: 'swap', style: ['normal', 'italic'] });
const bowlby = Bowlby_One({ subsets: ['latin'], preload: false, display: 'swap', weight: '400' });
const bricolage = Bricolage_Grotesque({ subsets: ['latin'], preload: false, display: 'swap' });
const bungee = Bungee({ subsets: ['latin'], preload: false, display: 'swap', weight: '400' });
const mano = Caveat_Brush({ subsets: ['latin'], preload: false, display: 'swap', weight: '400' });
const tiza = Fredericka_the_Great({ adjustFontFallback: false, subsets: ['latin'], preload: false, display: 'swap', weight: '400' });
const imprenta = Old_Standard_TT({ subsets: ['latin'], preload: false, display: 'swap', weight: ['400', '700'] });
const imprentaCursiva = Old_Standard_TT({ subsets: ['latin'], preload: false, display: 'swap', weight: '400', style: 'italic' });
const shrikhand = Shrikhand({ subsets: ['latin'], preload: false, display: 'swap', weight: '400' });
const gotica = UnifrakturCook({ subsets: ['latin'], preload: false, display: 'swap', weight: '700' });

/** La familia de una letra que ya declara la app, leída de <html>. */
const deLaApp = (variable: string, respaldo: string) => () => {
  const f = getComputedStyle(document.documentElement).getPropertyValue(variable).trim();
  return f || respaldo;
};
const fija = (f: { style: { fontFamily: string } }) => () => f.style.fontFamily;

/** Familia de cada letra, para escribir en un canvas. Solo en el navegador. */
export const FAMILIAS = {
  slab: fija(slab),
  bodoni: fija(bodoni),
  bowlby: fija(bowlby),
  bricolage: fija(bricolage),
  bungee: fija(bungee),
  mano: fija(mano),
  tiza: fija(tiza),
  imprenta: fija(imprenta),
  imprentaCursiva: fija(imprentaCursiva),
  shrikhand: fija(shrikhand),
  gotica: fija(gotica),
  anton: deLaApp('--font-anton', 'Impact, sans-serif'),
  playfair: deLaApp('--font-playfair', 'Georgia, serif'),
  mono: deLaApp('--font-plex-mono', 'monospace'),
} as const;

export type NombreFamilia = keyof typeof FAMILIAS;
