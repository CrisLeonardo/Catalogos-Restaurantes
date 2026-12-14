'use client';

/* Selector de repartidor de la tarjeta de Ahora. Se ve igual que antes;
   la diferencia es que, si no se guarda, lo dice y vuelve al repartidor
   que tenía (auditoría 12-dic, P1-11). */

import { useActionState, useEffect, useState } from 'react';
import { assignDriver, type AsignacionRepartidor } from '@/lib/actions/drivers';

export default function AsignarRepartidor({
  restaurantId, orderId, driverId, drivers, online,
}: {
  restaurantId: string;
  orderId: string;
  driverId: string | null;
  drivers: { id: string; nombre: string }[];
  online: boolean;
}) {
  const [estado, enviar, enviando] = useActionState<AsignacionRepartidor, FormData>(assignDriver, null);
  const [elegido, setElegido] = useState(driverId ?? '');
  const [confirmado, setConfirmado] = useState(driverId ?? '');

  /* Lo que llega del servidor (otra pantalla, la respuesta) manda. */
  useEffect(() => { setElegido(driverId ?? ''); setConfirmado(driverId ?? ''); }, [driverId]);
  useEffect(() => {
    if (!estado) return;
    if (estado.error) setElegido(confirmado);
    else setConfirmado(estado.driverId ?? '');
  }, [estado, confirmado]);

  return (
    <form action={enviar} style={{ marginTop: 8 }}>
      <input type="hidden" name="restaurantId" value={restaurantId} />
      <input type="hidden" name="orderId" value={orderId} />
      <label
        htmlFor={`drv-${orderId}`}
        style={{ fontSize: 11, color: 'var(--u-text-4)', display: 'block', marginBottom: 4 }}
      >
        Repartidor
      </label>
      <select
        id={`drv-${orderId}`}
        name="driverId"
        value={elegido}
        disabled={!online || enviando}
        aria-describedby={estado?.error ? `drv-${orderId}-error` : undefined}
        onChange={(e) => { setElegido(e.currentTarget.value); e.currentTarget.form?.requestSubmit(); }}
        className="adm-field adm-field-sm adm-field-auto"
        style={{ maxWidth: '100%' }}
      >
        <option value="">Sin asignar</option>
        {drivers.map((d) => (
          <option key={d.id} value={d.id}>{d.nombre}</option>
        ))}
      </select>
      {estado?.error && !enviando && (
        <p id={`drv-${orderId}-error`} role="alert" style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--c-danger)' }}>
          {estado.error}
        </p>
      )}
    </form>
  );
}
