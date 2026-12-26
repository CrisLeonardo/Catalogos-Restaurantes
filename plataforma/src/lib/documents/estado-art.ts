/* ============================================================
   PIEZAS PARA EL ESTADO Y LAS PUBLICACIONES (SOLO CLIENTE)
   Planes 2026-12-07 y 2026-12-08 (galería y editor)
   ------------------------------------------------------------
   Un canvas por pieza (premio, platillo, bienvenida, horario, «pide sin
   llamar»): 1080 × 1920 para el estado o 1080 × 1350 para publicar. Tres
   estilos: foto completa, color liso y foto en tarjeta. La paleta sale del
   color elegido (el de la marca o uno de los que combinan).
   Lo que dice cada una sale de `lib/atrae-clientes.ts`; aquí solo se
   dibuja. Como en `qr-art.ts`, la pantalla enseña ESTE canvas y la
   descarga lo guarda tal cual.

   Todas terminan igual: «Responde MENÚ…» (en un estado el QR no se puede
   escanear), la dirección escrita y «hecho con leogin» pequeño.
   La foto del platillo solo se usa si viene por /img (mismo origen): una
   de otro sitio mancharía el canvas y no se podría guardar.
   ============================================================ */

import { contraste } from '@/lib/theme/recomendaciones';
import { assetSrc } from '@/lib/asset-image';
import { LLAMADA, type TipoPieza, type TextosPieza } from '@/lib/atrae-clientes';
import { dibujarHecho } from '@/lib/documents/marca-art';

export const ESTADO = { w: 1080, h: 1920 } as const;

export interface MaterialEstado {
  restaurantName: string;
  direccion: string;
  accent: string;
  logo: HTMLImageElement | null;
  /** Foto ya cargada (la del platillo, la del premio u otra elegida); null = sin foto. */
  foto: HTMLImageElement | null;
}

/* ── Color ─────────────────────────────────────────────────── */

function rgb(hex: string): [number, number, number] {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (!/^[0-9a-f]{6}/i.test(h) || Number.isNaN(n)) return [194, 84, 47];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Mezcla `a` hacia `b` en la proporción `t` (0 = a, 1 = b). */
function mezcla(a: string, b: string, t: number): string {
  const x = rgb(a), y = rgb(b);
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

/** Blanco o tinta, el que mejor se lea sobre `fondo`. */
function sobre(fondo: string): string {
  return (contraste('#FFFFFF', fondo) ?? 0) >= (contraste('#17161A', fondo) ?? 0) ? '#FFFFFF' : '#17161A';
}

/** `tinta` si se lee sobre `fondo` a 4.5:1; si no, blanco o negro. */
function legible(tinta: string, fondo: string): string {
  return (contraste(tinta, fondo) ?? 0) >= 4.5 ? tinta : sobre(fondo);
}

interface Paleta { fondo: string; tinta: string; suave: string; boton: string; enBoton: string }

function paleta(id: TipoPieza, acento: string): Paleta {
  const osc = (t: number) => mezcla(acento, '#000000', t);
  const cla = (t: number) => mezcla(acento, '#FFFFFF', t);
  let p: Paleta;
  if (id === 'premio') {
    const fondo = osc(0.5);
    p = { fondo, tinta: cla(0.94), suave: cla(0.68), boton: cla(0.94), enBoton: fondo };
  } else if (id === 'platillo') {
    p = { fondo: mezcla(acento, '#121110', 0.88), tinta: '#F5F3EF', suave: '#BDB8B0', boton: acento, enBoton: sobre(acento) };
  } else if (id === 'bienvenida') {
    const boton = osc(0.5);
    p = { fondo: cla(0.86), tinta: osc(0.78), suave: osc(0.6), boton, enBoton: sobre(boton) };
  } else {
    const fondo = osc(0.68);
    p = { fondo, tinta: cla(0.95), suave: cla(0.62), boton: cla(0.95), enBoton: fondo };
  }
  p.tinta = legible(p.tinta, p.fondo);
  p.suave = legible(p.suave, p.fondo);
  p.enBoton = legible(p.enBoton, p.boton);
  return p;
}

/* ── Texto ─────────────────────────────────────────────────── */

const RESERVA = 'Helvetica, Arial, sans-serif';

/** La letra del panel (Geist) si ya cargó; si no, la de siempre. */
async function familia(): Promise<string> {
  try {
    const f = getComputedStyle(document.body).fontFamily;
    if (!f) return RESERVA;
    await Promise.all([500, 700, 800].map((w) => document.fonts.load(`${w} 64px ${f}`)));
    return f;
  } catch {
    return RESERVA;
  }
}

function lineas(ctx: CanvasRenderingContext2D, texto: string, ancho: number): string[] {
  const out: string[] = [];
  let actual = '';
  for (const palabra of texto.split(/\s+/).filter(Boolean)) {
    const prueba = actual ? `${actual} ${palabra}` : palabra;
    if (ctx.measureText(prueba).width <= ancho || !actual) actual = prueba;
    else { out.push(actual); actual = palabra; }
  }
  if (actual) out.push(actual);
  return out;
}

interface Bloque { lineas: string[]; size: number; alto: number; font: string; lh: number }

/** El texto partido en renglones al mayor tamaño (de `size` a `min`) que quepa en `max` renglones. */
function bloque(ctx: CanvasRenderingContext2D, texto: string, ancho: number, size: number, min: number, max: number, peso: number, fam: string, lh: number): Bloque {
  let s = size;
  for (;;) {
    const font = `${peso} ${s}px ${fam}`;
    ctx.font = font;
    const ls = lineas(ctx, texto, ancho);
    const cabe = ls.length <= max && ls.every((l) => ctx.measureText(l).width <= ancho);
    if (cabe || s <= min) return { lineas: ls.slice(0, Math.max(max, 1)), size: s, alto: ls.slice(0, max).length * s * lh, font, lh };
    s -= 4;
  }
}

function pintar(ctx: CanvasRenderingContext2D, b: Bloque, x: number, y: number, color: string, align: CanvasTextAlign = 'left'): number {
  ctx.font = b.font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  b.lineas.forEach((l, i) => ctx.fillText(l, x, y + b.size * 0.86 + i * b.size * b.lh));
  return y + b.alto;
}

function redondo(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function espaciado(ctx: CanvasRenderingContext2D, px: number) {
  // `letterSpacing` existe en Chrome y Safari recientes; en otros se ignora.
  (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${px}px`;
}

/* ── Formato: estado 9:16 o publicación 4:5 ───────────────────
   Todo se mide contra `L`, que se fija al empezar cada dibujo (el dibujo
   es síncrono después de cargar la letra, así que no se cruzan). */

export type Formato = 'estado' | 'publicacion';

export const FORMATOS: Record<Formato, { w: number; h: number }> = {
  estado: ESTADO,
  publicacion: { w: 1080, h: 1350 },
};

interface Medidas {
  w: number; h: number;
  /** Donde empieza el contenido debajo de la cabecera. */
  arriba: number;
  /** Donde termina el contenido, encima del pie. */
  fin: number;
  /** El botón «Responde MENÚ»: arriba y alto. */
  botonY: number; botonAlto: number;
  dirY: number; hechoY: number;
  /** Alto de la foto en tarjeta y de la tarjeta del premio. */
  fotoAlto: number; tarjetaAlto: number;
  publicacion: boolean;
}

function medidas(f: Formato): Medidas {
  const { w, h } = FORMATOS[f];
  return f === 'estado'
    ? { w, h, arriba: 330, fin: h - 380, botonY: h - 340, botonAlto: 140, dirY: h - 172, hechoY: h - 64, fotoAlto: 640, tarjetaAlto: 300, publicacion: false }
    : { w, h, arriba: 236, fin: h - 300, botonY: h - 268, botonAlto: 112, dirY: h - 136, hechoY: h - 48, fotoAlto: 420, tarjetaAlto: 250, publicacion: true };
}

let L: Medidas = medidas('estado');

const M = 64;          // margen
const ANCHO = ESTADO.w - M * 2;

/* ── Partes comunes ────────────────────────────────────────── */

function cabecera(ctx: CanvasRenderingContext2D, m: MaterialEstado, p: Paleta, fam: string) {
  const d = L.publicacion ? 104 : 120, x = M, y = L.publicacion ? 56 : 64;
  ctx.save();
  ctx.beginPath();
  ctx.arc(x + d / 2, y + d / 2, d / 2, 0, Math.PI * 2);
  if (m.logo) {
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.clip();
    const lado = d * 0.74, r = m.logo.width / m.logo.height || 1;
    const w = r >= 1 ? lado : lado * r, h = r >= 1 ? lado / r : lado;
    ctx.drawImage(m.logo, x + (d - w) / 2, y + (d - h) / 2, w, h);
  } else {
    ctx.fillStyle = p.boton;
    ctx.fill();
    ctx.fillStyle = p.enBoton;
    ctx.font = `800 ${Math.round(d * 0.46)}px ${fam}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((m.restaurantName.trim()[0] ?? 'R').toUpperCase(), x + d / 2, y + d / 2 + 3);
  }
  ctx.restore();
  const b = bloque(ctx, m.restaurantName, ANCHO - d - 32, 52, 36, 1, 700, fam, 1.1);
  pintar(ctx, b, x + d + 32, y + (d - b.size) / 2, p.tinta);
}

function pie(ctx: CanvasRenderingContext2D, m: MaterialEstado, p: Paleta, fam: string) {
  const y = L.botonY, alto = L.botonAlto;
  ctx.fillStyle = p.boton;
  redondo(ctx, M, y, ANCHO, alto, alto / 2);
  ctx.fill();
  const b = bloque(ctx, LLAMADA, ANCHO - 96, L.publicacion ? 44 : 50, 32, 1, 700, fam, 1.1);
  pintar(ctx, b, L.w / 2, y + (alto - b.size) / 2, p.enBoton, 'center');
  const dir = bloque(ctx, m.direccion, ANCHO, L.publicacion ? 40 : 46, 28, 1, 600, fam, 1.1);
  pintar(ctx, dir, L.w / 2, L.dirY, p.suave, 'center');
  dibujarHecho(ctx, L.w / 2, L.hechoY, L.publicacion ? 30 : 36, p.suave, fam);
}

function antetitulo(ctx: CanvasRenderingContext2D, texto: string, y: number, color: string, fam: string, align: CanvasTextAlign = 'left'): number {
  ctx.save();
  espaciado(ctx, 4);
  const b = bloque(ctx, texto.toUpperCase(), ANCHO, L.publicacion ? 38 : 42, 28, 1, 700, fam, 1.1);
  pintar(ctx, b, align === 'center' ? L.w / 2 : M, y, color, align);
  ctx.restore();
  return y + b.alto;
}

/** Título que cabe en el espacio que queda: baja de tamaño antes que salirse. */
function titulo(ctx: CanvasRenderingContext2D, texto: string, size: number, maxLineas: number, fam: string, disponible: number): Bloque {
  const min = L.publicacion ? 60 : 72;
  let b = bloque(ctx, texto, ANCHO, size, min, maxLineas, 800, fam, 1.02);
  while (b.alto > disponible && b.size > min) b = bloque(ctx, texto, ANCHO, b.size - 8, min, maxLineas, 800, fam, 1.02);
  return b;
}

/** La foto recortada para llenar el rectángulo, sin deformarla. */
function cubrir(ctx: CanvasRenderingContext2D, foto: HTMLImageElement, x: number, y: number, w: number, h: number) {
  const r = Math.max(w / foto.width, h / foto.height);
  const fw = foto.width * r, fh = foto.height * r;
  ctx.drawImage(foto, x + (w - fw) / 2, y + (h - fh) / 2, fw, fh);
}

/** Precio grande a la izquierda y puntos en una pastilla a la derecha; devuelve dónde sigue. */
function precioYPuntos(ctx: CanvasRenderingContext2D, t: TextosPieza, y: number, p: Paleta, fam: string): number {
  if (!t.precio && !t.insignia) return y;
  if (t.precio) {
    ctx.font = `700 ${L.publicacion ? 76 : 88}px ${fam}`;
    ctx.fillStyle = p.tinta;
    ctx.textAlign = 'left';
    ctx.fillText(t.precio, M, y + (L.publicacion ? 66 : 76));
  }
  if (t.insignia) {
    ctx.font = `700 44px ${fam}`;
    const w = ctx.measureText(t.insignia).width + 64, h = 80;
    const x = t.precio ? L.w - M - w : M;
    ctx.fillStyle = p.boton;
    redondo(ctx, x, y + 4, w, h, h / 2);
    ctx.fill();
    ctx.fillStyle = p.enBoton;
    ctx.textAlign = 'center';
    ctx.fillText(t.insignia, x + w / 2, y + 60);
  }
  return y + (L.publicacion ? 104 : 120);
}

/* ── Estilo «Color liso» ───────────────────────────────────── */

function premio(ctx: CanvasRenderingContext2D, t: TextosPieza, p: Paleta, acento: string, fam: string) {
  let y = antetitulo(ctx, t.antetitulo, L.arriba, p.suave, fam) + 40;
  const cuerpo = bloque(ctx, t.cuerpo, ANCHO, L.publicacion ? 46 : 54, 36, L.publicacion ? 2 : 3, 400, fam, 1.35);
  const tarjeta = t.tarjeta ? L.tarjetaAlto : 0;
  const tit = titulo(ctx, t.titulo, L.publicacion ? 112 : 132, 4, fam, L.fin - y - cuerpo.alto - tarjeta - (tarjeta ? 100 : 44));
  y = pintar(ctx, tit, M, y, p.tinta) + 44;
  y = pintar(ctx, cuerpo, M, y, p.suave) + 56;
  if (!t.tarjeta) return;

  const papel = p.tinta, letra = legible(mezcla(acento, '#000000', 0.75), papel);
  const k = tarjeta / 300;
  ctx.fillStyle = papel;
  redondo(ctx, M, y, ANCHO, tarjeta, 52 * k);
  ctx.fill();
  ctx.fillStyle = letra;
  ctx.textAlign = 'left';
  ctx.font = `600 ${Math.round(46 * k)}px ${fam}`;
  ctx.fillText('Así se ve tu tarjeta', M + 48, y + 84 * k);
  const barra = { x: M + 48, y: y + 124 * k, w: ANCHO - 96, h: 40 * k };
  ctx.fillStyle = mezcla(acento, '#FFFFFF', 0.7);
  redondo(ctx, barra.x, barra.y, barra.w, barra.h, barra.h / 2);
  ctx.fill();
  const lleno = (contraste(acento, papel) ?? 0) >= 1.8 ? acento : mezcla(acento, '#000000', 0.35);
  const { lleva = 0, meta = 1 } = t.tarjeta;
  ctx.fillStyle = lleno;
  redondo(ctx, barra.x, barra.y, Math.max(barra.h, (barra.w * lleva) / meta), barra.h, barra.h / 2);
  ctx.fill();
  ctx.fillStyle = letra;
  ctx.font = `400 ${Math.round(44 * k)}px ${fam}`;
  ctx.fillText(`${lleva} de ${meta} · te faltan ${meta - lleva}`, M + 48, y + 246 * k);
}

/** Color liso o foto en tarjeta: la foto (si va) arriba en un recuadro y el texto debajo. */
function conTarjeta(ctx: CanvasRenderingContext2D, t: TextosPieza, foto: HTMLImageElement | null, p: Paleta, acento: string, fam: string) {
  let y = L.arriba;
  if (foto) {
    const fy = L.publicacion ? 196 : 232;
    ctx.save();
    redondo(ctx, M, fy, ANCHO, L.fotoAlto, 56);
    ctx.clip();
    cubrir(ctx, foto, M, fy, ANCHO, L.fotoAlto);
    ctx.restore();
    y = fy + L.fotoAlto + (L.publicacion ? 44 : 64);
  }
  y = antetitulo(ctx, t.antetitulo, y, legible(mezcla(acento, '#FFFFFF', 0.45), p.fondo), fam) + 28;
  const cuerpo = bloque(ctx, t.cuerpo, ANCHO, L.publicacion ? 44 : 50, 34, foto ? 1 : 2, 400, fam, 1.35);
  const extra = t.precio || t.insignia ? (L.publicacion ? 104 : 120) : 0;
  const tit = titulo(ctx, t.titulo, foto ? (L.publicacion ? 92 : 112) : (L.publicacion ? 120 : 140), foto ? 2 : 4, fam, L.fin - y - cuerpo.alto - extra - 60);
  y = pintar(ctx, tit, M, y, p.tinta) + 36;
  y = precioYPuntos(ctx, t, y, p, fam);
  pintar(ctx, cuerpo, M, y + 12, p.suave);
}

const REGALO = new Path2D('M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5M4 8h16a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z');

function bienvenida(ctx: CanvasRenderingContext2D, t: TextosPieza, p: Paleta, acento: string, fam: string) {
  const cx = L.w / 2, d = L.publicacion ? 150 : 200, top = L.publicacion ? 220 : 300;
  ctx.fillStyle = acento;
  ctx.beginPath();
  ctx.arc(cx, top + d / 2, d / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  const s = d / 48;
  ctx.translate(cx - 12 * s, top + d / 2 - 12 * s);
  ctx.scale(s, s);
  ctx.strokeStyle = sobre(acento);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(REGALO);
  ctx.restore();

  let y = top + d + (L.publicacion ? 44 : 64);
  const cuerpo = bloque(ctx, t.cuerpo, ANCHO - 40, L.publicacion ? 46 : 54, 36, 2, 400, fam, 1.35);
  const caja = t.pasos ? (L.publicacion ? 280 : 340) : 0;
  const tit = titulo(ctx, t.titulo, L.publicacion ? 96 : 112, 4, fam, L.fin - y - cuerpo.alto - caja - 90);
  y = pintar(ctx, tit, cx, y, p.tinta, 'center') + 36;
  y = pintar(ctx, cuerpo, cx, y, p.suave, 'center') + (L.publicacion ? 40 : 54);

  if (t.pasos) {
    const paso = caja / 3.55;
    ctx.fillStyle = '#FFFFFF';
    redondo(ctx, M, y, ANCHO, caja, 44);
    ctx.fill();
    ctx.textAlign = 'left';
    t.pasos.forEach((texto, i) => {
      const base = y + paso + i * paso;
      ctx.fillStyle = legible(mezcla(acento, '#000000', 0.6), '#FFFFFF');
      ctx.font = `800 ${L.publicacion ? 46 : 54}px ${fam}`;
      ctx.fillText(`${i + 1}`, M + 56, base);
      ctx.fillStyle = '#17161A';
      ctx.font = `500 ${L.publicacion ? 46 : 54}px ${fam}`;
      ctx.fillText(texto, M + 130, base);
    });
  }
}

/** «Pide sin llamar» y el horario: titular grande y, si hay, tres pasos. */
function aviso(ctx: CanvasRenderingContext2D, t: TextosPieza, p: Paleta, fam: string) {
  let y = antetitulo(ctx, t.antetitulo, L.arriba, p.suave, fam) + 40;
  const alto = L.publicacion ? 120 : 150;
  const pasos = t.pasos ? 3 * alto : 0;
  const tit = titulo(ctx, t.titulo, L.publicacion ? 120 : 140, 4, fam, L.fin - y - pasos - (pasos ? 220 : 180));
  y = pintar(ctx, tit, M, y, p.tinta) + 40;
  const cuerpo = bloque(ctx, t.cuerpo, ANCHO, L.publicacion ? 46 : 54, 36, 2, 400, fam, 1.35);
  y = pintar(ctx, cuerpo, M, y, p.suave) + (L.publicacion ? 48 : 64);
  const r = L.publicacion ? 46 : 56;
  (t.pasos ?? []).forEach((paso, i) => {
    const cy = y + r + i * alto;
    ctx.fillStyle = p.suave;
    ctx.beginPath();
    ctx.arc(M + r, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = legible(p.fondo, p.suave);
    ctx.font = `800 ${Math.round(r * 0.93)}px ${fam}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${i + 1}`, M + r, cy + 2);
    ctx.fillStyle = p.tinta;
    ctx.textAlign = 'left';
    const b = bloque(ctx, paso, ANCHO - r * 2 - 38, L.publicacion ? 48 : 56, 36, 1, 500, fam, 1.1);
    ctx.font = b.font;
    ctx.fillText(b.lineas[0] ?? '', M + r * 2 + 38, cy + 2);
    ctx.textBaseline = 'alphabetic';
  });
}

/* ── Estilo «Foto completa» ────────────────────────────────── */

function fotoCompleta(ctx: CanvasRenderingContext2D, t: TextosPieza, foto: HTMLImageElement, p: Paleta, fam: string) {
  cubrir(ctx, foto, 0, 0, L.w, L.h);
  // Oscurece arriba (para el nombre) y, más, abajo (para el texto y el pie).
  const arriba = ctx.createLinearGradient(0, 0, 0, L.h * 0.22);
  arriba.addColorStop(0, 'rgba(0,0,0,0.55)');
  arriba.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = arriba;
  ctx.fillRect(0, 0, L.w, L.h * 0.22);
  const abajo = ctx.createLinearGradient(0, L.h * 0.38, 0, L.h);
  abajo.addColorStop(0, 'rgba(0,0,0,0)');
  abajo.addColorStop(0.45, 'rgba(0,0,0,0.62)');
  abajo.addColorStop(1, 'rgba(0,0,0,0.86)');
  ctx.fillStyle = abajo;
  ctx.fillRect(0, L.h * 0.38, L.w, L.h * 0.62);

  // El texto se apila de abajo hacia arriba, encima del pie.
  const cuerpo = bloque(ctx, t.cuerpo, ANCHO, L.publicacion ? 42 : 48, 34, 2, 400, fam, 1.35);
  const extra = t.precio || t.insignia ? (L.publicacion ? 104 : 120) : 0;
  const tit = titulo(ctx, t.titulo, L.publicacion ? 104 : 124, 3, fam, L.h * 0.3);
  const ante = L.publicacion ? 40 : 46;
  const total = ante + 24 + tit.alto + 32 + extra + cuerpo.alto;
  let y = L.fin - 24 - total;
  y = antetitulo(ctx, t.antetitulo, y, p.suave, fam) + 24;
  y = pintar(ctx, tit, M, y, p.tinta) + 32;
  y = precioYPuntos(ctx, t, y, p, fam);
  pintar(ctx, cuerpo, M, y, p.suave);
}

/* ── La pieza completa ─────────────────────────────────────── */

export interface OpcionesDibujo {
  estilo: 'foto' | 'color' | 'tarjeta';
  formato: Formato;
}

/**
 * La pieza lista para enseñar, compartir y descargar. «Foto completa» y
 * «Foto en tarjeta» necesitan foto: sin ella sale con color liso.
 */
export async function dibujarPieza(tipo: TipoPieza, t: TextosPieza, m: MaterialEstado, o: OpcionesDibujo): Promise<HTMLCanvasElement> {
  const fam = await familia();
  L = medidas(o.formato);
  const canvas = document.createElement('canvas');
  canvas.width = L.w;
  canvas.height = L.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const estilo = m.foto ? o.estilo : 'color';

  if (estilo === 'foto' && m.foto) {
    const p: Paleta = { fondo: '#000000', tinta: '#FFFFFF', suave: '#EDE9E3', boton: m.accent, enBoton: sobre(m.accent) };
    fotoCompleta(ctx, t, m.foto, p, fam);
    cabecera(ctx, m, p, fam);
    pie(ctx, m, p, fam);
    return canvas;
  }

  const p = paleta(estilo === 'tarjeta' ? 'platillo' : tipo, m.accent);
  ctx.fillStyle = p.fondo;
  ctx.fillRect(0, 0, L.w, L.h);
  cabecera(ctx, m, p, fam);
  if (estilo === 'tarjeta' || tipo === 'platillo') conTarjeta(ctx, t, estilo === 'tarjeta' ? m.foto : null, p, m.accent, fam);
  else if (tipo === 'premio') premio(ctx, t, p, m.accent, fam);
  else if (tipo === 'bienvenida') bienvenida(ctx, t, p, m.accent, fam);
  else aviso(ctx, t, p, fam);
  pie(ctx, m, p, fam);
  return canvas;
}

/**
 * La foto por /img (mismo origen) o una del teléfono (`blob:`, también del
 * mismo origen); null si no hay o viene de otro sitio, que mancharía el canvas.
 */
export async function cargarFoto(src: string | null, ancho = 1080): Promise<HTMLImageElement | null> {
  const url = src?.startsWith('blob:') ? src : assetSrc(src, ancho);
  if (!url || !(url.startsWith('/') || url.startsWith('blob:'))) return null;
  return new Promise((resolve) => {
    const i = new window.Image();
    i.onload = () => resolve(i);
    i.onerror = () => resolve(null);
    i.src = url;
  });
}

/** Familia de letra para otras piezas (la tarjeta y el cartel firman con la misma). */
// La tarjetita de la bolsa (qr-art) escribe con las mismas reglas.
export { familia as familiaDeLetra, bloque, pintar, legible };
