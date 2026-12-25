'use client';

import { guardarPrecios } from '@/lib/actions/control-ajustes';
import { FormularioDeAjuste } from './formulario';
import s from './control.module.css';

type PlanConPrecio = { codigo: string; nombre: string; mes: number; instalacion: number; clientes: number | null };

function Precio({ campo, nombre, valor }: { campo: string; nombre: string; valor: number }) {
  return <span className={`${s.con} ${s.monto}`}><span aria-hidden>Q</span><input name={campo} aria-label={nombre} inputMode="decimal" defaultValue={valor} required /></span>;
}

export default function FormularioDePrecios({ planes, grupo }: { planes: PlanConPrecio[]; grupo: number }) {
  return (
    <FormularioDeAjuste accion={guardarPrecios} guardar="Guardar precios" delicado>
      <div className={s.tarj}>
        <table className={s.precio}>
          <thead><tr><th scope="col">Plan</th><th scope="col">Al mes</th><th scope="col">Instalación</th><th scope="col" className={s.sobra}>Clientes</th></tr></thead>
          <tbody>
            {planes.map((p) => (
              <tr key={p.codigo}>
                <th scope="row">{p.nombre}</th>
                <td><Precio campo={`plan_price_${p.codigo}`} nombre={`${p.nombre}, al mes`} valor={p.mes} /></td>
                <td><Precio campo={`setup_fee_${p.codigo}`} nombre={`${p.nombre}, instalación`} valor={p.instalacion} /></td>
                <td className={s.sobra}>{p.clientes ?? '–'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <section className={`${s.tarj} ${s.aparte}`}>
        <div className={s.lin}>
          <div><b>Panel de grupo</b><small>Al mes, para quien junta varios locales en uno.</small></div>
          <Precio campo="group_panel_fee" nombre="Panel de grupo, al mes" valor={grupo} />
        </div>
      </section>
    </FormularioDeAjuste>
  );
}
