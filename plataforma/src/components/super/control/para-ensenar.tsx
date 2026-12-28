'use client';

/* «Para enseñarle»: su carta para que pida y, al lado, con qué se entra a
   su panel para ver caer el pedido. Los avisos flotantes quedan debajo de
   la hoja, así que aquí el «Copiado» se dice en el mismo botón. */

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { crearAccesoDeMuestra } from '@/lib/actions/control-ventas';
import type { Prospecto } from '@/lib/super/prospectos';
import { useAccion } from './formulario';
import s from './control.module.css';

type Muestra = NonNullable<Prospecto['muestra']>;

function useCopiado() {
  const [que, setQue] = useState<{ cual: string; bien: boolean } | null>(null);
  const reloj = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(reloj.current), []);
  async function copiar(cual: string, texto: string) {
    const bien = await navigator.clipboard.writeText(texto).then(() => true, () => false);
    setQue({ cual, bien });
    window.clearTimeout(reloj.current);
    reloj.current = window.setTimeout(() => setQue(null), 4000);
  }
  return { que, copiar };
}

export default function ParaEnsenar({ id, muestra, conAcceso, principal }: {
  id: string;
  muestra: Muestra;
  /** A un cliente no se le enseña con usuario de muestra: ya tiene el suyo. */
  conAcceso: boolean;
  /** «Entrar a su panel» es lo principal de la hoja. */
  principal: boolean;
}) {
  const { correr, pendiente, error } = useAccion();
  const { que, copiar } = useCopiado();
  const acceso = conAcceso ? muestra.acceso : undefined;
  const nombre = new URL(muestra.url).hostname.split('.')[0];

  const botonCopiar = (cual: string, texto: string, etiqueta: string) => (
    <button type="button" className={`${s.boton} ${s.icono}`} aria-label={etiqueta} onClick={() => void copiar(cual, texto)}>
      <Icon name={que?.cual === cual && que.bien ? 'check' : 'copy'} size={18} strokeWidth={1.5} />
    </button>
  );

  return (
    <div>
      <h3 className={s.sub}>Para enseñarle</h3>
      <div className={s.llave}>
        <div>
          <p><small>Su carta, para que pida</small><b>{nombre}</b></p>
          <span className={s.par}>
            <a className={`${s.boton} ${s.icono}`} href={muestra.url} target="_blank" rel="noopener noreferrer" aria-label="Ver su carta"><Icon name="arrowUpRight" size={18} strokeWidth={1.5} /></a>
            <a className={`${s.boton} ${s.icono}`} href={`/api/qr?url=${encodeURIComponent(muestra.url)}`} target="_blank" rel="noopener noreferrer" aria-label="QR de su carta"><Icon name="qr" size={18} strokeWidth={1.5} /></a>
          </span>
        </div>
        {acceso && (
          <>
            <div>
              <p><small>Usuario de su panel</small><b>{acceso.usuario}</b></p>
              {botonCopiar('usuario', acceso.usuario, 'Copiar usuario')}
            </div>
            <div>
              <p><small>Contraseña</small><b data-clave="">{acceso.clave}</b></p>
              {botonCopiar('clave', acceso.clave, 'Copiar contraseña')}
            </div>
            <div data-accion="">
              <a
                className={principal ? `${s.boton} ${s.principal}` : s.boton} href={acceso.entrar} target="_blank" rel="noopener noreferrer"
                onClick={() => void copiar('entrar', acceso.clave)}
              >
                <Icon name="entrar" size={18} strokeWidth={1.5} />Entrar a su panel
              </a>
            </div>
          </>
        )}
        {acceso === null && (
          <div data-accion="">
            <p>Todavía no tiene acceso a su panel.</p>
            <button type="button" className={principal ? `${s.boton} ${s.principal}` : s.boton} disabled={pendiente} onClick={() => correr(() => crearAccesoDeMuestra(id), { delicada: true })}>
              {pendiente ? 'Creando…' : 'Crear su acceso'}
            </button>
            <small>Queda como carta de muestra: no cuenta como cliente ni sale en buscadores.</small>
          </div>
        )}
      </div>
      <p className={`${s.t2} ${s.chico} ${s.dicho}`} role="status">
        {que && (!que.bien ? 'No se pudo copiar. Selecciona el texto y cópialo.'
          : que.cual === 'entrar' ? 'Contraseña copiada: pégala y entra.' : 'Copiado.')}
      </p>
      {muestra.vacia && <p className={`${s.t2} ${s.chico}`}>Su carta todavía no tiene platillos.</p>}
      {error && <p className={s.error} role="alert">{error}</p>}
    </div>
  );
}
