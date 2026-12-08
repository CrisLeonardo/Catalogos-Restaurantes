/* ============================================================
   PIEZAS PARA EL ESTADO DE WHATSAPP (SOLO CLIENTE) — plan 2026-12-07
   ------------------------------------------------------------
   Un canvas de 1080 × 1920 por pieza (premio, platillo, bienvenida,
   «pide sin llamar»), con la paleta sacada del acento del restaurante.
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
import { LLAMADA, type IdPieza, type TextosPieza } from '@/lib/atrae-clientes';
import { dibujarHecho } from '@/lib/documents/marca-art';

export const ESTADO = { w: 1080, h: 1920 } as const;

export interface MaterialEstado {
  restaurantName: string;
  direccion: string;
  accent: string;
  logo: HTMLImageElement | null;
  /** Foto del platillo ya cargada (null = sin foto). */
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

function paleta(id: IdPieza, acento: string): Paleta {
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

/* ── Partes comunes ────────────────────────────────────────── */

const M = 64;          // margen
const ANCHO = ESTADO.w - M * 2;
const FIN_CONTENIDO = ESTADO.h - 380;

function cabecera(ctx: CanvasRenderingContext2D, m: MaterialEstado, p: Paleta, fam: string) {
  const d = 120, x = M, y = 64;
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
    ctx.font = `800 56px ${fam}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((m.restaurantName.trim()[0] ?? 'R').toUpperCase(), x + d / 2, y + d / 2 + 3);
  }
  ctx.restore();
  const b = bloque(ctx, m.restaurantName, ANCHO - d - 32, 52, 36, 1, 700, fam, 1.1);
  pintar(ctx, b, x + d + 32, y + (d - b.size) / 2, p.tinta);
}

function pie(ctx: CanvasRenderingContext2D, m: MaterialEstado, p: Paleta, fam: string) {
  const H = ESTADO.h, alto = 140, y = H - 340;
  ctx.fillStyle = p.boton;
  redondo(ctx, M, y, ANCHO, alto, alto / 2);
  ctx.fill();
  const b = bloque(ctx, LLAMADA, ANCHO - 96, 50, 34, 1, 700, fam, 1.1);
  pintar(ctx, b, ESTADO.w / 2, y + (alto - b.size) / 2, p.enBoton, 'center');
  const dir = bloque(ctx, m.direccion, ANCHO, 46, 30, 1, 600, fam, 1.1);
  pintar(ctx, dir, ESTADO.w / 2, H - 172, p.suave, 'center');
  dibujarHecho(ctx, ESTADO.w / 2, H - 64, 36, p.suave, fam);
}

function antetitulo(ctx: CanvasRenderingContext2D, texto: string, y: number, color: string, fam: string, align: CanvasTextAlign = 'left'): number {
  ctx.save();
  espaciado(ctx, 4);
  const b = bloque(ctx, texto.toUpperCase(), ANCHO, 42, 30, 1, 700, fam, 1.1);
  pintar(ctx, b, align === 'center' ? ESTADO.w / 2 : M, y, color, align);
  ctx.restore();
  return y + b.alto;
}

/** Título que cabe en el espacio que queda: baja de tamaño antes que salirse. */
function titulo(ctx: CanvasRenderingContext2D, texto: string, size: number, maxLineas: number, fam: string, disponible: number): Bloque {
  let b = bloque(ctx, texto, ANCHO, size, 72, maxLineas, 800, fam, 1.02);
  while (b.alto > disponible && b.size > 72) b = bloque(ctx, texto, ANCHO, b.size - 8, 72, maxLineas, 800, fam, 1.02);
  return b;
}

/* ── Las cuatro piezas ─────────────────────────────────────── */

function premio(ctx: CanvasRenderingContext2D, t: TextosPieza, p: Paleta, acento: string, fam: string) {
  let y = antetitulo(ctx, t.antetitulo, 330, p.suave, fam) + 40;
  const cuerpo = bloque(ctx, t.cuerpo, ANCHO, 54, 40, 3, 400, fam, 1.35);
  const tarjeta = 300;
  const tit = titulo(ctx, t.titulo, 132, 4, fam, FIN_CONTENIDO - y - cuerpo.alto - tarjeta - 100);
  y = pintar(ctx, tit, M, y, p.tinta) + 44;
  y = pintar(ctx, cuerpo, M, y, p.suave) + 56;

  const papel = p.tinta, letra = legible(mezcla(acento, '#000000', 0.75), papel);
  ctx.fillStyle = papel;
  redondo(ctx, M, y, ANCHO, tarjeta, 52);
  ctx.fill();
  ctx.fillStyle = letra;
  ctx.textAlign = 'left';
  ctx.font = `600 46px ${fam}`;
  ctx.fillText('Así se ve tu tarjeta', M + 48, y + 84);
  const barra = { x: M + 48, y: y + 124, w: ANCHO - 96, h: 40 };
  ctx.fillStyle = mezcla(acento, '#FFFFFF', 0.7);
  redondo(ctx, barra.x, barra.y, barra.w, barra.h, barra.h / 2);
  ctx.fill();
  const lleno = (contraste(acento, papel) ?? 0) >= 1.8 ? acento : mezcla(acento, '#000000', 0.35);
  const { lleva = 0, meta = 1 } = t.tarjeta ?? {};
  ctx.fillStyle = lleno;
  redondo(ctx, barra.x, barra.y, Math.max(barra.h, (barra.w * lleva) / meta), barra.h, barra.h / 2);
  ctx.fill();
  ctx.fillStyle = letra;
  ctx.font = `400 44px ${fam}`;
  ctx.fillText(`${lleva} de ${meta} · te faltan ${meta - lleva}`, M + 48, y + 246);
}

function platillo(ctx: CanvasRenderingContext2D, t: TextosPieza, m: MaterialEstado, p: Paleta, acento: string, fam: string) {
  let y = 330;
  if (m.foto) {
    const fx = M, fy = 232, fw = ANCHO, fh = 640;
    ctx.save();
    redondo(ctx, fx, fy, fw, fh, 56);
    ctx.clip();
    const r = Math.max(fw / m.foto.width, fh / m.foto.height);
    const w = m.foto.width * r, h = m.foto.height * r;
    ctx.drawImage(m.foto, fx + (fw - w) / 2, fy + (fh - h) / 2, w, h);
    ctx.restore();
    y = fy + fh + 64;
  }
  y = antetitulo(ctx, t.antetitulo, y, legible(mezcla(acento, '#FFFFFF', 0.45), p.fondo), fam) + 28;
  const cuerpo = bloque(ctx, t.cuerpo, ANCHO, 50, 36, m.foto ? 1 : 2, 400, fam, 1.35);
  const tit = titulo(ctx, t.titulo, m.foto ? 112 : 140, m.foto ? 2 : 4, fam, FIN_CONTENIDO - y - cuerpo.alto - 200);
  y = pintar(ctx, tit, M, y, p.tinta) + 36;

  if (t.precio) {
    ctx.font = `700 88px ${fam}`;
    ctx.fillStyle = p.tinta;
    ctx.textAlign = 'left';
    ctx.fillText(t.precio, M, y + 76);
    if (t.insignia) {
      ctx.font = `700 44px ${fam}`;
      const w = ctx.measureText(t.insignia).width + 64, h = 80;
      ctx.fillStyle = p.boton;
      redondo(ctx, ESTADO.w - M - w, y + 4, w, h, h / 2);
      ctx.fill();
      ctx.fillStyle = p.enBoton;
      ctx.textAlign = 'center';
      ctx.fillText(t.insignia, ESTADO.w - M - w / 2, y + 60);
    }
    y += 120;
  }
  pintar(ctx, cuerpo, M, y + 12, p.suave);
}

const REGALO = new Path2D('M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5M4 8h16a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z');

function bienvenida(ctx: CanvasRenderingContext2D, t: TextosPieza, p: Paleta, acento: string, fam: string) {
  const cx = ESTADO.w / 2, d = 200, top = 300;
  ctx.fillStyle = acento;
  ctx.beginPath();
  ctx.arc(cx, top + d / 2, d / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  const s = 4.2;
  ctx.translate(cx - 12 * s, top + d / 2 - 12 * s);
  ctx.scale(s, s);
  ctx.strokeStyle = sobre(acento);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(REGALO);
  ctx.restore();

  let y = top + d + 64;
  const cuerpo = bloque(ctx, t.cuerpo, ANCHO - 40, 54, 40, 3, 400, fam, 1.35);
  const caja = 340;
  const tit = titulo(ctx, t.titulo, 112, 4, fam, FIN_CONTENIDO - y - cuerpo.alto - caja - 90);
  y = pintar(ctx, tit, cx, y, p.tinta, 'center') + 36;
  y = pintar(ctx, cuerpo, cx, y, p.suave, 'center') + 54;

  if (t.pasos) {
    ctx.fillStyle = '#FFFFFF';
    redondo(ctx, M, y, ANCHO, caja, 44);
    ctx.fill();
    ctx.textAlign = 'left';
    t.pasos.forEach((paso, i) => {
      const base = y + 96 + i * 96;
      ctx.fillStyle = legible(mezcla(acento, '#000000', 0.6), '#FFFFFF');
      ctx.font = `800 54px ${fam}`;
      ctx.fillText(`${i + 1}`, M + 56, base);
      ctx.fillStyle = '#17161A';
      ctx.font = `500 54px ${fam}`;
      ctx.fillText(paso, M + 130, base);
    });
  }
}

function sinLlamar(ctx: CanvasRenderingContext2D, t: TextosPieza, p: Paleta, fam: string) {
  let y = antetitulo(ctx, t.antetitulo, 330, p.suave, fam) + 40;
  const pasos = 3 * 150;
  const tit = titulo(ctx, t.titulo, 140, 4, fam, FIN_CONTENIDO - y - pasos - 220);
  y = pintar(ctx, tit, M, y, p.tinta) + 40;
  const cuerpo = bloque(ctx, t.cuerpo, ANCHO, 54, 40, 2, 400, fam, 1.35);
  y = pintar(ctx, cuerpo, M, y, p.suave) + 64;
  (t.pasos ?? []).forEach((paso, i) => {
    const cy = y + 56 + i * 150;
    ctx.fillStyle = p.suave;
    ctx.beginPath();
    ctx.arc(M + 56, cy, 56, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = legible(p.fondo, p.suave);
    ctx.font = `800 52px ${fam}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${i + 1}`, M + 56, cy + 2);
    ctx.fillStyle = p.tinta;
    ctx.textAlign = 'left';
    const b = bloque(ctx, paso, ANCHO - 150, 56, 40, 1, 500, fam, 1.1);
    ctx.font = b.font;
    ctx.fillText(b.lineas[0] ?? '', M + 150, cy + 2);
    ctx.textBaseline = 'alphabetic';
  });
}

/** La pieza lista para enseñar y descargar. */
export async function dibujarEstado(id: IdPieza, t: TextosPieza, m: MaterialEstado): Promise<HTMLCanvasElement> {
  const canvas = document.createElement('canvas');
  canvas.width = ESTADO.w;
  canvas.height = ESTADO.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  const fam = await familia();
  const p = paleta(id, m.accent);

  ctx.fillStyle = p.fondo;
  ctx.fillRect(0, 0, ESTADO.w, ESTADO.h);
  cabecera(ctx, m, p, fam);
  if (id === 'premio') premio(ctx, t, p, m.accent, fam);
  else if (id === 'platillo') platillo(ctx, t, m, p, m.accent, fam);
  else if (id === 'bienvenida') bienvenida(ctx, t, p, m.accent, fam);
  else sinLlamar(ctx, t, p, fam);
  pie(ctx, m, p, fam);
  return canvas;
}

/** La foto del platillo por /img (mismo origen); null si no hay o viene de otro sitio. */
export async function cargarFoto(src: string | null): Promise<HTMLImageElement | null> {
  const url = assetSrc(src, 1080);
  if (!url || !url.startsWith('/')) return null;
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
