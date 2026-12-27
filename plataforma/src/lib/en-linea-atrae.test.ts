import { describe, expect, it } from 'vitest';
import { leerEdiciones, type DatosAtrae, type Pieza, type PlatilloAtrae } from './atrae-clientes';
import { comoPedir, platosEnLinea } from './avisos-atrae';
import { contrasteEntre } from './colores-atrae';
import {
  ACOMPANAN, ayudaEnLinea, coloresEnLinea, comoSePide, EN_LINEA_ATRAE, enDos, esEnLinea, fraseEnLinea, frasesEnLinea, HUECOS, MAX_FRASE, medidaDe, PARA_IMPRIMIR,
  partesDeFrase, pinturaDe, seOfreceEnLinea, textoEnLinea, titularDe, type EstiloCarta,
} from './en-linea-atrae';
import { formatoDePieza, formatoPorId } from './formatos-atrae';

const IDS = EN_LINEA_ATRAE.map((d) => d.id);
const GRANDE = [1600, 1200] as const;
const LETRA = { nombre: 'Anton', variable: '--font-anton' };
const CLARA: EstiloCarta = { letra: LETRA, cuerpo: LETRA, fondo: '#faf6ef', fondo2: '#ffffff', texto: '#2b211a', acento: '#d9562b', sobreAcento: '#ffffff', lema: '' };
const OSCURA: EstiloCarta = { ...CLARA, fondo: '#12100e', fondo2: '#1d1a17', texto: '#f5efe6', acento: '#7a1f1f' };
const ofrece = (x: Partial<Parameters<typeof seOfreceEnLinea>[1]> = {}) => IDS.filter((id) => seOfreceEnLinea(id, { enLinea: true, domicilio: true, conFoto: 9, foto: GRANDE, ...x }));

describe('a quién se le ofrece cada diseño', () => {
  it('con todo, los ocho', () => {
    expect(ofrece()).toEqual(IDS);
    expect(IDS).toHaveLength(8);
    expect(ofrece({ foto: null })).toEqual(IDS);
  });
  it('«En camino», solo a quien lleva a domicilio', () => {
    expect(ofrece({ domicilio: false })).not.toContain('camino');
  });
  it('con pocas fotos no salen los que enseñan muchas', () => {
    expect(ofrece({ conFoto: 3 })).toEqual(IDS.filter((id) => id !== 'entera' && id !== 'antojos'));
  });
  it('con una foto chica quedan los que la llevan chica', () => {
    const van = ofrece({ foto: [320, 240] });
    expect(van).toContain('mano');
    expect(van).not.toContain('todafoto');
    for (const id of van) expect(Math.max(HUECOS[id].w / 320, HUECOS[id].h / 240)).toBeLessThanOrEqual(2.6);
  });
  it('sin pedidos en línea ninguno promete pedir', () => {
    const van = ofrece({ enLinea: false });
    expect(van.length).toBeGreaterThan(4);
    for (const id of van) for (const f of frasesEnLinea(id, false)) expect(f, id).not.toMatch(/p[ií]de|pedir|puerta/i);
    expect(van).not.toContain('camino');
  });
  it('se imprimen solo algunos, y todos existen', () => {
    for (const id of PARA_IMPRIMIR) expect(IDS).toContain(id);
    for (const id of Object.keys(ACOMPANAN)) expect(IDS).toContain(id);
  });
});

describe('la frase', () => {
  it('hay tres listas, la del diseño primero, y todas caben', () => {
    for (const { id } of EN_LINEA_ATRAE) {
      const fs = frasesEnLinea(id, true);
      expect(fs).toHaveLength(3);
      expect(fs[0]).toBe(fraseEnLinea(id, true));
      for (const f of fs) expect(f.length, f).toBeLessThanOrEqual(MAX_FRASE);
    }
  });
  it('la suya vale para todos los diseños; una lista que ya no es cierta, no', () => {
    expect(fraseEnLinea('mano', true, ' Pídelo hoy ')).toBe('Pídelo hoy');
    expect(fraseEnLinea('mano', true, '  ')).toBe('Nuestra carta cabe en tu mano.');
    expect(fraseEnLinea('mesa', false, 'Ya se pide en línea.')).toBe('Nuestra carta, con fotos y precios.');
    expect(fraseEnLinea('mesa', false, 'Ven a conocernos')).toBe('Ven a conocernos');
  });
  it('se parte donde respira y, si no, a la mitad sin dejar palabras colgando', () => {
    expect(partesDeFrase('Pide en línea, sin descargar nada.')).toEqual(['Pide en línea,', 'sin descargar nada.']);
    expect(enDos('De la cocina a tu puerta.')).toEqual(['De la cocina', 'a tu puerta.']);
    expect(partesDeFrase('Hola')).toEqual(['Hola', '']);
  });
  it('en cualquier número de renglones dice lo mismo, con una parte en su color', () => {
    for (const { id } of EN_LINEA_ATRAE) for (const f of frasesEnLinea(id, true)) for (const n of [1, 2, 3] as const) {
      const rs = titularDe(f, n);
      expect(rs.map((r) => r.map((t) => t.t).join('')).join(' ')).toBe(f);
      expect(rs.flat().some((t) => t.suyo)).toBe(true);
      expect(rs.length).toBeLessThanOrEqual(n);
    }
  });
});

describe('cómo se llega a la carta', () => {
  const URL = 'https://r.distleogin.com/?o=estado';
  it('el texto lleva el enlace donde se puede tocar', () => {
    expect(textoEnLinea('mesa', 'whatsapp', 'Pide en línea.', URL)).toBe(`Pide en línea: ${URL}`);
    expect(textoEnLinea('mesa', 'facebook', '¿Qué se te antoja?', URL)).toBe(`¿Qué se te antoja? ${URL}`);
  });
  it('en Instagram manda al perfil, y «Un mensaje» siempre pide escribir', () => {
    expect(textoEnLinea('mesa', 'instagram', 'Pide en línea.', URL)).toBe('Pide en línea. El enlace está en nuestro perfil.');
    expect(textoEnLinea('mensaje', 'instagram', 'Un mensaje y a comer.', URL)).toBe('Un mensaje y a comer. Escríbenos MENÚ y te mandamos el enlace.');
    expect(comoSePide('mensaje', 'facebook')).toBe('whatsapp');
  });
  it('dice lo que falta hacer en cada red', () => {
    expect(ayudaEnLinea('mesa', 'whatsapp')).toMatchObject({ copia: 'enlace' });
    expect(ayudaEnLinea('mesa', 'instagram').dice).toMatch(/perfil/);
    expect(ayudaEnLinea('mesa', 'facebook')).toMatchObject({ copia: 'texto' });
  });
});

describe('los colores de su carta', () => {
  it('el primero es el suyo y los demás cambian con el fondo', () => {
    expect(coloresEnLinea(CLARA)[0]).toBe('#d9562b');
    expect(coloresEnLinea(CLARA).slice(1)).not.toEqual(coloresEnLinea(OSCURA).slice(1));
  });
  it('con cualquiera se lee el texto, la parte de color y lo que va encima', () => {
    for (const e of [CLARA, OSCURA]) coloresEnLinea(e).forEach((_, i) => {
      const p = pinturaDe(e, i);
      for (const t of [p.propia, p.sobreFoto(40), p.sobreFoto(200)]) {
        expect(contrasteEntre(t.texto, t.fondo)).toBeGreaterThanOrEqual(4.5);
        expect(contrasteEntre(t.acento, t.fondo)).toBeGreaterThanOrEqual(3);
        expect(contrasteEntre(t.enCaja, t.caja)).toBeGreaterThanOrEqual(4.5);
      }
      if (i) expect(contrasteEntre(p.sobreAcento, p.acento)).toBeGreaterThanOrEqual(3);
    });
  });
  it('un color guardado que ya no existe vuelve al suyo', () => {
    expect(pinturaDe(CLARA, 9).acento).toBe('#d9562b');
  });
  it('una letra que no es de las nuestras también tiene medida', () => {
    expect(medidaDe('La que sea').escala).toBeGreaterThan(0.5);
  });
});

describe('en Atrae clientes', () => {
  const plato = (id: string, nombre: string, x: Partial<PlatilloAtrae> = {}): PlatilloAtrae => ({ id, nombre, precioTexto: 'Q50', foto: `/${id}.webp`, puntos: null, masPedido: false, lugar: null, nuevo: false, ...x });
  const BASE = { enLinea: true, platillos: [plato('g', 'Gaseosa'), plato('p', 'Pepián'), plato('t', 'Tamal', { foto: null }), plato('h', 'Hilachas')] } as unknown as DatosAtrae;
  const PIEZA: Pieza = { clave: 'sin-llamar', tipo: 'sin-llamar', grupo: 'avisos', nombre: 'Pide en línea', foto: null };
  const HOY = new Date(2026, 11, 26);

  it('sale el elegido si se le puede ofrecer; si no, el primero, y «¿Aló?» siempre queda', () => {
    const puede = (id: string) => id === 'mano' || id === 'mensaje';
    expect(formatoDePieza(PIEZA, true, undefined, HOY, puede)).toBe('mensaje');
    expect(formatoDePieza(PIEZA, true, { formato: 'mano' }, HOY, puede)).toBe('mano');
    expect(formatoDePieza(PIEZA, true, { formato: 'todafoto' }, HOY, puede)).toBe('mensaje');
    expect(formatoDePieza(PIEZA, true, { formato: 'llamada' }, HOY, puede)).toBe('llamada');
    expect(formatoDePieza(PIEZA, true, undefined, HOY, () => false)).toBe('llamada');
    expect(formatoDePieza(PIEZA, false, undefined, HOY)).toBeNull();
    for (const id of IDS) { expect(esEnLinea(id)).toBe(true); expect(formatoPorId(id).nombre).toBeTruthy(); }
    expect(esEnLinea('llamada')).toBe(false);
  });
  it('lo acompañan otros platillos con foto, y las bebidas al final', () => {
    expect(platosEnLinea(BASE, BASE.platillos[1]).map((p) => p.id)).toEqual(['h', 'g']);
    expect(platosEnLinea(BASE, null, 2).map((p) => p.id)).toEqual(['p', 'h']);
  });
  it('el pie dice cómo pedir, nunca la dirección', () => {
    expect(comoPedir(BASE)).toBe('Pide en línea');
    expect(comoPedir({ ...BASE, enLinea: false })).not.toMatch(/en línea|\./);
  });
  it('lo que cambió se guarda en el aparato, y lo raro se ignora', () => {
    const enLinea = { frase: 'Pídelo hoy', color: 2, red: 'instagram' };
    expect(leerEdiciones({ 'sin-llamar': { formato: 'mano', enLinea } })).toEqual({ 'sin-llamar': { formato: 'mano', enLinea } });
    expect(leerEdiciones({ 'sin-llamar': { formato: 'mano', enLinea: { color: -1, red: 'tiktok', frase: 3 } } })).toEqual({ 'sin-llamar': { formato: 'mano' } });
  });
});
