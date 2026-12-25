'use client';

import { useId, useState } from 'react';
import { anotarSoporte } from '@/lib/actions/super-cola';
import { useAccion } from './formulario';
import s from './control.module.css';

/** Anotar lo que se habló con un cliente. Solo se ve aquí. */
export default function NotaDeSoporte({ restaurantId }: { restaurantId: string }) {
  const { correr, pendiente, error } = useAccion();
  const [texto, setTexto] = useState('');
  const id = useId();
  return (
    <>
      <form className={s.nota} onSubmit={(e) => { e.preventDefault(); correr(() => anotarSoporte({ restaurantId, texto }), { aviso: 'Nota guardada', alTerminar: () => setTexto('') }); }}>
        <label className={s.oculto} htmlFor={id}>Anotar</label>
        <input id={id} value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={600} placeholder="Anota lo que hablaron" autoComplete="off" />
        <button type="submit" className={s.boton} disabled={pendiente || texto.trim().length < 3}>{pendiente ? 'Guardando…' : 'Anotar'}</button>
      </form>
      {error && <p className={s.error} role="alert">{error}</p>}
    </>
  );
}
