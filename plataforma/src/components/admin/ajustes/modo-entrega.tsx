'use client';

/* «¿A dónde repartes?» (ficha 2.8, R28.1–3). Una manera elegida a propósito;
   «A cualquier dirección» ya no es lo que pasa por no agregar zonas. Y
   «Prueba una distancia» dice si un cliente queda dentro antes de que pida.

   Auditoría 28-nov (P0-01): tocar una pestaña solo cambia lo que se ve.
   Antes el cambio de manera se guardaba al tocar: quien miraba «Por zonas»
   sin zonas dejaba el restaurante repartiendo a cualquier dirección. Ahora
   nada se guarda hasta «Guardar» en la barra de abajo, la misma de toda la
   pantalla, con «Descartar» para volver a lo guardado. */

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { elegirModoDeEntrega } from '@/lib/actions/restaurant';
import type { ModoEntrega } from '@/lib/ajustes-estado';
import RestaurantLocationEditor, { type CostoEnvioDistancia } from '@/components/admin/restaurant-location-editor';
import DeliveryZonesEditor, { type ZoneDraft } from '@/components/admin/delivery-zones-editor';
import SaveBar, { type SaveStatus } from '@/components/admin/save-bar';
import type { Restaurant } from '@/types';
import s from './ajustes.module.css';

const OPCIONES: { v: 'zonas' | 'distancia' | 'cualquiera'; label: string }[] = [
  { v: 'zonas', label: 'Por zonas' },
  { v: 'distancia', label: 'Por distancia' },
  { v: 'cualquiera', label: 'A cualquier dirección' },
];

export default function ModoDeEntrega({ restaurant, modo: modoGuardado, zonas, envio }: {
  restaurant: Restaurant;
  modo: ModoEntrega;
  zonas: ZoneDraft[];
  /** Tarifa única y tramos por distancia guardados (ENTREGA-01). */
  envio?: CostoEnvioDistancia;
}) {
  const [vista, setVista] = useState<ModoEntrega>(modoGuardado);
  /* Cambia al descartar: vuelve a montar los editores con lo guardado. */
  const [version, setVersion] = useState(0);
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const [pendiente, start] = useTransition();
  const [estado, setEstado] = useState<SaveStatus>(null);

  /* ¿La pestaña elegida es otra manera de repartir que la guardada? */
  const cambia = vista !== modoGuardado;

  function descartar() {
    setVista(modoGuardado);
    setVersion((v) => v + 1);
    setEstado(null);
  }

  async function guardarCualquiera() {
    const ok = await confirm({
      title: '¿Repartir a cualquier dirección?',
      description: zonas.length > 0
        ? `Cualquier dirección podrá pedirte a domicilio y tus ${zonas.length} ${zonas.length === 1 ? 'zona se apaga' : 'zonas se apagan'}. Si no llegas a todas partes, elige zonas o una distancia.`
        : 'Cualquier dirección podrá pedirte a domicilio, aunque quede lejos. Si no llegas a todas partes, elige zonas o una distancia.',
      confirmLabel: 'Sí, a cualquier dirección',
      destructive: true,
    });
    if (!ok) return;
    start(async () => {
      const r = await elegirModoDeEntrega(restaurant.id, 'cualquiera');
      if ('error' in r) { setEstado({ error: r.error }); return; }
      setEstado({ saved: true });
      router.refresh();
    });
  }

  const conUbicacion = restaurant.location_lat != null && restaurant.location_lng != null;

  return (
    <div style={{ display: 'grid', gap: 10, marginBottom: 20 }}>
      <b style={{ fontSize: 15, color: 'var(--u-text)' }}>¿A dónde repartes?</b>
      <div className={s.seg} role="radiogroup" aria-label="Cómo repartes a domicilio" aria-busy={pendiente}>
        {OPCIONES.map((o) => {
          const on = vista === o.v || (vista === 'ambos' && o.v !== 'cualquiera');
          return (
            <button key={o.v} type="button" role="radio" aria-checked={on} data-on={on ? '1' : undefined}
              disabled={pendiente} onClick={() => { setVista(o.v); setEstado(null); }}>{o.label}</button>
          );
        })}
      </div>
      {vista === 'ambos' && (
        <p className={s.aviso} style={{ margin: 0 }}>
          <strong>Hoy usas zonas y distancia a la vez:</strong> el cliente tiene que elegir una zona y además estar dentro de la distancia. Elige una de las dos si no lo quieres así.
        </p>
      )}
      {vista === 'cualquiera' && (
        <p className={s.aviso} style={{ margin: 0 }}>
          <strong>{cambia ? 'Si guardas, cualquier dirección podrá pedirte a domicilio.' : 'Cualquier dirección puede pedirte a domicilio.'}</strong> Si no llegas a todas partes, elige zonas o una distancia.
        </p>
      )}
      {cambia && vista === 'zonas' && (
        <p className={s.nota} style={{ margin: 0 }}>
          Agrega tu primera zona y guarda. Hasta entonces sigues repartiendo como antes.
        </p>
      )}
      {dialog}
      {(vista === 'distancia' || vista === 'ambos') && (
        <RestaurantLocationEditor
          key={`d${version}`}
          restaurant={restaurant}
          sinInterruptor
          cambiaModo={cambia}
          zonasQueSeApagan={cambia ? zonas.length : 0}
          onDiscard={descartar}
          envio={envio}
        />
      )}
      {(vista === 'zonas' || vista === 'ambos') && (
        <DeliveryZonesEditor
          key={`z${version}`}
          restaurantId={restaurant.id}
          initialZones={zonas}
          cambiaModo={cambia}
          quitaDistancia={cambia && restaurant.delivery_radius_km != null && conUbicacion}
          onDiscard={descartar}
        />
      )}
      {vista === 'cualquiera' && (
        <SaveBar
          dirty={cambia}
          pending={pendiente}
          status={estado}
          onSave={guardarCualquiera}
          onDiscard={descartar}
          hint="Cambias a repartir a cualquier dirección"
          label="Guardar"
        />
      )}
    </div>
  );
}
