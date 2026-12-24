'use client';

/* Lo que ve quien fue invitado al abrir su carrito: lo suyo y a quién le paga. */

import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { PrimaryButton } from '@/components/menu/ui';
import { useCart } from '@/lib/cart-context';
import { useGrupo } from '@/lib/grupo-context';
import { AvisoGrupo, LoTuyo, tituloInvitado } from './piezas';
import css from './grupo.module.css';

export default function PanelInvitado({ restaurantId, restaurante, onClose }: { restaurantId: string; restaurante: string; onClose: () => void }) {
  const grupo = useGrupo();
  const { items } = useCart();
  if (!grupo.vista) return null;
  const titulo = tituloInvitado(grupo, items.length > 0);
  const enviado = grupo.vista.estado === 'enviado';
  return (
    <HojaOperativa
      label={titulo}
      title={<span className="t-display" style={{ fontSize: 22 }}>{titulo}</span>}
      className="hoja-platillo hoja-carrito"
      deslizarParaCerrar
      onClose={onClose}
      footer={
        enviado ? <PrimaryButton size="lg" full onClick={() => { grupo.salir(); onClose(); }}>Ver la carta</PrimaryButton>
        : <button type="button" className={`press ${css.secundario}`} onClick={onClose}>
            {grupo.impedimento ? 'Ver la carta' : items.length ? 'Agregar otra cosa' : 'Escoger de la carta'}
          </button>
      }
    >
      <div className={css.columna}>
        <AvisoGrupo />
        <LoTuyo restaurantId={restaurantId} restaurante={restaurante} onSalir={onClose} />
      </div>
    </HojaOperativa>
  );
}
