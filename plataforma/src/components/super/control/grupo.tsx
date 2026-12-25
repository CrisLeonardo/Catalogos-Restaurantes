'use client';

import Link from 'next/link';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { deleteOrganization, moverDeGrupo } from '@/lib/actions/super-admin';
import Formulario, { useAccion } from './formulario';
import { Eti, Iniciales, Vacio } from './piezas';
import s from './control.module.css';

type Local = { id: string; nombre: string };

export default function Grupo({ grupo, sucursales, disponibles }: { grupo: Local; sucursales: (Local & { detalle: string })[]; disponibles: Local[] }) {
  const { confirm, dialog } = useConfirm();
  const { correr, pendiente, error } = useAccion();

  async function sacar(l: Local) {
    const si = await confirm({ title: `¿Sacar ${l.nombre} del grupo?`, description: 'Sigue funcionando por su cuenta. Deja de salir en la dirección del grupo.', confirmLabel: 'Sacar', destructive: false });
    if (si) correr(() => { const f = new FormData(); f.set('restaurantId', l.id); return moverDeGrupo(null, f); });
  }
  async function eliminar() {
    const si = await confirm({ title: `¿Eliminar el grupo «${grupo.nombre}»?`, description: 'Sus sucursales siguen funcionando, cada una por su cuenta. La dirección del grupo deja de abrir.', confirmLabel: 'Eliminar el grupo' });
    if (si) correr(() => { const f = new FormData(); f.set('id', grupo.id); return deleteOrganization(null, f); }, { delicada: true });
  }

  return (
    <>
      <Eti n={sucursales.length}>Sucursales</Eti>
      {sucursales.length === 0 ? <Vacio titulo="Sin sucursales.">Agrega una abajo.</Vacio> : (
        <ul className={s.tarj}>
          {sucursales.map((l) => (
            <li key={l.id} className={s.lin}>
              <Iniciales nombre={l.nombre} />
              <div><b><Link className={s.limpio} href={`/super/restaurantes/${l.id}`}>{l.nombre}</Link></b><small>{l.detalle}</small></div>
              <button type="button" className={s.boton} disabled={pendiente} onClick={() => void sacar(l)}>Sacar del grupo</button>
            </li>
          ))}
        </ul>
      )}
      {disponibles.length > 0 && (
        <Formulario accion={moverDeGrupo} campos={{ orgId: grupo.id }} clase={s.agregar}>
          {(guardando) => (
            <>
              <label className={s.campo}>Agregar una sucursal
                <select name="restaurantId" required defaultValue=""><option value="" disabled>Elige un local</option>{disponibles.map((l) => <option key={l.id} value={l.id}>{l.nombre}</option>)}</select>
              </label>
              <button type="submit" className={s.boton} disabled={guardando}>{guardando ? 'Guardando…' : 'Agregar'}</button>
            </>
          )}
        </Formulario>
      )}
      <Eti>Eliminar</Eti>
      <div className={`${s.tarj} ${s.lin}`}>
        <div><b>Eliminar el grupo</b><small>Sus sucursales no se borran.</small></div>
        <button type="button" className={`${s.boton} ${s.peligro}`} disabled={pendiente} onClick={() => void eliminar()}>Eliminar</button>
      </div>
      {error && <p className={s.error} role="alert">{error}</p>}
      {dialog}
    </>
  );
}
