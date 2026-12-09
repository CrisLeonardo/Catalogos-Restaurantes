/* ============================================================
   «TE EXTRAÑAMOS»: LOS QUE TIENEN PUNTOS Y DEJARON DE PEDIR
   ------------------------------------------------------------
   Maqueta aprobada: docs/diseno/MAQUETA_QUE_PIDAN_POR_LEOGIN_2026-12-08.html
   (I2). En Clientes, quienes tienen puntos y no piden desde hace 30 días o
   más, ordenados por saldo. Cada uno con un WhatsApp ya escrito que dice su
   saldo real y cuánto le falta para el premio más cercano. Se manda uno por
   uno desde el teléfono del restaurante: nada sale solo (WhatsApp castiga
   los envíos masivos desde un número normal). Al mandarlo, sale de la lista
   30 días en ese aparato.
   ============================================================ */

import { enFrase, premioGratis } from '@/lib/atrae-clientes';

/** Días sin pedir para entrar a la lista (y los que se esconde tras escribirle). */
export const DIAS_TE_EXTRANAMOS = 30;
const DIA = 86_400_000;

export interface Extranado {
  customerId: string;
  nombre: string;
  telefono: string;
  puntos: number;
  ultimoPedido: string;
}

export interface PremioCercano {
  titulo: string;
  puntos: number;
}

export const claveEnviados = (restaurantId: string) => `leogin:te-extranamos:${restaurantId}`;

/** Días completos desde el último pedido. */
export function diasSin(ultimo: string, ahora: number): number {
  return Math.max(0, Math.floor((ahora - new Date(ultimo).getTime()) / DIA));
}

/** Quienes no se escribieron en los últimos 30 días (en este aparato). */
export function pendientes(lista: readonly Extranado[], enviados: Readonly<Record<string, number>>, ahora: number): Extranado[] {
  return lista.filter((c) => {
    const t = enviados[c.customerId];
    return !(Number.isFinite(t) && ahora - t < DIAS_TE_EXTRANAMOS * DIA);
  });
}

/** Lee lo guardado en el aparato, descartando lo viejo o lo roto. */
export function leerEnviados(raw: unknown, ahora: number): Record<string, number> {
  const out: Record<string, number> = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [id, t] of Object.entries(raw as Record<string, unknown>)) {
    const n = Number(t);
    if (id.length <= 64 && Number.isFinite(n) && ahora - n < DIAS_TE_EXTRANAMOS * DIA) out[id] = n;
  }
  return out;
}

/**
 * El premio que conviene nombrar: el más caro que YA le alcanza o, si
 * ninguno, el más barato de los que le faltan.
 */
export function premioCercano(puntos: number, premios: readonly PremioCercano[]): PremioCercano | null {
  const validos = premios.filter((p) => p.puntos > 0).sort((a, b) => a.puntos - b.puntos);
  const alcanza = validos.filter((p) => p.puntos <= puntos);
  if (alcanza.length) return alcanza[alcanza.length - 1];
  return validos[0] ?? null;
}

const primerNombre = (n: string) => n.trim().split(/\s+/)[0] ?? '';

/** El mensaje de WhatsApp, con su saldo real. */
export function mensajeTeExtranamos(d: {
  nombre: string;
  restaurante: string;
  puntos: number;
  premios: readonly PremioCercano[];
  enlace: string;
}): string {
  const hola = primerNombre(d.nombre) ? `¡Hola, ${primerNombre(d.nombre)}!` : '¡Hola!';
  const pts = `${d.puntos} ${d.puntos === 1 ? 'punto' : 'puntos'}`;
  const premio = premioCercano(d.puntos, d.premios);
  let saldo = `Tienes ${pts} ${d.puntos === 1 ? 'guardado' : 'guardados'}.`;
  if (premio) {
    const regalo = enFrase(premioGratis(premio.titulo));
    saldo = premio.puntos <= d.puntos
      ? `Tienes ${pts}: ya te alcanza para tu ${regalo} 🎁`
      : `Tienes ${pts}: te faltan ${premio.puntos - d.puntos} para tu ${regalo} 🎁`;
  }
  return `${hola} Te extrañamos en ${d.restaurante}.\n${saldo}\nPide aquí: ${d.enlace}`;
}
