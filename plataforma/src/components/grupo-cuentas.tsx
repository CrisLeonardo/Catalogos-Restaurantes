'use client';

/* «Lo que te debe cada quien», en el pedido que ya se envió (migración 223). */

import { useState } from 'react';
import { useThemeConfig } from '@/lib/theme/context';
import { formatPrice } from '@/lib/theme/resolve';
import { mandarTexto } from '@/lib/mandar-texto';
import { cuentasDelGrupo, mensajeCuenta } from '@/lib/pedido-grupo';
import type { PublicOrder } from '@/lib/actions/orders';
import css from '@/components/menu/grupo/grupo.module.css';

export default function GrupoCuentas({ pedido, restaurante }: { pedido: PublicOrder; restaurante: string }) {
  const config = useThemeConfig();
  const [copiada, setCopiada] = useState(false);
  if (pedido.status === 'CANCEL') return null;
  const cuenta = cuentasDelGrupo({
    cliente: pedido.customerName, items: pedido.items,
    envio: pedido.deliveryFee, propina: pedido.propina, descuento: pedido.discount + pedido.loyaltyDiscount,
  });
  if (!cuenta) return null;
  const q = (n: number) => (n < 0 ? `−${formatPrice(-n, config)}` : formatPrice(n, config));

  return (
    <section className={css.columna} style={{ gap: 10 }} aria-labelledby="cuentas-t">
      <h3 id="cuentas-t" style={{ margin: 0, fontSize: 'var(--m-fs-md)', fontWeight: 700, color: 'var(--u-text)' }}>Lo que te debe cada quien</h3>
      <div className={`m-surface ${css.tarjeta}`}>
        {cuenta.personas.map((p) => (
          <div key={p.persona} className={css.linea}>
            <span style={{ fontWeight: 700, color: 'var(--u-text)' }}>{p.persona}</span>
            <span className="ct-price" style={{ flex: 'none' }}>{q(p.debe)}</span>
          </div>
        ))}
        {cuenta.aparte.map((a) => (
          <div key={a.nombre} className={css.linea}>
            <span>{a.nombre}<small>Lo reparten ustedes</small></span>
            <span className="ct-price" style={{ flex: 'none' }}>{q(a.monto)}</span>
          </div>
        ))}
      </div>
      <button type="button" className={`press ${css.secundario}`}
        onClick={async () => {
          if (await mandarTexto(mensajeCuenta(restaurante, cuenta, q)) !== 'copiado') return;
          setCopiada(true);
          setTimeout(() => setCopiada(false), 2500);
        }}>
        <span role="status">{copiada ? 'Cuenta copiada' : 'Mandar la cuenta al grupo'}</span>
      </button>
    </section>
  );
}
