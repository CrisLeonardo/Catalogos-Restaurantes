'use client';

/* PC: el pedido del grupo, a la derecha, donde va el carrito. */

import { useState } from 'react';
import { Price, PrimaryButton } from '@/components/menu/ui';
import { useCart } from '@/lib/cart-context';
import { useGrupo } from '@/lib/grupo-context';
import { useThemeContent } from '@/lib/theme/context';
import { sumaDe } from '@/lib/pedido-grupo';
import { ListaGrupo, LoTuyo, tituloInvitado, type Envio } from './piezas';
import css from './grupo.module.css';

export default function LateralGrupo({ restaurantId, restaurante, onContinuar }: {
  restaurantId: string; restaurante: string; onContinuar: () => void;
}) {
  const grupo = useGrupo();
  const { items } = useCart();
  const content = useThemeContent();
  const [envio, setEnvio] = useState<Envio>(null);
  const { vista, esAnfitrion, hasta, todo } = grupo;
  if (!vista) return null;

  return (
    <aside className="m-pedido-lateral m-surface" aria-labelledby="grupo-lateral-t">
      <div className={css.lateral}>
        <h2 id="grupo-lateral-t">{esAnfitrion ? `Pedido de ${vista.anfitrion}` : tituloInvitado(grupo, items.length > 0)}</h2>
        {esAnfitrion ? (
          <>
            <p className={css.texto}>{vista.vencido ? 'Ya cerró la hora para agregar.' : `Pueden agregar hasta ${hasta}.`}</p>
            <div className={css.rollo}><ListaGrupo /></div>
            <div className={css.totales}>
              <span>{content.cart.total}</span>
              <Price amount={sumaDe(todo)} size={18} />
            </div>
            <PrimaryButton full onClick={onContinuar} iconRight="arrowRight" disabled={!todo.length}>{content.cart.checkout}</PrimaryButton>
            <button type="button" className={`press ${css.secundario}`} onClick={async () => setEnvio(await grupo.mandarAlGrupo())}>
              {envio === 'copiado' ? 'Enlace copiado' : 'Copiar el enlace del grupo'}
            </button>
          </>
        ) : (
          <div className={css.rollo}><LoTuyo restaurantId={restaurantId} restaurante={restaurante} onSalir={() => {}} /></div>
        )}
      </div>
    </aside>
  );
}
