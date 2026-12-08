/* ============================================================
   ATRAE CLIENTES: QUÉ PIEZA TOCA Y QUÉ DICE (plan 2026-12-07)
   ------------------------------------------------------------
   Reglas puras, sin navegador, para las piezas del estado de WhatsApp y
   el mensaje de respuesta rápida:
     · piezasValidas ...... las que este restaurante puede publicar sin
                            prometer lo que tiene apagado (D5);
     · piezaDelDia ........ la que se sugiere hoy; «Otra idea» rota;
     · textosDePieza ...... lo que se escribe en la imagen;
     · textoParaAcompanar . el texto que se copia con la imagen;
     · mensajeWhatsApp .... la respuesta a «¿me manda el menú?»;
     · textosDeBolsa ...... la tarjetita para la bolsa (fase 2);
     · conOrigen .......... el enlace con la pieza que lo trajo (fase 4).
   El dibujo está en `lib/documents/estado-art.ts` y, el de la
   tarjetita, en `lib/documents/qr-art.ts`.
   Plan: docs/archivo/planes-cerrados/PLAN_ATRAE_CLIENTES_2026-12-07.md
   ============================================================ */

export type IdPieza = 'premio' | 'platillo' | 'bienvenida' | 'sin-llamar';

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

export const PIEZAS: readonly IdPieza[] = ['premio', 'platillo', 'bienvenida', 'sin-llamar'];

export const NOMBRE_PIEZA: Record<IdPieza, string> = {
  premio: 'Tu premio',
  platillo: 'Platillo estrella',
  bienvenida: 'Bienvenida',
  'sin-llamar': 'Pide sin llamar',
};

/** Cómo la nombra la tarjeta de Hoy: «Hoy toca: tu premio» (fase 5). */
export const TOCA_PIEZA: Record<IdPieza, string> = {
  premio: 'tu premio',
  platillo: 'tu platillo estrella',
  bienvenida: 'la bienvenida',
  'sin-llamar': 'pide sin llamar',
};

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
  nombre: string;
  /** El precio ya escrito con el formato del restaurante («Q48.00»). */
  precioTexto: string;
  /** La foto tal como está guardada; el dibujo decide si puede usarla. */
  foto: string | null;
  /** Puntos que da (los propios del platillo o la regla general); null sin Lealtad. */
  puntos: number | null;
  /** Es el más pedido de la semana (si no, uno de la carta con foto). */
  masPedido: boolean;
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
  platillo: PlatilloAtrae | null;
}

/** Hay puntos que prometer: Lealtad encendida, pedidos en línea y un premio que canjear. */
function hayPuntos(d: DatosAtrae): d is DatosAtrae & { lealtad: LealtadAtrae & { premio: { titulo: string; puntos: number } } } {
  return d.enLinea && !!d.lealtad && !!d.lealtad.premio && d.lealtad.premio.puntos > 0;
}

/**
 * Las piezas que este restaurante puede publicar. «Pide sin llamar» vale
 * siempre (sin pedidos en línea invita a ver la carta), así que nunca
 * queda vacía.
 */
export function piezasValidas(d: DatosAtrae): IdPieza[] {
  const out: IdPieza[] = [];
  if (hayPuntos(d)) out.push('premio');
  if (d.platillo) out.push('platillo');
  if (hayPuntos(d) && (d.lealtad.bienvenida > 0 || d.lealtad.primerDoble)) out.push('bienvenida');
  out.push('sin-llamar');
  return out;
}

/* Lunes el premio, a media semana el platillo, el fin de semana la
   bienvenida (gente nueva que pide por primera vez). */
const POR_DIA: Record<number, IdPieza> = {
  0: 'bienvenida', 1: 'premio', 2: 'sin-llamar', 3: 'platillo', 4: 'platillo', 5: 'premio', 6: 'bienvenida',
};

/** La pieza que se sugiere hoy; si la del día no vale, una de las que sí, rotando con el día. */
export function piezaDelDia(validas: readonly IdPieza[], fecha: Date): IdPieza {
  const dia = fecha.getDay();
  const ideal = POR_DIA[dia];
  if (validas.includes(ideal)) return ideal;
  return validas[dia % validas.length] ?? 'sin-llamar';
}

/** La siguiente idea para «Otra idea»: da la vuelta. */
export function otraPieza(validas: readonly IdPieza[], actual: IdPieza): IdPieza {
  const i = validas.indexOf(actual);
  return validas[(i + 1) % validas.length] ?? actual;
}

const puntosTexto = (n: number) => `${n} ${n === 1 ? 'punto' : 'puntos'}`;

/** «Horchata» → «horchata» dentro de una frase; «Coca-Cola» se queda igual. */
export function enFrase(t: string): string {
  const primera = t.split(/\s+/)[0] ?? '';
  return primera.slice(1) === primera.slice(1).toLowerCase() ? t.charAt(0).toLowerCase() + t.slice(1) : t;
}

/** «Horchata» → «Horchata gratis»; «Postre gratis» se queda igual. */
export function premioGratis(titulo: string): string {
  const t = titulo.trim();
  return /\bgratis\b/i.test(t) ? t : `${t} gratis`;
}

function modosDeEntrega(d: Pick<DatosAtrae, 'llevar' | 'domicilio'>): string {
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

export function textosDePieza(id: IdPieza, d: DatosAtrae): TextosPieza {
  if (id === 'premio' && hayPuntos(d)) {
    const { premio, puntosPorMonto, montoTexto } = d.lealtad;
    return {
      antetitulo: 'Tu premio te espera',
      titulo: `${premioGratis(premio.titulo)} con ${puntosTexto(premio.puntos)}`,
      cuerpo: `Cada ${montoTexto} que pides en nuestra carta en línea te da ${puntosTexto(puntosPorMonto)}.`,
      tarjeta: { lleva: Math.round(premio.puntos * 0.7), meta: premio.puntos },
    };
  }
  if (id === 'platillo' && d.platillo) {
    const p = d.platillo;
    return {
      antetitulo: p.masPedido ? 'El más pedido de la semana' : 'De nuestra carta',
      titulo: p.nombre,
      cuerpo: d.enLinea ? `Pídelo sin llamar: ${modosDeEntrega(d)}.` : 'Míralo con foto en nuestra carta.',
      precio: p.precioTexto,
      insignia: hayPuntos(d) && p.puntos && p.puntos > 0 ? `+${puntosTexto(p.puntos)}` : undefined,
    };
  }
  if (id === 'bienvenida' && hayPuntos(d)) {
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
export function textoParaAcompanar(id: IdPieza, datos: DatosAtrae): string {
  const d = { ...datos, enlace: conOrigen(datos.enlace, 'estado') };
  if (id === 'premio' && hayPuntos(d)) {
    return `Junta puntos y llévate ${enFrase(premioGratis(d.lealtad.premio.titulo))} 🎁 Pide aquí: ${d.enlace}`;
  }
  if (id === 'platillo' && d.platillo) {
    return d.enLinea
      ? `${d.platillo.nombre} a ${d.platillo.precioTexto}. Pídelo sin llamar: ${d.enlace}`
      : `${d.platillo.nombre} a ${d.platillo.precioTexto}. Míralo en nuestra carta: ${d.enlace}`;
  }
  if (id === 'bienvenida' && hayPuntos(d)) {
    return d.lealtad.bienvenida > 0
      ? `Tu primer pedido con nosotros trae ${puntosTexto(d.lealtad.bienvenida)} de regalo 🎁 Pide aquí: ${d.enlace}`
      : `Tu primer pedido con nosotros suma el doble de puntos 🎁 Pide aquí: ${d.enlace}`;
  }
  return d.enLinea
    ? `Pide sin llamar y sin esperar: ${d.enlace}`
    : `Mira nuestra carta con fotos y precios: ${d.enlace}`;
}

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
