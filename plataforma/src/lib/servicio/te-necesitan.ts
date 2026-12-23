/* «Te necesitan» — la lista de lo que el salón le pide a alguien AHORA.
   ------------------------------------------------------------------
   Va en el orden en que conviene atenderlo y cada renglón trae su único
   botón. Las reglas de cuándo algo pide atención no se escriben aquí:
   son las de `table-state.ts`, con los minutos que el dueño puso en
   Ajustes › Pedidos y cobro. */

import { fmtMinShort, type TableState } from '@/lib/table-state';
import { hayComidaLista, pideLaCuenta } from './plano-estado';
import type { MesaServicio } from './estado';

export type ClasePendiente = 'llamada' | 'lista' | 'cuenta' | 'sin-pedir' | 'sin-aceptar' | 'limpieza' | 'sin-cobrar';

export interface Pendiente {
  n: number;
  clase: ClasePendiente;
  /** «Lista hace 4 min» */
  texto: string;
  /** «Servida» */
  boton: string;
}

const ORDEN: ClasePendiente[] = ['llamada', 'lista', 'sin-aceptar', 'cuenta', 'sin-pedir', 'limpieza', 'sin-cobrar'];
const BOTON: Record<ClasePendiente, string> = {
  llamada: 'Ya voy',
  lista: 'Servida',
  cuenta: 'Cobrar',
  'sin-pedir': 'Tomar pedido',
  'sin-aceptar': 'Ver',
  limpieza: 'Ya está',
  'sin-cobrar': 'Cobrar',
};
const SOLO_COBRA: ClasePendiente[] = ['cuenta', 'sin-cobrar'];

export function teNecesitan(
  salon: { mesa: MesaServicio; estado: TableState }[],
  /* Lo que quien mira no puede hacer (por su plan o su puesto) no se le
     ofrece: ese renglón solo abre la mesa. */
  { now, money, conPedir = true, conCobrar = true }: {
    now: number | null; money: (n: number) => string; conPedir?: boolean; conCobrar?: boolean;
  },
): Pendiente[] {
  const hace = (iso: string | null | undefined): string | null => {
    if (!iso || now == null) return null;
    const m = (now - new Date(iso).getTime()) / 60000;
    return Number.isFinite(m) ? fmtMinShort(m) : null;
  };
  const con = (texto: string, dato: string | null, antes = '') => (dato ? `${texto} ${antes}${dato}` : texto);

  const out: (Pendiente & { desde: string })[] = [];
  for (const { mesa: m, estado } of salon) {
    const pon = (clase: ClasePendiente, texto: string, desde: string | null | undefined) => out.push({
      n: m.n, clase, texto, desde: desde ?? '',
      boton: (!conPedir && clase === 'sin-pedir') || (!conCobrar && SOLO_COBRA.includes(clase)) ? 'Ver' : BOTON[clase],
    });

    if (m.estado === 'limpieza') { pon('limpieza', 'Por limpiar', m.desde); continue; }

    const cuenta = pideLaCuenta(m);
    if (m.atencion && !cuenta) pon('llamada', 'Te llama', estado.reason === 'llamada' ? estado.since : m.desde);
    if (m.estado !== 'libre' && hayComidaLista(m)) pon('lista', m.listaDesde && now != null ? con('Lista', hace(m.listaDesde), 'hace ') : 'Comida lista', m.listaDesde);
    if (cuenta) pon('cuenta', `Pide la cuenta · ${money(m.saldo)}`, estado.reason === 'cuenta' ? estado.since : m.desde);

    if (estado.reason === 'sin-pedir') {
      const t = hace(estado.since);
      pon('sin-pedir', t ? `${t} sin pedir` : 'Sin pedir', estado.since);
    }
    // Lo que pidió el comensal no llega a cocina hasta que alguien lo revisa.
    if (m.qrPendiente > 0) pon('sin-aceptar', con('Pidió por QR', hace(estado.reason === 'sin-aceptar' ? estado.since : m.desde), '· '), m.desde);
    // Una sobremesa no es una urgencia: solo cuando ya pasó el doble del tiempo que puso el dueño.
    if (estado.reason === 'sin-cobrar' && estado.level === 'alarma') pon('sin-cobrar', `Sin cobrar · ${money(m.saldo)}`, estado.since);
  }

  return out
    .sort((a, b) => ORDEN.indexOf(a.clase) - ORDEN.indexOf(b.clase) || (a.desde < b.desde ? -1 : a.desde > b.desde ? 1 : a.n - b.n))
    .map((p) => ({ n: p.n, clase: p.clase, texto: p.texto, boton: p.boton }));
}
