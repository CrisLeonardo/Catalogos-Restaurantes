'use client';

import { useState } from 'react';
import { apagarRevision, encenderRevision } from '@/lib/actions/control-ajustes';
import { useAccion } from './formulario';
import Pregunta from './pregunta';
import s from './control.module.css';

/** La base llama a Leogin cada hora: revisa a tus clientes, manda los avisos y los correos. */
export default function MandoDeRevision({ encendida }: { encendida: boolean }) {
  const { correr, pendiente, error } = useAccion();
  const [pregunta, setPregunta] = useState(false);
  return (
    <>
      {encendida
        ? <button type="button" className={`${s.boton} ${s.suave}`} disabled={pendiente} onClick={() => setPregunta(true)}>Apagar</button>
        : <button type="button" className={`${s.boton} ${s.principal}`} disabled={pendiente} onClick={() => correr(encenderRevision, { delicada: true })}>{pendiente ? 'Encendiendo…' : 'Encender'}</button>}
      {error && <p className={`${s.error} ${s.entero}`} role="alert">{error}</p>}
      {pregunta && (
        <Pregunta titulo="¿Apagar la revisión?" texto="Dejas de recibir avisos al celular y no salen los correos de cobro." alCerrar={() => setPregunta(false)} si={
          <button type="button" className={`${s.boton} ${s.peligro}`} onClick={() => { setPregunta(false); correr(apagarRevision, { delicada: true }); }}>Apagar</button>
        } />
      )}
    </>
  );
}
