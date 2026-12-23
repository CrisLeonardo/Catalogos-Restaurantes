'use client';

/* LO QUE NO TIENE MESA — los pedidos para llevar.
   ------------------------------------------------------------------
   Dos grupos, y solo si hay algo que enseñar: los que quedaron a medias
   en este aparato («Sin enviar») y los que ya están en marcha. En la PC
   van en la tarjeta de la derecha; en el teléfono, en una tira sobre el
   plano. */

import { Icon } from '@/components/icons';
import css from './tomar.module.css';

export interface PedidoDeMostrador {
  id: string;
  nombre: string;
  /** «3 platillos · hace 4 min» */
  detalle: string;
  total: string;
  onAbrir: () => void;
}

export function Mostrador({ sinEnviar, enMarcha, tira = false }: {
  sinEnviar: PedidoDeMostrador[];
  enMarcha: PedidoDeMostrador[];
  tira?: boolean;
}) {
  if (sinEnviar.length + enMarcha.length === 0) return null;
  if (tira) {
    return (
      <div className={css.tira} role="group" aria-label="Pedidos para llevar">
        <ul>{[...sinEnviar, ...enMarcha].map((p) => <Pedido key={p.id} p={p} />)}</ul>
      </div>
    );
  }
  return (
    <div className={css.mostrador}>
      {sinEnviar.length > 0 && <><h3>Sin enviar</h3><ul>{sinEnviar.map((p) => <Pedido key={p.id} p={p} />)}</ul></>}
      {enMarcha.length > 0 && <><h3>Para llevar</h3><ul>{enMarcha.map((p) => <Pedido key={p.id} p={p} />)}</ul></>}
    </div>
  );
}

function Pedido({ p }: { p: PedidoDeMostrador }) {
  return (
    <li>
      <button type="button" className={css.pedido} onClick={p.onAbrir}>
        <Icon name="bag" size={18} />
        <span><b>{p.nombre}</b>{p.detalle}</span>
        <i>{p.total}</i>
      </button>
    </li>
  );
}
