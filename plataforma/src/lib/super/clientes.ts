import type { PlanCode } from '@/lib/plans';
import { fmtMoney } from '@/lib/money';
import { diaMes } from '@/lib/dates';
import type { CobroDeRestaurante } from './cola';

/* ============================================================
   UN CLIENTE VISTO DESDE EL CONTROL — en qué etapa está y cómo va
   ------------------------------------------------------------
   Las reglas viven aquí y no en cada pantalla: Hoy, Clientes, la ficha,
   Cobros y el buscador dicen lo mismo del mismo local. Puro, sin red.
   ============================================================ */

/** Una carta de muestra no es un cliente: no cuenta en nada. */
export type Etapa = 'paga' | 'prueba' | 'gratis' | 'pausado' | 'muestra';
/** `mal`: le está costando ahora. `ojo`: conviene atenderlo. */
export type Tono = '' | 'mal' | 'ojo' | 'suave';

export type Cliente = {
  id: string;
  nombre: string;
  slug: string;
  plan: PlanCode;
  planNombre: string;
  etapa: Etapa;
  desde: string;
  mensualidad: number;
  moneda: string;
  pruebaDias: number | null;
  grupo: { id: string; nombre: string } | null;
  dueno: { id: string; nombre: string | null; correo: string | null } | null;
  telefono: string | null;
  /** Solo dígitos, listo para wa.me. */
  whatsapp: string | null;
  correo: string | null;
  personas: number;
  ultimoAcceso: string | null;
  pedidos30: number;
  venta30: number;
  visitas30: number;
  /** Pedidos y venta por día, los últimos 30 (el último es hoy). */
  serie: number[];
  serieVenta: number[];
  platillos: number | null;
  recibePedidos: boolean;
  pcSinSenal: boolean;
  vencido: number;
  vencidoDesde: string | null;
  porRevisar: CobroDeRestaurante['porRevisar'];
  ultimoPago: string | null;
};

/** «El Faro de Las Lisas» → «FL». Sin artículos y con las dos últimas mayúsculas. */
export function iniciales(nombre: string): string {
  const palabras = nombre.replace(/^(El|La|Los|Las|Un|Una)\s+/i, '').split(/\s+/).filter(Boolean);
  const mayus = palabras.filter((p) => /^\p{Lu}/u.test(p));
  return (mayus.length ? mayus : palabras).slice(-2).map((p) => p[0].toUpperCase()).join('') || '–';
}

export function etapaDe(r: {
  esMuestra: boolean; status: string; cobroActivo: boolean; mensualidad: number; enPrueba: boolean;
}): Etapa {
  if (r.esMuestra) return 'muestra';
  if (r.status !== 'active') return 'pausado';
  if (r.enPrueba) return 'prueba';
  return r.cobroActivo && r.mensualidad > 0 ? 'paga' : 'gratis';
}

/** Cuántos días seguidos lleva en cero, contando desde hoy hacia atrás. */
export function diasSinPedidos(serie: number[]): number {
  const i = [...serie].reverse().findIndex((n) => n > 0);
  return i === -1 ? serie.length : i;
}

const DIAS_CALLADO = 7;

/** El cobro en una línea. */
export function pagoDe(c: Cliente, ahora = Date.now()): { texto: string; tono: Tono } {
  const debe = c.vencido > 0 ? `debe ${fmtMoney(c.vencido, c.moneda, c.vencido % 1 ? 2 : 0)}` : '';
  if (c.etapa === 'muestra') return { texto: 'Carta de muestra', tono: 'suave' };
  if (c.porRevisar) return { texto: 'Pago por revisar', tono: 'ojo' };
  if (c.etapa === 'pausado') return { texto: debe ? `Pausado, ${debe}` : 'Pausado', tono: 'suave' };
  if (debe) {
    const d = c.vencidoDesde ? Math.floor((ahora - new Date(`${c.vencidoDesde}T12:00:00Z`).getTime()) / 86_400_000) : 0;
    return { texto: `D${debe.slice(1)}${d > 0 ? `, ${d === 1 ? '1 día' : `${d} días`}` : ''}`, tono: 'ojo' };
  }
  if (c.etapa === 'prueba') {
    const d = c.pruebaDias ?? 0;
    return { texto: d <= 1 ? 'Prueba, último día' : `Prueba, le quedan ${d} días`, tono: d <= 5 ? 'ojo' : '' };
  }
  if (c.etapa === 'gratis') return { texto: 'No paga', tono: 'suave' };
  return { texto: c.ultimoPago ? `Pagó el ${diaMes(c.ultimoPago)}` : 'Al día', tono: '' };
}

/** Lo más importante que hay que saber de él hoy. */
export function estadoDe(c: Cliente, ahora = Date.now()): { texto: string; tono: Tono } {
  if (c.etapa === 'muestra' || c.etapa === 'pausado') return pagoDe(c, ahora);
  if (c.pcSinSenal) return { texto: 'PC sin señal', tono: 'mal' };
  if (c.platillos === 0) return { texto: 'Carta vacía', tono: 'ojo' };
  const callado = diasSinPedidos(c.serie);
  if (c.recibePedidos && c.pedidos30 > 0 && callado >= DIAS_CALLADO && !c.vencido && !c.porRevisar) {
    return { texto: `${callado} días sin pedidos`, tono: 'ojo' };
  }
  return pagoDe(c, ahora);
}

export type Filtro = 'todos' | 'atender' | 'paga' | 'prueba' | 'gratis' | 'pausado' | 'muestra';
export const FILTROS: { filtro: Filtro; titulo: string }[] = [
  { filtro: 'todos', titulo: 'Todos' },
  { filtro: 'atender', titulo: 'Por atender' },
  { filtro: 'paga', titulo: 'Pagan' },
  { filtro: 'prueba', titulo: 'En prueba' },
  { filtro: 'gratis', titulo: 'Gratis' },
  { filtro: 'pausado', titulo: 'Pausados' },
  { filtro: 'muestra', titulo: 'De muestra' },
];

/** «Todos» son los clientes: las cartas de muestra solo salen si se piden. */
export function pasaElFiltro(c: Cliente, filtro: Filtro, ahora = Date.now()): boolean {
  if (filtro === 'todos') return c.etapa !== 'muestra';
  if (filtro === 'atender') return c.etapa !== 'muestra' && ['mal', 'ojo'].includes(estadoDe(c, ahora).tono);
  return c.etapa === filtro;
}

export const sinTildes = (t: string) => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Por nombre, dueño, correo, dirección web, grupo o teléfono (con o sin guion). */
export function coincide(c: Cliente, busca: string): boolean {
  const q = sinTildes(busca.trim());
  if (!q) return true;
  const digitos = q.replace(/\D/g, '');
  if (digitos.length >= 4 && digitos.length === q.replace(/[\s+-]/g, '').length) return !!c.whatsapp?.includes(digitos);
  return sinTildes([c.nombre, c.slug, c.dueno?.nombre, c.dueno?.correo, c.correo, c.grupo?.nombre].filter(Boolean).join(' ')).includes(q);
}

export type MesDeCobros = { esperado: number; cobrado: number; porRevisar: number; vencido: number; moneda: string };

/** El mes en cuatro cifras, solo de clientes: ni muestras ni lo que se anuló. */
export function mesDe(clientes: Cliente[], cobrado: number): MesDeCobros {
  const reales = clientes.filter((c) => c.etapa !== 'muestra');
  const suma = (f: (c: Cliente) => number) => reales.reduce((t, c) => t + f(c), 0);
  return {
    esperado: suma((c) => (c.etapa === 'paga' ? c.mensualidad : 0)),
    cobrado,
    porRevisar: suma((c) => c.porRevisar?.importe ?? 0),
    vencido: suma((c) => (c.porRevisar ? 0 : c.vencido)),
    moneda: 'GTQ',
  };
}
