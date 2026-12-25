'use client';

/* El plan de un cliente, sus funciones de cortesía y lo acordado con él. */

import { useState } from 'react';
import { Icon } from '@/components/icons';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { fijarPrecioVigente, saveBillingConfig } from '@/lib/actions/billing';
import { updateRestaurantPlan } from '@/lib/actions/super-admin';
import type { BillingConfig } from '@/lib/db/billing';
import { ACTIVATABLE_MODULES } from '@/lib/modules';
import { INCLUDED_MODULES, PLANS, PUBLIC_PLANS, planFeatureFloor, planPresentation, withPlanFloor, type PlanCode, type PlanPricing } from '@/lib/plans';
import Formulario, { Interruptor, useAccion } from './formulario';
import { dinero } from './piezas';
import s from './control.module.css';

const FUNCIONES = [
  { clave: 'orders', titulo: 'Pedidos en línea' },
  { clave: 'whatsapp_notify', titulo: 'Aviso por WhatsApp' },
  { clave: 'analitica', titulo: 'Analítica' },
  { clave: 'inventario', titulo: 'Inventario' },
  { clave: 'finanzas', titulo: 'Finanzas' },
  { clave: 'personal', titulo: 'Personal y permisos' },
] as const;
const EXTRAS: { clave: string; titulo: string; campo: string }[] = [
  ...FUNCIONES.map((f) => ({ clave: f.clave as string, titulo: f.titulo, campo: `feature_${f.clave}` })),
  ...ACTIVATABLE_MODULES.map((m) => ({ clave: m.key as string, titulo: m.label, campo: `managed_${m.key}` })),
];

const loTrae = (plan: PlanCode, clave: string) =>
  (planFeatureFloor(plan) as Record<string, boolean>)[clave] === true || (INCLUDED_MODULES[plan] as string[]).includes(clave);

export default function PlanDelCliente({ id, nombre, plan, modulos, precios, cobro }: {
  id: string; nombre: string; plan: PlanCode; modulos: Record<string, boolean>; precios: PlanPricing; cobro: BillingConfig | null;
}) {
  const [elegido, setElegido] = useState(plan);
  const enBase = withPlanFloor(plan, modulos);
  // Cortesía = lo que tiene sin que su plan lo traiga. Cambiar de plan no se la quita.
  const cortesiaInicial = EXTRAS.filter((x) => enBase[x.clave] === true && !loTrae(plan, x.clave)).map((x) => x.clave);
  const [cortesia, setCortesia] = useState(cortesiaInicial);
  const { confirm, dialog } = useConfirm();
  const { correr, pendiente, error } = useAccion();

  const cambioPlan = elegido !== plan;
  const cambioCortesia = cortesia.length !== cortesiaInicial.length || cortesia.some((c) => !cortesiaInicial.includes(c));
  const planes = (PUBLIC_PLANS as PlanCode[]).includes(plan) ? (PUBLIC_PLANS as PlanCode[]) : [...(PUBLIC_PLANS as PlanCode[]), plan];
  const opciones = planes.map((code) => planPresentation({ plan: code, pricing: precios }));
  const nuevo = opciones.find((o) => o.code === elegido)!;

  async function guardar() {
    if (cambioPlan) {
      const manual = cobro?.auto_price === false;
      const si = await confirm({
        title: `¿Pasar ${nombre} a ${nuevo.name}?`,
        description: manual
          ? `Sigue pagando ${dinero(cobro!.monthly_fee, cobro!.currency)} al mes, como lo acordaron. Cambian sus funciones.`
          : nuevo.publicAmount > 0 ? `Paga ${dinero(nuevo.publicAmount)} al mes. Los cobros que ya tiene no cambian.` : 'Deja de pagar mensualidad. Los cobros que ya tiene no cambian.',
        confirmLabel: `Pasar a ${nuevo.name}`, destructive: false,
      });
      if (!si) return;
    }
    correr(() => {
      const f = new FormData();
      f.set('id', id); f.set('plan_actual', elegido);
      f.set('feature_multi_branch', String(modulos.multi_branch === true));
      for (const x of EXTRAS) f.set(x.campo, String(loTrae(elegido, x.clave) || cortesia.includes(x.clave)));
      return updateRestaurantPlan(null, f);
    });
  }

  return (
    <>
      <section className={s.tarj}>
        <div className={s.planes} role="radiogroup" aria-label="Plan">
          {opciones.map((o) => (
            <label key={o.code}>
              <input type="radio" name="plan" value={o.code} checked={elegido === o.code} onChange={() => setElegido(o.code)} />
              <span><b>{o.name}</b><small>{o.code === plan && !(PUBLIC_PLANS as PlanCode[]).includes(plan) ? 'Ya no se ofrece' : PLANS[o.code].tagline}</small></span>
              <b>{o.publicAmount > 0 ? dinero(o.publicAmount) : 'Q0'}</b>
            </label>
          ))}
        </div>
        <details className={s.mas}>
          <summary><Icon name="chevronRight" size={18} strokeWidth={1.5} />Funciones extra de cortesía{cortesia.length > 0 && <span className={s.t3}>{cortesia.length}</span>}</summary>
          {EXTRAS.filter((x) => !(FUNCIONES.some((f) => f.clave === x.clave) && loTrae(elegido, x.clave))).map((x) => {
            const incluida = loTrae(elegido, x.clave);
            return (
              <Interruptor
                key={x.clave} nombre={x.titulo} bloqueado={incluida} encendido={incluida || cortesia.includes(x.clave)}
                detalle={incluida ? `Ya viene en ${nuevo.name}` : `No viene en ${nuevo.name}. Si la enciendes, no se le cobra.`}
                alCambiar={(v) => setCortesia((l) => (v ? [...l, x.clave] : l.filter((c) => c !== x.clave)))}
              />
            );
          })}
        </details>
        {(cambioPlan || cambioCortesia) && (
          <div className={`${s.lin} ${s.guardar}`}>
            <div><b>{cambioPlan ? `Pasa a ${nuevo.name}` : 'Cambiaste sus funciones'}</b><small>Todavía no se guarda.</small></div>
            <button type="button" className={s.boton} disabled={pendiente} onClick={() => { setElegido(plan); setCortesia(cortesiaInicial); }}>Dejarlo como estaba</button>
            <button type="button" className={`${s.boton} ${s.principal}`} disabled={pendiente} onClick={() => void guardar()}>{pendiente ? 'Guardando…' : cambioPlan ? 'Cambiar de plan' : 'Guardar'}</button>
          </div>
        )}
        {error && <p className={`${s.error} ${s.caja}`} role="alert">{error}</p>}
      </section>
      {dialog}
    </>
  );
}

/** Lo que se habló con este cliente y no sale del plan. */
export function Acuerdos({ id, cobro, vigente, planNombre, gracia, plan }: {
  id: string; cobro: BillingConfig | null; vigente: number; planNombre: string; plan: PlanCode;
  /** Días de gracia de todos, si este no tiene los suyos. */
  gracia: number;
}) {
  const [delPlan, setDelPlan] = useState(cobro?.auto_price ?? true);
  const { confirm, dialog } = useConfirm();
  const { correr, pendiente, error } = useAccion();
  const moneda = cobro?.currency ?? 'GTQ';
  const acordado = cobro?.auto_price && cobro.plan_del_precio === plan ? cobro.monthly_fee : vigente;
  const difiere = cobro?.auto_price === true && Math.abs(acordado - vigente) >= 1;

  async function alVigente() {
    const si = await confirm({
      title: `¿Pasarlo a ${dinero(vigente, moneda)} al mes?`,
      description: `Desde el próximo cobro paga ${dinero(vigente, moneda)} en vez de ${dinero(acordado, moneda)}. Los cobros que ya tiene no cambian.`,
      confirmLabel: `Pasar a ${dinero(vigente, moneda)}`, destructive: false,
    });
    if (si) correr(() => { const f = new FormData(); f.set('restaurantId', id); return fijarPrecioVigente(null, f); }, { delicada: true });
  }

  return (
    <section className={s.tarj}>
      {difiere && (
        <div className={s.lin}>
          <div><b>Conserva {dinero(acordado, moneda)} al mes</b><small>Hoy {planNombre} cuesta {dinero(vigente, moneda)}.</small></div>
          <button type="button" className={s.boton} disabled={pendiente} onClick={() => void alVigente()}>Pasarlo a {dinero(vigente, moneda)}</button>
          {error && <p className={s.error} role="alert">{error}</p>}
        </div>
      )}
      <Formulario
        accion={saveBillingConfig} aviso="Acuerdo guardado"
        campos={{ restaurantId: id, currency: moneda, setup_fee: String(cobro?.setup_fee ?? 0), started_at: cobro?.started_at ?? '' }}
      >
        {(guardando) => (
          <>
            <Interruptor nombre="Cobrarle el precio de su plan" detalle={`${dinero(acordado, moneda)} al mes. No le sube aunque cambie la tarifa.`} campo="auto_price" encendido={delPlan} alCambiar={setDelPlan} />
            <div className={`${s.form} ${s.enTarjeta}`}>
              {!delPlan && <label className={s.campo}>Mensualidad acordada<input name="monthly_fee" type="number" inputMode="decimal" min="0" step="0.01" required defaultValue={cobro?.monthly_fee ?? vigente} /></label>}
              <label className={s.campo}>Día de cobro<input name="billing_day" type="number" inputMode="numeric" min="1" max="28" required defaultValue={cobro?.billing_day ?? 1} /></label>
              <label className={s.campo}>Días de gracia<input name="grace_days" type="number" inputMode="numeric" min="0" max="90" defaultValue={cobro?.grace_days ?? ''} placeholder={`${gracia}, como todos`} /></label>
              <label className={`${s.campo} ${s.entero}`}>Nota del acuerdo<input name="notes" defaultValue={cobro?.notes ?? ''} maxLength={300} autoComplete="off" placeholder="Precio de apertura hasta marzo" /></label>
            </div>
            <Interruptor nombre="No pausarlo aunque se atrase" detalle="Para acuerdos de palabra." campo="admin_override_suspend" inicial={cobro?.admin_override_suspend ?? false} />
            <Interruptor nombre="Cobrarle cada mes" detalle="Apagado, no se le genera la mensualidad." campo="active" inicial={cobro?.active ?? true} />
            <div className={s.lin}><button type="submit" className={`${s.boton} ${s.principal}`} disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar acuerdo'}</button></div>
          </>
        )}
      </Formulario>
      {dialog}
    </section>
  );
}
