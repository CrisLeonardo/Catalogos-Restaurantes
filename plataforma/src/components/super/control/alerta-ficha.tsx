'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import type { Asunto } from '@/lib/super/cola';
import HojaAsunto, { type Contacto } from './hoja-asunto';
import { ICONO_DE_ASUNTO } from './pendientes';
import s from './control.module.css';

/** Lo pendiente de este cliente, el mismo asunto que sale en Hoy. */
export default function AlertaDeFicha({ asuntos, contacto, guarda }: { asuntos: Asunto[]; contacto: Contacto; guarda: boolean }) {
  const [abierto, setAbierto] = useState<Asunto | null>(null);
  return (
    <>
      {asuntos.map((a) => (
        <div key={a.clave} className={s.alerta}>
          <Icon name={ICONO_DE_ASUNTO[a.tipo]} size={20} strokeWidth={1.5} />
          <p><b>{a.frase}</b></p>
          {a.mensaje !== null
            ? <button type="button" className={s.boton} onClick={() => setAbierto(a)}>{a.boton}</button>
            : <Link className={s.boton} href={a.href}>{a.boton}</Link>}
        </div>
      ))}
      {abierto && <HojaAsunto asunto={abierto} contacto={contacto} guarda={guarda} enSuFicha alCerrar={() => setAbierto(null)} />}
    </>
  );
}
