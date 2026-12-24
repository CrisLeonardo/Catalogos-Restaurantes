'use client';

/* La oferta del cartel por el que entró el comensal (Atrae clientes, 221).
   La carta la enseña mientras dure y se quita sola a su hora, con la página
   abierta. En una mesa escaneada no se enseña: ahí el pedido puede ser de
   toda la mesa y va con los precios normales. */

import { useEffect, useMemo, useState } from 'react';
import { estadoOferta, precioConOferta, type OfertaCartel } from '@/lib/cartel';
import { leerOrigen } from '@/lib/origen-cliente';
import { getScannedTable, watchScannedTable } from '@/lib/table-session';
import type { OfertaEnCarta } from '@/types';

export interface CartelDeEntrada {
  oferta: OfertaCartel | null;
  /** Cómo estaba al armar la página, para que el primer pintado ya sea el bueno. */
  estado: 'antes' | 'activa' | 'terminada' | null;
}

interface ConPrecio { id: string; price: number }

export function useOfertaCartel<P extends ConPrecio>(
  restaurantId: string, productos: P[], cartel: CartelDeEntrada | null, zona: string,
  /** Sin pedidos en línea, o abierta desde el QR de una mesa. */
  apagada: boolean,
): (P & { oferta?: OfertaEnCarta })[] {
  const [vista, setVista] = useState<{ oferta: OfertaCartel; activa: boolean } | null>(() =>
    !apagada && cartel?.oferta && cartel.estado && cartel.estado !== 'terminada'
      ? { oferta: cartel.oferta, activa: cartel.estado === 'activa' } : null);

  useEffect(() => {
    if (apagada) { setVista(null); return; }
    let espera: ReturnType<typeof setTimeout> | undefined;
    const mirar = () => {
      clearTimeout(espera);
      const oferta = leerOrigen(restaurantId)?.oferta ?? cartel?.oferta ?? null;
      const estado = oferta && !getScannedTable(restaurantId) ? estadoOferta(oferta, Date.now()) : 'terminada';
      if (!oferta || estado === 'terminada') { setVista(null); return; }
      setVista({ oferta, activa: estado === 'activa' });
      const falta = Date.parse(estado === 'antes' ? oferta.desde : oferta.hasta) - Date.now();
      espera = setTimeout(mirar, Math.min(Math.max(falta + 300, 1000), 6 * 3_600_000));
    };
    mirar();
    // El reloj de una pestaña dormida se atrasa: se vuelve a mirar al regresar.
    const alVolver = () => { if (document.visibilityState === 'visible') mirar(); };
    document.addEventListener('visibilitychange', alVolver);
    const dejar = watchScannedTable(restaurantId, mirar);
    return () => { clearTimeout(espera); document.removeEventListener('visibilitychange', alVolver); dejar(); };
  }, [restaurantId, cartel, apagada]);

  return useMemo(() => {
    if (!vista) return productos;
    const { oferta, activa } = vista;
    return productos.map((p) => {
      const normal = Number(p.price), precio = precioConOferta(normal, p.id, oferta);
      if (precio >= normal) return p;
      return { ...p, price: activa ? precio : p.price, oferta: { activa, normal, precio, desde: oferta.desde, hasta: oferta.hasta, zona } };
    });
  }, [productos, vista, zona]);
}
