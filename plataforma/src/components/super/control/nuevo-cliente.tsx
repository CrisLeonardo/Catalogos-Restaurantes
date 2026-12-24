'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { createRestaurant } from '@/lib/actions/super-admin';
import { PLANS, PUBLIC_PLANS, planPresentation, type PlanCode, type PlanPricing } from '@/lib/plans';
import Formulario, { Interruptor } from './formulario';
import { dinero, Eti } from './piezas';
import s from './control.module.css';

/** Un local nuevo con el acceso de su dueño, o una carta de muestra sin dueño. */
export default function NuevoCliente({ precios, diasPrueba, correoDisponible }: { precios: PlanPricing; diasPrueba: number; correoDisponible: boolean }) {
  const router = useRouter();
  const [muestra, setMuestra] = useState(false);
  const [plan, setPlan] = useState<PlanCode>('ESTANDAR');
  const [id, setId] = useState<string>();
  const conPrueba = !muestra && plan !== 'BASICO' && diasPrueba > 0;

  return (
    <Formulario
      delicado
      accion={async (previo, datos) => {
        const r = await createRestaurant(null, datos);
        if (r?.id) { setId(r.id); router.push(`/super/restaurantes/${r.id}`); }
        return r;
      }}
    >
      {(guardando) => (
        <>
          <Eti>El local</Eti>
          <section className={`${s.tarj} ${s.caja} ${s.form}`}>
            <label className={`${s.campo} ${s.entero}`}>Nombre<input name="name" required minLength={2} maxLength={80} autoFocus autoComplete="off" placeholder="Pizzería Don Tono" /></label>
            {!muestra && <label className={s.campo}>Correo del dueño<input name="email" type="email" required autoComplete="off" placeholder="dueno@correo.com" /><small>{correoDisponible ? 'Ahí le llega el enlace para crear su contraseña.' : 'Con ese correo entra. El correo de Leogin no está conectado: su contraseña se la entregas tú.'}</small></label>}
            <label className={s.campo}>WhatsApp del local<input name="whatsapp" type="tel" inputMode="tel" autoComplete="off" placeholder="5555-0000" /></label>
          </section>
          <Eti>Plan</Eti>
          <section className={s.tarj}>
            <div className={s.planes} role="radiogroup" aria-label="Plan">
              {(PUBLIC_PLANS as PlanCode[]).map((code) => {
                const o = planPresentation({ plan: code, pricing: precios });
                return (
                  <label key={code}>
                    <input type="radio" name="plan" value={code} checked={plan === code} onChange={() => setPlan(code)} />
                    <span><b>{o.name}</b><small>{PLANS[code].tagline}</small></span>
                    <b>{o.publicAmount > 0 ? dinero(o.publicAmount) : 'Q0'}</b>
                  </label>
                );
              })}
            </div>
          </section>
          <section className={`${s.tarj} ${s.aparte}`}>
            <Interruptor campo="es_muestra" nombre="Es una carta de muestra" detalle="Para enseñarla. No cuenta como cliente, no se cobra y no sale en buscadores." encendido={muestra} alCambiar={setMuestra} />
          </section>
          <div className={`${s.junta} ${s.aparte}`}>
            <button type="submit" className={`${s.boton} ${s.principal}`} disabled={guardando || !!id}>{guardando ? 'Creando…' : muestra ? 'Crear la muestra' : 'Crear el cliente'}</button>
            {conPrueba && <span className={`${s.t3} ${s.chico}`}>Empieza con {diasPrueba} días de prueba.</span>}
          </div>
        </>
      )}
    </Formulario>
  );
}
