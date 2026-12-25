'use client';

import { guardarReglas } from '@/lib/actions/control-ajustes';
import { DIAS_PRUEBA } from '@/lib/plans';
import { FormularioDeAjuste, Interruptor } from './formulario';
import s from './control.module.css';

export default function FormularioDeReglas({ gracia, prueba, generar, pausar, correos }: { gracia: number; prueba: boolean; generar: boolean; pausar: boolean; correos: boolean }) {
  return (
    <FormularioDeAjuste accion={guardarReglas} guardar="Guardar reglas" delicado>
      <section className={s.tarj}>
        <Interruptor campo="prueba" inicial={prueba} nombre={`Prueba gratis de ${DIAS_PRUEBA} días`} detalle="Quien se registra puede usar un plan de pago antes de pagar." />
        <Interruptor campo="billing_auto_generate" inicial={generar} nombre="Generar los cobros cada mes" detalle="Cada cliente en su propia fecha." />
        <Interruptor campo="cobro_avisos_correo" inicial={correos} nombre="Avisar por correo" detalle="Antes de que venza, y otra vez si sigue pendiente." />
        <Interruptor campo="billing_auto_suspend" inicial={pausar} nombre="Pausar a quien no pague" detalle="Al terminar los días de gracia. Su carta sigue visible, solo deja de recibir pedidos." />
        <div className={s.lin}>
          <div><b>Días de gracia</b><small>Lo que se espera después de vencer antes de pausar.</small></div>
          <label className={s.campo}><span className={s.oculto}>Días de gracia</span><span className={s.con}><input name="billing_grace_days" inputMode="numeric" maxLength={2} defaultValue={gracia} required /><i>{gracia === 1 ? 'día' : 'días'}</i></span></label>
        </div>
      </section>
    </FormularioDeAjuste>
  );
}
