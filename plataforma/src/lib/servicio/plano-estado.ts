/* Cómo se ve cada mesa en el plano.
   ------------------------------------------------------------------
   El plano es casi todo neutro a propósito: el color se guarda para lo
   que pide a alguien AHORA. Cuatro tonos y nada más —verde, la comida
   está lista; rojo, te llama o ya va tarde; tinta, pide la cuenta;
   rayado, por limpiar—. Una mesa que solo está comiendo es una mesa con
   gente, y se ve porque sus sillas están llenas.

   `dice` es lo que se lee debajo de la mesa y `corto` lo mismo cuando no
   hay ancho (teléfono, salón apretado). */

import { fmtMin, fmtMinShort } from '@/lib/table-state';
import type { MesaServicio } from './estado';

export type TonoMesa = 'libre' | 'reserva' | 'ocupada' | 'listo' | 'tarde' | 'cuenta' | 'sucia';

export interface VistaEnPlano {
  tono: TonoMesa;
  dice: string;
  corto: string;
  /** Cuánto lleva la mesa, dentro de la tapa. `null` si no hay reloj que enseñar. */
  tiempo: string | null;
  gente: number;
  /** Alguien la está esperando: su texto va en negrita. */
  pide: boolean;
}

/** Hay comida lista para esta mesa, aunque otro plato siga en cocina. */
export const hayComidaLista = (m: Pick<MesaServicio, 'listaParaLlevar' | 'listaDesde'>) =>
  !!m.listaParaLlevar || !!m.listaDesde;

/** Pidió la cuenta y hay algo que cobrar. Sin consumo, quien toca «la cuenta»
    en el QR solo quiere que alguien vaya: se lee como «te llama». */
export const pideLaCuenta = (m: Pick<MesaServicio, 'atencion' | 'saldo' | 'estado'>) =>
  m.atencion === 'cuenta' && m.saldo > 0 && m.estado !== 'libre';

/** '19:30' → '7:30'. En el plano no cabe más y nadie confunde la mañana con la noche. */
export function horaCorta(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? `${h % 12 || 12}:${String(m).padStart(2, '0')}` : hhmm;
}

export function vistaEnPlano(m: MesaServicio, tardeMin = 20): VistaEnPlano {
  const tiempo = m.minutos != null ? fmtMinShort(m.minutos) : null;
  const vacia = m.estado === 'libre' || m.estado === 'limpieza';
  const una = (tono: TonoMesa, dice: string, corto: string, pide = false): VistaEnPlano => ({
    tono, dice, corto, pide,
    tiempo: vacia ? null : tiempo,
    // Sin saber cuántos son, se llenan la mitad de las sillas: hay gente, no se sabe cuánta.
    gente: vacia ? 0 : m.personas ?? Math.ceil((m.sillas ?? 4) / 2),
  });

  if (m.atencion && !pideLaCuenta(m)) return una('tarde', 'Te llama', 'Llama', true);
  if (m.estado === 'limpieza') return una('sucia', 'Por limpiar', 'Limpiar');
  if (m.estado !== 'libre' && hayComidaLista(m)) return una('listo', 'Comida lista', 'Lista', true);
  if (pideLaCuenta(m)) return una('cuenta', 'Pide la cuenta', 'Cuenta', true);
  if (m.qrPendiente > 0) return una('ocupada', 'Pidió por QR', 'QR', true);
  if (m.estado === 'borrador') return una('ocupada', 'Sin enviar', 'Sin enviar', true);
  if (m.estado === 'cocina') {
    const tarde = m.minutosEnCocina != null && m.minutosEnCocina >= tardeMin;
    return una(tarde ? 'tarde' : 'ocupada', 'Falta servir', tiempo ?? 'Cocina', tarde);
  }
  if (m.estado === 'pagada') return una('ocupada', 'Pagada', 'Pagada');
  if (m.estado === 'listo') return una('ocupada', 'Comiendo', tiempo ?? 'Comiendo');
  if (m.estado === 'sentada') return una('ocupada', 'Sin pedir', tiempo ?? 'Sin pedir');
  if (m.reserva) return una('reserva', `Reserva ${horaCorta(m.reserva.hora)}`, horaCorta(m.reserva.hora));
  return una('libre', m.alias ?? '', '');
}

/** En la lista, primero lo que pide a alguien y al final las libres. */
export function ordenDeLista(m: MesaServicio, v: VistaEnPlano): number {
  if (m.atencion && v.tono === 'tarde') return 0;
  if (v.tono === 'listo') return 1;
  if (v.tono === 'cuenta') return 2;
  switch (m.estado) {
    case 'borrador': return 3;
    case 'cocina': return 4;
    case 'sentada': return 5;
    case 'listo': return 6;
    case 'pagada': return 7;
    case 'limpieza': return 8;
    default: return m.reserva ? 9 : 10;
  }
}

/** La mesa dicha entera, para quien no la ve: «Mesa 4 · Falta servir · 3 personas». */
export function describirMesa(m: MesaServicio, v: VistaEnPlano, money: (n: number) => string): string {
  const vacia = m.estado === 'libre' || m.estado === 'limpieza';
  return [
    `Mesa ${m.n}`,
    m.nombre || m.alias,
    m.estado === 'libre' && v.tono === 'libre' ? 'Libre' : v.dice,
    !vacia && m.personas ? `${m.personas} ${m.personas === 1 ? 'persona' : 'personas'}` : null,
    !vacia && m.minutos != null ? fmtMin(m.minutos) : null,
    m.saldo > 0 ? money(m.saldo) : null,
  ].filter(Boolean).join(' · ');
}
