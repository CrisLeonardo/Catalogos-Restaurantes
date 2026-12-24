'use client';

/* Quién entra a un local, con qué papel, y dar o quitar el acceso. */

import { useState } from 'react';
import { Icon } from '@/components/icons';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { changeMembershipRole, grantMembership, revokeMembership } from '@/lib/actions/memberships';
import { createRestaurantUser, deleteRestaurantUser } from '@/lib/actions/super-admin';
import { haceTiempo } from '@/lib/dates';
import { consecuenciaDePapel, PAPELES } from '@/lib/permisos-trabajo';
import AyudaParaEntrar, { type CuentaParaAyudar } from './ayuda';
import Formulario, { useAccion } from './formulario';
import { Eti, Vacio } from './piezas';
import s from './control.module.css';

export type Acceso = CuentaParaAyudar & {
  nombre: string;
  /** Lo que hace aquí: 'OWNER', 'puesto:caja'… Vacío = permisos a medida. */
  papel: string;
  papelEnPalabras: string;
  /** Entra por membresía: se le quita este local y nada más. */
  porMembresia: boolean;
  entraCon: string;
  ultimoAcceso: string | null;
};

export default function Accesos({ local, accesos, correoDisponible, ahora }: {
  local: { id: string; nombre: string; telefono: string | null }; accesos: Acceso[]; correoDisponible: boolean; ahora: number;
}) {
  const [abierta, setAbierta] = useState<string | null>(null);
  const [dando, setDando] = useState(false);
  return (
    <>
      <Eti n={accesos.length} accion={<button type="button" className={s.boton} onClick={() => setDando(true)}><Icon name="plus" size={18} strokeWidth={1.5} />Dar acceso</button>}>Quién entra</Eti>
      {accesos.length === 0 ? <Vacio titulo="Nadie tiene acceso.">Dale acceso a su dueño para que pueda entrar a su panel.</Vacio> : (
        <ul className={s.tarj}>
          {accesos.map((a) => {
            const abierto = abierta === a.id;
            return (
              <li key={a.id} className={s.lin}>
                <div><b>{a.nombre}</b><small>{a.papelEnPalabras}. {a.entraCon}{!a.esPin && a.correo && a.correo !== a.nombre ? `, ${a.correo}` : ''}. {a.ultimoAcceso ? `Entró ${haceTiempo(a.ultimoAcceso, ahora)}` : 'Nunca ha entrado'}</small></div>
                <button type="button" className={s.boton} aria-expanded={abierto} onClick={() => setAbierta(abierto ? null : a.id)}>{abierto ? 'Cerrar' : 'Ayudarle a entrar'}</button>
                {abierto && (
                  <>
                    <AyudaParaEntrar cuenta={a} telefonos={local.telefono ? [local.telefono] : []} correoDisponible={correoDisponible} restaurantId={local.id} />
                    <PapelYSalida acceso={a} local={local} />
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {dando && <DarAcceso local={local} alCerrar={() => setDando(false)} />}
    </>
  );
}

function PapelYSalida({ acceso: a, local }: { acceso: Acceso; local: { id: string; nombre: string } }) {
  const { confirm, dialog } = useConfirm();
  const { correr, pendiente, error } = useAccion();
  const datos = (papel?: string) => { const f = new FormData(); f.set('restaurantId', local.id); f.set('userId', a.id); if (papel) f.set('role', papel); return f; };

  async function cambiarPapel(papel: string) {
    const si = await confirm({
      title: `¿Cambiar el papel de ${a.nombre}?`, description: consecuenciaDePapel(papel) ?? undefined,
      confirmLabel: 'Cambiar', destructive: false,
    });
    if (si) correr(() => changeMembershipRole(null, datos(papel)), { delicada: true });
  }
  async function quitar() {
    const si = await confirm({
      title: `¿Quitarle el acceso a ${a.nombre}?`,
      description: a.porMembresia ? `Ya no entra a ${local.nombre}. Su cuenta y sus otros locales no se tocan.` : `Ya no entra a ${local.nombre} y se borra su usuario.`,
      confirmLabel: 'Quitar el acceso',
    });
    if (si) correr(() => (a.porMembresia ? revokeMembership : deleteRestaurantUser)(null, datos()), { delicada: true });
  }

  return (
    <div className={`${s.abierto} ${s.junta}`}>
      {a.porMembresia && (
        <label className={s.campo}>Qué hace aquí
          <select value={a.papel} disabled={pendiente} onChange={(e) => void cambiarPapel(e.target.value)}>
            {a.papel === '' && <option value="" disabled>Permisos a medida</option>}
            {PAPELES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </label>
      )}
      <button type="button" className={`${s.boton} ${s.peligro}`} disabled={pendiente} onClick={() => void quitar()}>Quitarle el acceso</button>
      {error && <p className={s.error} role="alert">{error}</p>}
      {dialog}
    </div>
  );
}

function ElegirPapel() {
  const [papel, setPapel] = useState('');
  return (
    <label className={s.campo}>Qué va a hacer
      <select name="role" value={papel} onChange={(e) => setPapel(e.target.value)} required>
        <option value="" disabled>Elige su papel</option>
        {PAPELES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
      </select>
      {papel && <small>{consecuenciaDePapel(papel)}</small>}
    </label>
  );
}

function DarAcceso({ local, alCerrar }: { local: { id: string; nombre: string }; alCerrar: () => void }) {
  const [nueva, setNueva] = useState(false);
  const [clave, setClave] = useState('');
  function generar() {
    const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const n = new Uint32Array(12);
    crypto.getRandomValues(n);
    setClave(Array.from(n, (x) => letras[x % letras.length]).join(''));
  }
  return (
    <HojaOperativa
      className={s.hoja} label="Dar acceso" onClose={alCerrar} resumen={local.nombre}
      footer={<button type="submit" form="dar-acceso" className={`${s.boton} ${s.principal}`}>{nueva ? 'Crear su acceso' : 'Dar acceso'}</button>}
    >
      <div className={s.opciones}>
        <button type="button" aria-pressed={!nueva} onClick={() => setNueva(false)}>Ya tiene cuenta de Leogin</button>
        <button type="button" aria-pressed={nueva} onClick={() => setNueva(true)}>Es alguien nuevo</button>
      </div>
      <Formulario key={String(nueva)} id="dar-acceso" clase={s.pila} delicado accion={nueva ? createRestaurantUser : grantMembership} campos={{ restaurantId: local.id }} alTerminar={alCerrar}>
        {() => (
          <>
            {nueva && <label className={s.campo}>Nombre<input name="full_name" autoComplete="off" required /></label>}
            <label className={s.campo}>Correo<input name="email" type="email" required autoComplete="off" /></label>
            <ElegirPapel />
            {nueva && (
              <div>
                <div className={s.nota}>
                  <label className={s.campo}>Contraseña<input name="password" value={clave} onChange={(e) => setClave(e.target.value)} required minLength={8} autoComplete="off" spellCheck={false} placeholder="Mínimo 8 letras o números" /></label>
                  <button type="button" className={s.boton} onClick={generar}>Generar</button>
                </div>
                <p className={`${s.t3} ${s.chico}`}>Cópiala ahora: no se vuelve a mostrar. Se le pide cambiarla al entrar.</p>
              </div>
            )}
            {!nueva && <p className={`${s.t3} ${s.chico}`}>Para traspasar el local, primero nombra dueño al nuevo y después quita al anterior.</p>}
          </>
        )}
      </Formulario>
    </HojaOperativa>
  );
}
