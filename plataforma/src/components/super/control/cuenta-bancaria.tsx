'use client';

import type { PlatformContactSettings } from '@/lib/db/contacto-plataforma';
import { guardarContacto, guardarCuenta } from '@/lib/actions/control-ajustes';
import { FormularioDeAjuste } from './formulario';
import s from './control.module.css';

/** La cuenta donde te depositan: la ven tus clientes al pagar. */
export default function FormularioDeCuenta({ cuenta: c }: { cuenta: PlatformContactSettings }) {
  return (
    <FormularioDeAjuste accion={guardarCuenta} guardar="Guardar cuenta" delicado>
      <section className={`${s.tarj} ${s.caja} ${s.form}`}>
        <label className={s.campo}>Banco<input name="pay_bank" defaultValue={c.pay_bank} maxLength={80} autoComplete="off" /></label>
        <label className={s.campo}>Tipo de cuenta<input name="pay_account_type" defaultValue={c.pay_account_type} maxLength={80} placeholder="Monetaria" autoComplete="off" /></label>
        <label className={s.campo}>Número de cuenta<input name="pay_account_number" defaultValue={c.pay_account_number} inputMode="numeric" maxLength={40} autoComplete="off" /></label>
        <label className={s.campo}>A nombre de<input name="pay_account_holder" defaultValue={c.pay_account_holder} maxLength={80} autoComplete="off" /></label>
        <label className={`${s.campo} ${s.entero}`}>Algo más que deban saber<textarea name="payment_instructions" rows={2} maxLength={600} defaultValue={c.payment_instructions} placeholder="Pon el nombre de tu restaurante en la descripción." /></label>
      </section>
    </FormularioDeAjuste>
  );
}

export function FormularioDeContacto({ whatsapp, correo }: { whatsapp: string; correo: string }) {
  return (
    <FormularioDeAjuste accion={guardarContacto} guardar="Guardar contacto" delicado>
      <section className={`${s.tarj} ${s.caja} ${s.form}`}>
        <label className={s.campo}>WhatsApp<input name="support_whatsapp" type="tel" defaultValue={whatsapp} maxLength={20} placeholder="5555-0100" /></label>
        <label className={s.campo}>Correo<input name="support_email" type="email" defaultValue={correo} maxLength={120} placeholder="hola@ejemplo.com" /></label>
      </section>
    </FormularioDeAjuste>
  );
}
