/* ============================================================
   ATRAE CLIENTES: QUÉ PIEZA TOCA Y QUÉ DICE (plan 2026-12-07)
   ------------------------------------------------------------
   Reglas puras, sin navegador, para las piezas del estado de WhatsApp y
   el mensaje de respuesta rápida:
     · catalogoDePiezas ... todas las que este restaurante puede publicar
                            (una por platillo, una por premio y los avisos)
                            sin prometer lo que tiene apagado (D5);
     · piezaSugerida ...... la que Leogin sugiere hoy; el dueño elige;
     · textosDePieza ...... lo que se escribe en la imagen;
     · aplicarEdicion ..... lo que el dueño cambió (texto, estilo, color);
     · textoParaAcompanar . el texto que se copia con la imagen;
     · mensajeWhatsApp .... la respuesta a «¿me manda el menú?»;
     · textosDeBolsa ...... la tarjetita para la bolsa (fase 2);
     · conOrigen .......... el enlace con la pieza que lo trajo (fase 4).
   El dibujo está en `lib/documents/estado-art.ts` y, el de la
   tarjetita, en `lib/documents/qr-art.ts`.
   Planes: docs/archivo/planes-cerrados/PLAN_ATRAE_CLIENTES_2026-12-07.md
   y docs/planes/PLAN_ATRAE_Y_PUNTOS_2026-12-08.md (galería y editor)
   ============================================================ */

import type { DayKey, HourExceptions, WeeklyHours } from '@/lib/hours';
import type { EstiloCarta } from '@/lib/en-linea-atrae';
import { esFormato, formatoGuardado, type FormatoId } from '@/lib/formato-ids';

/** De qué habla una pieza. */
export type TipoPieza = 'premio' | 'platillo' | 'bienvenida' | 'sin-llamar' | 'horario';

/** Los filtros de la galería. */
export type GrupoPieza = 'platillos' | 'premios' | 'avisos';

/* ── De dónde llegó el pedido (fase 4, migración 215) ───────────── */

/** La pieza que trajo al cliente; va en el enlace como `?o=`. */
export type Origen = 'estado' | 'bolsa' | 'ticket' | 'mensaje';

export const ORIGENES: readonly Origen[] = ['estado', 'bolsa', 'ticket', 'mensaje'];

export function esOrigen(x: unknown): x is Origen {
  return typeof x === 'string' && (ORIGENES as readonly string[]).includes(x);
}

/** El renglón de Métricas. `estado` cubre todo Redes: estados y publicaciones. */
export const NOMBRE_ORIGEN: Record<Origen, string> = {
  estado: 'Estados y publicaciones',
  bolsa: 'Tarjetitas de la bolsa',
  ticket: 'Recibo de caja',
  mensaje: 'Mensaje de WhatsApp',
};

const POR_ORIGEN: Record<Origen, string> = {
  estado: 'tus estados y publicaciones',
  bolsa: 'las tarjetitas de la bolsa',
  ticket: 'el recibo de caja',
  mensaje: 'tu mensaje',
};

/** «12 pedidos llegaron por tu mensaje en los últimos 30 días»; null en cero (nada de resúmenes en cero). */
export function fraseDeOrigen(o: Origen, pedidos: number, dias: number): string | null {
  if (!(pedidos > 0)) return null;
  const cuantos = pedidos === 1 ? '1 pedido llegó' : `${pedidos} pedidos llegaron`;
  return `${cuantos} por ${POR_ORIGEN[o]} en los últimos ${dias} días`;
}

const EN_CORTO: Record<Origen, string> = { estado: 'tus publicaciones', bolsa: 'las tarjetitas', ticket: 'el recibo', mensaje: 'tu mensaje' };

/** Lo mismo en un renglón, para la fila de pestañas de la computadora: «13 pedidos por las tarjetitas y 10 por el recibo en 30 días». */
export function resumenDeOrigenes(trajo: readonly { origen: Origen; pedidos: number }[], dias: number): string | null {
  const con = trajo.filter((t) => t.pedidos > 0);
  if (!con.length) return null;
  const partes = con.map((t, i) => `${t.pedidos}${i ? '' : t.pedidos === 1 ? ' pedido' : ' pedidos'} por ${EN_CORTO[t.origen]}`);
  return `${partes.join(' y ')} en ${dias} días`;
}

/**
 * El enlace con su origen: `https://x.distleogin.com?o=estado`. Solo lleva
 * el nombre de la pieza, nada del cliente. Lo que se lee impreso (la
 * dirección) sigue limpio; esto va en lo que se toca o se escanea.
 */
export function conOrigen(enlace: string, o: Origen): string {
  const [base, hash = ''] = enlace.split('#');
  const sep = base.includes('?') ? '&' : '?';
  return `${base}${sep}o=${o}${hash ? `#${hash}` : ''}`;
}

/* ── Las piezas (plan 2026-12-08: galería en lugar de azar) ─────── */

export const NOMBRE_TIPO: Record<TipoPieza, string> = {
  premio: 'Premio',
  platillo: 'Platillo',
  bienvenida: 'Bienvenida',
  'sin-llamar': 'Pide en línea',
  horario: 'Horario de hoy',
};

export const GRUPOS: readonly { id: GrupoPieza; nombre: string }[] = [
  { id: 'platillos', nombre: 'Platillos' },
  { id: 'premios', nombre: 'Premios' },
  { id: 'avisos', nombre: 'Avisos' },
];

export interface LealtadAtrae {
  /** `earn_rate` puntos por cada `earn_amount` quetzales. */
  puntosPorMonto: number;
  monto: number;
  /** El monto ya escrito como precio («Q10»). */
  montoTexto: string;
  /** El premio más fácil de alcanzar (el de menos puntos con existencias). */
  premio: { titulo: string; puntos: number } | null;
  /** Puntos de regalo al pedir por primera vez con cuenta (0 = no hay). */
  bienvenida: number;
  /** El primer pedido con cuenta suma el doble. */
  primerDoble: boolean;
}

export interface PlatilloAtrae {
  id: string;
  nombre: string;
  /** El precio ya escrito con el formato del restaurante («Q48.00»). */
  precioTexto: string;
  /** La foto tal como está guardada; el dibujo decide si puede usarla. */
  foto: string | null;
  /** Puntos que da (los propios del platillo o la regla general); null sin Lealtad. */
  puntos: number | null;
  /** Es el más pedido de la semana. */
  masPedido: boolean;
  /** Su lugar entre los más pedidos de la semana (0 = el primero); null si no está. */
  lugar?: number | null;
  /** Entró a la carta en los últimos 14 días. */
  nuevo: boolean;
  /** Las porciones que marca su existencia; null si no la lleva (o si se acabó). */
  quedan?: number | null;
  /** El primer renglón de su descripción. */
  linea?: string;
  /** La descripción que cabe en un cartel. */
  descripcion?: string;
  /** Lo que lleva, uno por uno, si su descripción lo enumera. */
  trae?: string[];
  /** La sección de la carta donde está: ayuda a saber qué platillo es. */
  categoria?: string | null;
  /** Su precio sale de sumar partes: la oferta no se puede cobrar sola. */
  precioSuma?: boolean;
  /** Es un combo: lo que trae. El `id` es el de un platillo de la carta si el combo se armó aquí. */
  partes?: { id: string; nombre: string }[];
}

export interface PremioAtrae {
  id: string;
  titulo: string;
  puntos: number;
  /** La propia del premio o la del platillo. */
  foto: string | null;
  /** Lo que cuesta ese platillo en la carta («Q25»); null si el premio no es uno, o no está a la venta. */
  antes?: string | null;
}

export interface DatosAtrae {
  restaurantName: string;
  /** Lo que se lee: «rincon502.distleogin.com». */
  direccion: string;
  /** Lo que se toca: «https://rincon502.distleogin.com». */
  enlace: string;
  /** Pedidos en línea encendidos con para llevar o a domicilio. */
  enLinea: boolean;
  llevar: boolean;
  domicilio: boolean;
  /** null = Lealtad apagada o sin nada que canjear. */
  lealtad: LealtadAtrae | null;
  /** Todos los platillos activos: los de foto primero, los más pedidos delante. */
  platillos: PlatilloAtrae[];
  /** Los premios activos con existencias (vacío sin Lealtad o con el catálogo apagado). */
  premios: PremioAtrae[];
  /** Lo que escribieron los clientes que dieron cinco estrellas, para «Lo dijo un cliente». */
  resenas?: { texto: string; quien: string | null }[];
  /** Esta persona puede dejar puesta en la carta la oferta de «La hora del antojo» (221). */
  cobraOferta?: boolean;
  /** Esta persona puede agregar platillos: «El combo» se crea desde su cartel. */
  creaCombos?: boolean;
  /** El horario semanal, para «Hoy abrimos…»; null sin horario. */
  horario: { semana: WeeklyHours | null; excepciones: HourExceptions | null; zona: string } | null;
  /** El color de su marca, para el cartel que lo quiera. */
  acento?: string;
  /** La letra y los colores de su carta: con ellos salen los carteles de «Pide en línea». */
  estilo?: EstiloCarta;
  /** El id del restaurante si tiene logo que poner en el cartel; null si no. */
  logoDe?: string | null;
}

/** Hay puntos que prometer: Lealtad encendida, pedidos en línea y un premio que canjear. */
export function hayPuntos(d: DatosAtrae): d is DatosAtrae & { lealtad: LealtadAtrae & { premio: { titulo: string; puntos: number } } } {
  return d.enLinea && !!d.lealtad && !!d.lealtad.premio && d.lealtad.premio.puntos > 0;
}

export interface Pieza {
  /** Única y estable: «platillo:<id>», «premio:<id>», «bienvenida»… Con ella se guardan los cambios. */
  clave: string;
  tipo: TipoPieza;
  grupo: GrupoPieza;
  /** Cómo se nombra en la galería. */
  nombre: string;
  foto: string | null;
  /** El platillo o el premio del que habla. */
  ref?: string;
  /** Platillo: su sección de la carta. */
  categoria?: string | null;
  /** Platillo: su descripción enumera lo que lleva. */
  trae?: true;
  /** Horario: «De 11 a. m. a 9 p. m.». */
  texto?: string;
}

/** «11:00» → «11 a. m.», «21:30» → «9:30 p. m.» */
export function hora12(hhmm: string): string {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!m) return hhmm;
  const h = Number(m[1]) % 24, min = m[2];
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${min === '00' ? '' : `:${min}`} ${h < 12 ? 'a. m.' : 'p. m.'}`;
}

/** Los turnos de la fecha dada; vacío si cierra o no hay horario. */
export function tramosDelDia(h: DatosAtrae['horario'], fecha: Date): [string, string][] {
  if (!h) return [];
  const clave = `${fecha.getFullYear()}-${String(fecha.getMonth() + 1).padStart(2, '0')}-${String(fecha.getDate()).padStart(2, '0')}`;
  return h.excepciones?.[clave] ?? h.semana?.[String(fecha.getDay()) as DayKey] ?? [];
}

/** A esa hora (de 0 a 24) de ese día está abierto; sin horario puesto no se sabe, y se toma como que sí. */
export function abiertoA(h: DatosAtrae['horario'], fecha: Date, hora: number): boolean {
  if (!h?.semana) return true;
  const enHoras = (t: string) => Number(t.slice(0, 2)) + Number(t.slice(3, 5)) / 60;
  return tramosDelDia(h, fecha).some(([a, c]) => { const de = enHoras(a), al = enHoras(c); return al > de ? hora >= de && hora < al : hora >= de || hora < al; });
}

/** El horario de la fecha dada («De 11 a. m. a 9 p. m.»); null si cierra o no hay horario. */
export function horarioDelDia(h: DatosAtrae['horario'], fecha: Date): string | null {
  const tramos = tramosDelDia(h, fecha);
  if (!tramos.length) return null;
  return tramos.map(([a, c]) => `de ${hora12(a)} a ${hora12(c)}`).join(' y ').replace(/^d/, 'D');
}

/**
 * Todas las piezas que este restaurante puede publicar, sin prometer lo que
 * tiene apagado (D5): una por platillo, una por premio y los avisos. Los
 * platillos con foto van primero; los que no tienen, al final.
 */
export function catalogoDePiezas(d: DatosAtrae, fecha: Date): Pieza[] {
  const conFoto = d.platillos.filter((p) => p.foto);
  const sinFoto = d.platillos.filter((p) => !p.foto);
  const platillo = (p: PlatilloAtrae): Pieza => ({ clave: `platillo:${p.id}`, tipo: 'platillo', grupo: 'platillos', nombre: p.nombre, foto: p.foto, ref: p.id, ...(p.categoria ? { categoria: p.categoria } : {}), ...(p.trae?.length ? { trae: true as const } : {}) });
  const premios: Pieza[] = hayPuntos(d)
    ? d.premios.filter((p) => p.puntos > 0).map((p) => ({ clave: `premio:${p.id}`, tipo: 'premio', grupo: 'premios', nombre: premioGratis(p.titulo), foto: p.foto, ref: p.id }))
    : [];
  const avisos: Pieza[] = [];
  if (hayPuntos(d) && (d.lealtad.bienvenida > 0 || d.lealtad.primerDoble)) {
    avisos.push({ clave: 'bienvenida', tipo: 'bienvenida', grupo: 'avisos', nombre: d.lealtad.bienvenida > 0 ? `${puntosTexto(d.lealtad.bienvenida)} de regalo` : 'Primer pedido doble', foto: null });
  }
  const horario = horarioDelDia(d.horario, fecha);
  if (horario) avisos.push({ clave: 'horario', tipo: 'horario', grupo: 'avisos', nombre: `Hoy abrimos ${horario.charAt(0).toLowerCase()}${horario.slice(1)}`, foto: null, texto: horario });
  avisos.push({ clave: 'sin-llamar', tipo: 'sin-llamar', grupo: 'avisos', nombre: d.enLinea ? NOMBRE_TIPO['sin-llamar'] : 'Mira nuestra carta', foto: null });
  return [...conFoto.map(platillo), ...premios, ...avisos, ...sinFoto.map(platillo)];
}

/* Lunes el premio, a media semana un platillo, el fin de semana la
   bienvenida (gente nueva que pide por primera vez). */
const POR_DIA: Record<number, TipoPieza> = {
  0: 'bienvenida', 1: 'premio', 2: 'sin-llamar', 3: 'platillo', 4: 'platillo', 5: 'premio', 6: 'bienvenida',
};

/** Día del año: hace que el platillo o el premio sugerido cambie cada día. */
function diaDelAnio(f: Date): number {
  return Math.floor((Date.UTC(f.getFullYear(), f.getMonth(), f.getDate()) - Date.UTC(f.getFullYear(), 0, 0)) / 86_400_000);
}

/**
 * La que Leogin sugiere hoy (la etiqueta «Hoy» de la galería y la tarjeta
 * de Hoy). Del tipo que toca ese día, rotando entre los de ese tipo; los
 * platillos sin foto no se sugieren. El dueño siempre puede elegir otra.
 */
export function piezaSugerida(piezas: readonly Pieza[], fecha: Date): Pieza | null {
  if (!piezas.length) return null;
  const n = diaDelAnio(fecha);
  const vale = (p: Pieza) => p.tipo !== 'platillo' || !!p.foto;
  const delDia = piezas.filter((p) => p.tipo === POR_DIA[fecha.getDay()] && vale(p));
  if (delDia.length) return delDia[n % delDia.length];
  const candidatas = piezas.filter(vale);
  return (candidatas.length ? candidatas : piezas)[n % (candidatas.length || piezas.length)];
}

const puntosTexto = (n: number) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

/** «Horchata» → «horchata» dentro de una frase; «Coca-Cola» se queda igual. */
export function enFrase(t: string): string {
  const primera = t.split(/\s+/)[0] ?? '';
  // «Doble Bacon» está escrito como nombre propio: «doble Bacon» se vería mal.
  if (/\s\p{Lu}\p{Ll}/u.test(t)) return t;
  return primera.slice(1) === primera.slice(1).toLowerCase() ? t.charAt(0).toLowerCase() + t.slice(1) : t;
}

/** «Horchata» → «Horchata gratis»; «Postre gratis» se queda igual. */
export function premioGratis(titulo: string): string {
  const t = titulo.trim();
  return /\bgratis\b/i.test(t) ? t : `${t} gratis`;
}

export function modosDeEntrega(d: Pick<DatosAtrae, 'llevar' | 'domicilio'>): string {
  if (d.llevar && d.domicilio) return 'a domicilio o para llevar';
  return d.domicilio ? 'a domicilio' : 'para llevar';
}

export interface TextosPieza {
  /** La línea chica de arriba. */
  antetitulo: string;
  titulo: string;
  cuerpo: string;
  /** Premio: el ejemplo de la tarjeta («70 de 100 · te faltan 30»). */
  tarjeta?: { lleva: number; meta: number };
  /** Platillo: precio y puntos. */
  precio?: string;
  insignia?: string;
  /** Bienvenida y «Pide sin llamar»: tres pasos. */
  pasos?: [string, string, string];
}

/** Siempre igual, al pie: en un estado el QR no se puede escanear. */
export const LLAMADA = 'Responde «MENÚ» y te mandamos el enlace';

export function textosDePieza(p: Pieza, d: DatosAtrae): TextosPieza {
  if (p.tipo === 'premio' && hayPuntos(d)) {
    const premio = d.premios.find((x) => x.id === p.ref) ?? { titulo: d.lealtad.premio.titulo, puntos: d.lealtad.premio.puntos };
    const { puntosPorMonto, montoTexto } = d.lealtad;
    return {
      antetitulo: 'Tu premio te espera',
      titulo: `${premioGratis(premio.titulo)} con ${puntosTexto(premio.puntos)}`,
      cuerpo: `Cada ${montoTexto} que pides en nuestra carta en línea te da ${puntosTexto(puntosPorMonto)}.`,
      tarjeta: { lleva: Math.round(premio.puntos * 0.7), meta: premio.puntos },
    };
  }
  const plato = p.tipo === 'platillo' ? d.platillos.find((x) => x.id === p.ref) : undefined;
  if (plato) {
    return {
      antetitulo: plato.nuevo ? 'Nuevo en la carta' : plato.masPedido ? 'El más pedido de la semana' : 'De nuestra cocina',
      titulo: plato.nombre,
      cuerpo: d.enLinea ? `Pídelo sin llamar: ${modosDeEntrega(d)}.` : 'Míralo con foto en nuestra carta.',
      precio: plato.precioTexto,
      insignia: hayPuntos(d) && plato.puntos && plato.puntos > 0 ? `+${puntosTexto(plato.puntos)}` : undefined,
    };
  }
  if (p.tipo === 'bienvenida' && hayPuntos(d)) {
    const { bienvenida } = d.lealtad;
    return {
      antetitulo: 'Si es tu primera vez',
      titulo: bienvenida > 0
        ? `${puntosTexto(bienvenida)} de regalo en tu primer pedido`
        : 'Tu primer pedido suma el doble de puntos',
      cuerpo: 'Entra con tu cuenta de Google al pedir y empiezas con ventaja.',
      pasos: ['Abre la carta', 'Entra con Google', 'Pide y suma'],
    };
  }
  if (p.tipo === 'horario' && p.texto) {
    return {
      antetitulo: 'Hoy abrimos',
      titulo: p.texto,
      cuerpo: d.enLinea ? `Pide ${modosDeEntrega(d)} desde tu teléfono, sin esperar a que contesten.` : 'Mira la carta con fotos y precios antes de venir.',
    };
  }
  if (d.enLinea) {
    return {
      antetitulo: `${d.restaurantName} en línea`,
      titulo: 'Sin esperar a que contesten',
      cuerpo: `Pide ${modosDeEntrega(d)} desde tu teléfono.`,
      pasos: ['Mira las fotos y los precios', 'Elige a tu gusto', 'Sigue tu pedido en vivo'],
    };
  }
  return {
    antetitulo: d.restaurantName,
    titulo: 'Nuestra carta, con fotos y precios',
    cuerpo: 'Elige con calma antes de venir.',
    pasos: ['Mira las fotos', 'Conoce los precios', 'Elige antes de venir'],
  };
}

/** El texto que se copia o se comparte junto con la imagen. */
export function textoParaAcompanar(p: Pieza, datos: DatosAtrae): string {
  const d = { ...datos, enlace: conOrigen(datos.enlace, 'estado') };
  if (p.tipo === 'premio' && hayPuntos(d)) {
    const premio = d.premios.find((x) => x.id === p.ref);
    return `Junta puntos y llévate ${enFrase(premioGratis(premio?.titulo ?? d.lealtad.premio.titulo))} 🎁 Pide aquí: ${d.enlace}`;
  }
  const plato = p.tipo === 'platillo' ? d.platillos.find((x) => x.id === p.ref) : undefined;
  if (plato) {
    return d.enLinea
      ? `${plato.nombre} a ${plato.precioTexto}. Pídelo sin llamar: ${d.enlace}`
      : `${plato.nombre} a ${plato.precioTexto}. Míralo en nuestra carta: ${d.enlace}`;
  }
  if (p.tipo === 'bienvenida' && hayPuntos(d)) {
    return d.lealtad.bienvenida > 0
      ? `Tu primer pedido con nosotros trae ${puntosTexto(d.lealtad.bienvenida)} de regalo 🎁 Pide aquí: ${d.enlace}`
      : `Tu primer pedido con nosotros suma el doble de puntos 🎁 Pide aquí: ${d.enlace}`;
  }
  if (p.tipo === 'horario' && p.texto) {
    // «10 p. m.» ya trae su punto.
    return `Hoy abrimos ${enFrase(p.texto).replace(/\.$/, '')}. ${d.enLinea ? 'Pide aquí' : 'Mira la carta'}: ${d.enlace}`;
  }
  return d.enLinea
    ? `Pide sin llamar y sin esperar: ${d.enlace}`
    : `Mira nuestra carta con fotos y precios: ${d.enlace}`;
}

/* ── Lo que el dueño cambia de una pieza (D1: se guarda en el aparato) ── */

/** Foto que llena la imagen, color liso o foto en una tarjeta. */
export type Estilo = 'foto' | 'color' | 'tarjeta';

export const NOMBRE_ESTILO: Record<Estilo, string> = { foto: 'Foto completa', color: 'Color liso', tarjeta: 'Foto en tarjeta' };

/** Los colores que se ofrecen además del de la marca: oscuros, para que el texto claro se lea. */
export const COLORES_EXTRA = ['#1F6F5C', '#2F3A8F', '#8E2C48', '#17161A'] as const;

export interface Encuadre { z: number; x: number; y: number }

/** Más cerca que esto, cualquier foto sale borrosa. */
export const ACERCA_MAXIMO = 2.5;

const entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** Un encuadre dentro de sus límites; undefined si es el de siempre o no se entiende. */
export function limpiarEncuadre(x: unknown): Encuadre | undefined {
  const e = x as Partial<Encuadre> | null | undefined;
  if (!e || ![e.z, e.x, e.y].every((n) => typeof n === 'number' && Number.isFinite(n))) return undefined;
  const limpio = { z: entre(e.z!, 1, ACERCA_MAXIMO), x: entre(e.x!, 0, 1), y: entre(e.y!, 0, 1) };
  return limpio.z === 1 && limpio.x === 0.5 && limpio.y === 0.5 ? undefined : limpio;
}

export interface Edicion {
  antetitulo?: string;
  titulo?: string;
  estilo?: Estilo;
  /** 0 = el de la marca; 1–4 = `COLORES_EXTRA`. */
  color?: number;
  verPrecio?: boolean;
  verPuntos?: boolean;
  /** Otra foto de la carta (id del platillo). */
  fotoDe?: string;
  /** Uno de los formatos o el diseño clásico; sin elegir, el del día (`formatoDePieza`). */
  formato?: FormatoId | 'clasico';
  /** La frase de cada formato: la que cabe en uno no cabe en otro. */
  frases?: Partial<Record<FormatoId, string>>;
  /** El color de cada formato: 0 = el de la marca, 1… = los suyos (`lib/colores-atrae.ts`). Sin él, el que le va a la foto. */
  tonos?: Partial<Record<FormatoId, number>>;
  /** Cuánto se acerca la foto y qué punto queda al centro (de 0 a 1). */
  encuadre?: Encuadre;
  /** false = la foto tal como está; si no, se le corrige la luz. */
  luz?: boolean;
  /** Los otros platillos del cartel (la otra mitad, los del menú, los de «¿Cuál va hoy?»): sus ids. */
  otros?: string[];
  /** Los que salen con los colores de su carta: el que escogió (0 = el suyo) vale para todos los diseños. En «Pide en línea», también la frase. */
  enLinea?: { frase?: string; color?: number; /** El renglón de abajo de lo que se imprime. */ nota?: string };
}

/** El estilo con que sale una pieza que nadie ha tocado. */
export function estiloInicial(p: Pieza, hayFoto: boolean): Estilo {
  if (!hayFoto) return 'color';
  return p.tipo === 'platillo' ? 'foto' : 'tarjeta';
}

/** Los estilos que caben: sin foto, solo color. */
export function estilosPosibles(hayFoto: boolean): Estilo[] {
  return hayFoto ? ['foto', 'color', 'tarjeta'] : ['color'];
}

export function colorDe(e: Edicion | undefined, marca: string): string {
  const i = e?.color ?? 0;
  return i > 0 && i <= COLORES_EXTRA.length ? COLORES_EXTRA[i - 1] : marca;
}

/** Los textos con lo que el dueño cambió. Un campo vacío vuelve al original. */
export function aplicarEdicion(t: TextosPieza, e: Edicion | undefined): TextosPieza {
  if (!e) return t;
  const out: TextosPieza = { ...t };
  if (e.antetitulo?.trim()) out.antetitulo = e.antetitulo.trim();
  if (e.titulo?.trim()) out.titulo = e.titulo.trim();
  if (e.verPrecio === false) out.precio = undefined;
  if (e.verPuntos === false) { out.insignia = undefined; out.tarjeta = undefined; }
  return out;
}

const MAX_TEXTO = 90;

/** Su frase nombra un día o una comida («Mamá no cocina el 10 de mayo», «Ya está la cena»): guardada, otro día mentiría. */
const DE_ESE_DIA: ReadonlySet<FormatoId> = new Set(['fechas', 'viernes', 'yaesta']);
/** Lo mismo con un grito que dice el día: «Ya es viernes.» */
const DICE_EL_DIA = /\b(lunes|martes|miércoles|jueves|viernes|sábado|domingo)\b/i;

/** Lo guardado en el aparato, limpio: lo que no se entiende se descarta. */
export function leerEdiciones(raw: unknown): Record<string, Edicion> {
  if (!raw || typeof raw !== 'object') return {};
  const out: Record<string, Edicion> = {};
  for (const [clave, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!v || typeof v !== 'object' || clave.length > 80) continue;
    const x = v as Record<string, unknown>;
    const e: Edicion = {};
    if (typeof x.antetitulo === 'string') e.antetitulo = x.antetitulo.slice(0, MAX_TEXTO);
    if (typeof x.titulo === 'string') e.titulo = x.titulo.slice(0, MAX_TEXTO);
    if (x.estilo === 'foto' || x.estilo === 'color' || x.estilo === 'tarjeta') e.estilo = x.estilo;
    if (typeof x.color === 'number' && Number.isInteger(x.color) && x.color >= 0 && x.color <= COLORES_EXTRA.length) e.color = x.color;
    if (typeof x.verPrecio === 'boolean') e.verPrecio = x.verPrecio;
    if (typeof x.verPuntos === 'boolean') e.verPuntos = x.verPuntos;
    if (typeof x.fotoDe === 'string' && x.fotoDe.length <= 64) e.fotoDe = x.fotoDe;
    const formato = x.formato === 'clasico' ? 'clasico' : formatoGuardado(x.formato);
    if (formato) e.formato = formato;
    const frases: Partial<Record<FormatoId, string>> = {};
    if (x.frases && typeof x.frases === 'object') {
      for (const [f, t] of Object.entries(x.frases)) if (esFormato(f) && !DE_ESE_DIA.has(f) && typeof t === 'string' && t && !(f === 'grito' && DICE_EL_DIA.test(t))) frases[f] = t.slice(0, MAX_TEXTO);
    }
    if (Object.keys(frases).length) e.frases = frases;
    if (x.tonos && typeof x.tonos === 'object') {
      const tonos: Partial<Record<FormatoId, number>> = {};
      for (const [f, n] of Object.entries(x.tonos)) if (esFormato(f) && typeof n === 'number' && Number.isInteger(n) && n >= 0 && n <= 9) tonos[f] = n;
      if (Object.keys(tonos).length) e.tonos = tonos;
    }
    const encuadre = limpiarEncuadre(x.encuadre);
    if (encuadre) e.encuadre = encuadre;
    if (x.luz === false) e.luz = false;
    if (Array.isArray(x.otros) && x.otros.length <= 3 && x.otros.every((o) => typeof o === 'string' && o.length <= 64)) e.otros = x.otros as string[];
    const enLinea = leerEnLinea(x.enLinea);
    if (enLinea) e.enLinea = enLinea;
    if (Object.keys(e).length) out[clave] = e;
  }
  return out;
}

function leerEnLinea(raw: unknown): Edicion['enLinea'] {
  if (!raw || typeof raw !== 'object') return undefined;
  const x = raw as Record<string, unknown>, e: NonNullable<Edicion['enLinea']> = {};
  if (typeof x.frase === 'string' && x.frase) e.frase = x.frase.slice(0, MAX_TEXTO);
  if (typeof x.nota === 'string' && x.nota) e.nota = x.nota.slice(0, MAX_TEXTO);
  if (typeof x.color === 'number' && Number.isInteger(x.color) && x.color > 0 && x.color <= 9) e.color = x.color;
  return Object.keys(e).length ? e : undefined;
}

/** Dónde se guardan los cambios de las piezas en este aparato. */
export const claveEdiciones = (restaurantId: string) => `leogin:atrae-ediciones:${restaurantId}`;

/**
 * La respuesta rápida para «¿me manda el menú?». Sin firma de Leogin: es la
 * voz del restaurante, y la dirección ya dice distleogin.com.
 */
export function mensajeWhatsApp(datos: DatosAtrae): string {
  const d = { ...datos, enlace: conOrigen(datos.enlace, 'mensaje') };
  const inicio = `¡Hola! Aquí está nuestra carta con fotos y precios: ${d.enlace}`;
  if (hayPuntos(d)) {
    const { premio, bienvenida } = d.lealtad;
    const extra = bienvenida > 0 ? ` Y en tu primer pedido te regalamos ${puntosTexto(bienvenida)}.` : '';
    return `${inicio}\n\nSi pides desde ahí juntas puntos: con ${puntosTexto(premio.puntos)} te llevas ${enFrase(premioGratis(premio.titulo))} 🎁${extra}`;
  }
  if (d.enLinea) return `${inicio}\n\nPuedes pedir desde ahí ${modosDeEntrega(d)}, sin esperar a que te contestemos.`;
  return inicio;
}

export interface TextosBolsa { titulo: string; cuerpo: string }

/**
 * La tarjetita que va en la bolsa de los pedidos que no entraron por la
 * carta (teléfono, mostrador, una app con comisión). Aquí el QR sí sirve:
 * está en papel. Sin pedidos en línea solo invita a ver la carta.
 */
export function textosDeBolsa(d: DatosAtrae): TextosBolsa {
  if (hayPuntos(d)) {
    const { premio } = d.lealtad;
    return {
      titulo: 'Tu próximo pedido, directo con nosotros',
      cuerpo: `Sin llamar y ganas puntos: con ${puntosTexto(premio.puntos)}, ${enFrase(premioGratis(premio.titulo))}.`,
    };
  }
  if (d.enLinea) {
    return {
      titulo: 'Tu próximo pedido, directo con nosotros',
      cuerpo: `Sin llamar: pide ${modosDeEntrega(d)} desde tu teléfono.`,
    };
  }
  return { titulo: 'Nuestra carta, siempre a mano', cuerpo: 'Escanea y mira las fotos y los precios.' };
}

/* ── Pie del recibo de caja (fase 3) ─────────────────────────────── */

/** Columnas del pie: caben en una impresora de 58 mm (32) sin partirse feo. */
export const COLUMNAS_PIE = 32;

/** Parte un texto en renglones de `cols` como máximo, sin cortar palabras. */
export function partir(texto: string, cols = COLUMNAS_PIE): string[] {
  const out: string[] = [];
  let actual = '';
  for (const p of texto.split(/\s+/).filter(Boolean)) {
    const prueba = actual ? `${actual} ${p}` : p;
    if (prueba.length <= cols || !actual) actual = prueba;
    else { out.push(actual); actual = p; }
  }
  if (actual) out.push(actual);
  return out;
}

export interface DatosPieRecibo {
  /** Puntos que da este pedido con la regla real; null si no se pudieron leer. */
  puntos: number | null;
  /** El cliente del pedido tiene cuenta de Google enlazada (suma puntos). */
  cuenta: { saldo: number; yaSumado: boolean } | null;
  /** Lo tomó el personal (mesero, mostrador, teléfono); si no, lo pidió el cliente desde la carta. */
  delPersonal: boolean;
  premio: { titulo: string; puntos: number };
  /** Lo que codifica el QR y lo que se lee. */
  enlace: string;
  direccion: string;
}

export interface PieRecibo {
  /** Renglones en negrita, arriba. */
  titulo: string[];
  /** El QR (solo en la invitación: quien ya tiene cuenta ya sabe dónde pedir). */
  qr: string | null;
  /** Renglones de abajo: la dirección y el premio. */
  detalle: string[];
}

/**
 * El pie del recibo según quién compró (plan Atrae clientes §4.4):
 *   · cliente con cuenta → cuánto suma, cuánto lleva y cuánto le falta;
 *   · venta del personal sin cuenta → lo que habría ganado pidiendo en línea;
 *   · pedido en línea sin cuenta → lo que habría ganado entrando con Google.
 * Sin cifra (puntos desconocidos o cero) queda la invitación sola. Quien
 * llama decide si hay pie: Lealtad encendida, pedidos en línea, un premio
 * y el interruptor de Impresión.
 */
export function pieDeRecibo(d: DatosPieRecibo): PieRecibo {
  const p = d.puntos !== null && d.puntos > 0 ? d.puntos : null;
  const premio = enFrase(d.premio.titulo.trim());
  const meta = `Con ${puntosTexto(d.premio.puntos)}: ${enFrase(premioGratis(d.premio.titulo))}`;

  if (d.cuenta) {
    const lleva = d.cuenta.saldo + (p && !d.cuenta.yaSumado ? p : 0);
    const falta = d.premio.puntos - lleva;
    return {
      titulo: partir(p ? `Sumas ${puntosTexto(p)} · llevas ${lleva}` : `Llevas ${puntosTexto(lleva)}`),
      qr: null,
      detalle: [
        ...partir(falta > 0 ? `Te faltan ${falta} para tu ${premio}` : `Ya te alcanza para tu ${premio}`),
        ...partir(d.direccion),
      ],
    };
  }

  const titulo = !p
    ? 'Pide en línea y junta puntos'
    : d.delPersonal
      ? `Pidiendo en línea, esta compra te habría dado ${puntosTexto(p)}`
      : `Con tu cuenta de Google, este pedido te habría dado ${puntosTexto(p)}`;
  return { titulo: partir(titulo), qr: conOrigen(d.enlace, 'ticket'), detalle: [...partir(d.direccion), ...partir(meta)] };
}

/**
 * ¿Sale el pie en el recibo? Encendido salvo que el dueño lo apague en
 * Impresión (`module_settings.loyalty.pieRecibo = false`): así no hace
 * falta migración y lo nuevo llega encendido a quien ya tiene Lealtad.
 */
export function pieReciboEncendido(moduleSettings: unknown): boolean {
  const lealtad = (moduleSettings as { loyalty?: { pieRecibo?: unknown } } | null)?.loyalty;
  return lealtad?.pieRecibo !== false;
}

/** Puntos que da un platillo: los suyos o la regla general (misma regla que `puntosDelPedido`). */
export function puntosDelPlatillo(precio: number, propios: number | null | undefined, puntosPorMonto: number, monto: number): number {
  if (propios !== null && propios !== undefined) return Math.max(0, Math.floor(Number(propios)));
  if (!(monto > 0)) return 0;
  return Math.max(0, Math.floor((precio * puntosPorMonto) / monto));
}

/* ── Recordatorio en Hoy (fase 5) ───────────────────────────────── */

/**
 * El último día de negocio (`AAAA-MM-DD`) en que el restaurante compartió
 * o descargó una pieza, o dijo «Hoy no». Vive en
 * `module_settings.atrae.listoEl`: es del restaurante, no del aparato, y
 * no hace falta migración.
 */
export function listoElDe(moduleSettings: unknown): string | null {
  const v = (moduleSettings as { atrae?: { listoEl?: unknown } } | null)?.atrae?.listoEl;
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null;
}

/** ¿Hoy toca recordarle? Sí, salvo que ya quedó listo este mismo día. */
export function tocaRecordar(listoEl: string | null, hoy: string): boolean {
  return listoEl !== hoy;
}

/* ── Redes en dos pasos: primero qué publicar, luego cuál (maqueta
   docs/diseno/MAQUETA_QUE_PIDAN_POR_LEOGIN_2026-12-08.html §3) ── */

export interface TipoDePublicacion {
  tipo: TipoPieza;
  nombre: string;
  /** «37 en tu carta», «Para gente nueva»… */
  detalle: string;
  /** La que se enseña de muestra en el mosaico. */
  muestra: Pieza;
  /** Todas las de ese tipo: con más de una, se elige cuál. */
  piezas: Pieza[];
}

const DETALLE_TIPO: Record<TipoPieza, (n: number) => string> = {
  platillo: (n) => `${n} en tu carta`,
  premio: (n) => (n === 1 ? 'Con puntos' : `${n} premios`),
  bienvenida: () => 'Para gente nueva',
  'sin-llamar': () => 'Que todos se enteren',
  horario: () => 'Solo hoy',
};

/* Primero, que se sepa que hay carta: sin eso, lo demás no trae pedidos. */
const ORDEN_TIPOS: readonly TipoPieza[] = ['sin-llamar', 'platillo', 'premio', 'bienvenida', 'horario'];

/**
 * Los mosaicos del paso 1, cada uno con su muestra: la sugerida si es de ese
 * tipo y, si no, la de hoy dentro del tipo (la misma que sale en «Sugerido hoy»).
 */
export function tiposDePublicacion(piezas: readonly Pieza[], sugerida: Pieza | null, fecha?: Date): TipoDePublicacion[] {
  const out: TipoDePublicacion[] = [];
  for (const tipo of ORDEN_TIPOS) {
    const delTipo = piezas.filter((p) => p.tipo === tipo);
    if (!delTipo.length) continue;
    const muestra = sugerida?.tipo === tipo
      ? sugerida
      : (fecha ? piezaSugerida(delTipo, fecha) : null) ?? delTipo.find((p) => p.foto) ?? delTipo[0];
    // Sin pedidos en línea, esa pieza invita a ver la carta y así se llama.
    out.push({ tipo, nombre: tipo === 'sin-llamar' ? muestra.nombre : NOMBRE_TIPO[tipo], detalle: DETALLE_TIPO[tipo](delTipo.length), muestra, piezas: delTipo });
  }
  return out;
}

/** Minúsculas y sin acentos, para buscar «pina» y hallar «Piña». */
export function paraBuscar(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

export interface ListaDePlatillos {
  sugerido: PlatilloAtrae | null;
  masPedidos: PlatilloAtrae[];
  resto: PlatilloAtrae[];
}

/**
 * El paso 2 («¿Cuál platillo?»): el sugerido de hoy, hasta cinco de los más
 * pedidos de la semana y el resto de la carta, sin repetir. Con búsqueda,
 * todo va en `resto` y filtrado.
 */
export function listaDePlatillos(platillos: readonly PlatilloAtrae[], sugeridoId: string | null, busqueda = ''): ListaDePlatillos {
  const q = paraBuscar(busqueda);
  if (q) return { sugerido: null, masPedidos: [], resto: platillos.filter((p) => paraBuscar(p.nombre).includes(q)) };
  const sugerido = platillos.find((p) => p.id === sugeridoId) ?? null;
  const masPedidos = platillos
    .filter((p) => p.lugar !== null && p.lugar !== undefined && p.id !== sugerido?.id)
    .sort((a, b) => (a.lugar ?? 0) - (b.lugar ?? 0))
    .slice(0, 5);
  const fuera = new Set([sugerido?.id, ...masPedidos.map((p) => p.id)]);
  return { sugerido, masPedidos, resto: platillos.filter((p) => !fuera.has(p.id)) };
}
