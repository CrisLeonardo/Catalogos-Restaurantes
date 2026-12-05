'use client';

import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { MAX_PREGUNTA_LEO } from '@/lib/ayuda/coincidencias-leo';
import s from './leo.module.css';

export function FormularioLeo({ pregunta, onCambiar, onPreguntar, placeholder, aviso }: {
  pregunta: string;
  onCambiar: (texto: string) => void;
  onPreguntar: (texto: string) => void;
  placeholder: string;
  aviso: string;
}) {
  const avisoId = useId();
  return (
    <form className={s.formulario} onSubmit={(event) => {
      event.preventDefault();
      const texto = pregunta.trim();
      if (texto) onPreguntar(texto);
    }}>
      <div className={s.entrada}>
        <Input type="search" value={pregunta} onChange={(event) => onCambiar(event.target.value)}
          placeholder={placeholder} maxLength={MAX_PREGUNTA_LEO} autoComplete="off"
          aria-label="Pregúntale a Leo" aria-describedby={avisoId} required />
        <Button type="submit" size="touch">Preguntar</Button>
      </div>
      <p id={avisoId} className={s.aviso}>{aviso}</p>
    </form>
  );
}
