'use client';

import { useEffect, useState } from 'react';
import { getMyAccount } from '@/lib/actions/loyalty';
import { useCart } from '@/lib/cart-context';

/** Revalida también carritos guardados antes de salir de la cuenta o gastar los puntos en otro pedido. */
export function useAvisoCanje(restaurantId?: string, vista = 'checkout') {
  const { hasRewards, pointsToRedeem, items } = useCart();
  const consulta = restaurantId && hasRewards ? `${restaurantId}/${vista}` : null;
  const [lectura, setLectura] = useState<{ consulta: string; saldo: number | null } | null>(null);

  useEffect(() => {
    if (!consulta || !restaurantId) { setLectura(null); return; }
    let vigente = true;
    getMyAccount(restaurantId).then((cuenta) => {
      if (vigente) setLectura({ consulta, saldo: cuenta.loyalty?.loggedIn ? cuenta.loyalty.balance : null });
    }).catch(() => { if (vigente) setLectura({ consulta, saldo: null }); });
    return () => { vigente = false; };
  }, [consulta, restaurantId]);

  if (!consulta) return null;
  if (lectura?.consulta !== consulta) return 'Consultando tus puntos…';
  if (lectura.saldo === null) return 'Inicia sesión en Puntos o quita las recompensas para continuar.';
  if (items.some((i) => i.rewardId && !(Number(i.pointsCost) > 0))) return 'Vuelve a elegir tus recompensas en Puntos.';
  if (pointsToRedeem > lectura.saldo) {
    return `Tienes ${lectura.saldo} ${lectura.saldo === 1 ? 'punto' : 'puntos'} y el canje necesita ${pointsToRedeem}. Quita una recompensa para continuar.`;
  }
  return null;
}
