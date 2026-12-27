'use client';

/* «Carlos ya puede entrar»: el PIN que creó el sistema y cómo dárselo.
   Es la ÚNICA vez que se ve (se guarda cifrado); si se pierde, se crea otro.
   Maqueta: docs/diseno/MAQUETA_COMO_ENTRA_CADA_QUIEN_2026-12-27.html */

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { codigoDePersona, mensajeDeAcceso, PARAMETRO_PERSONA, primerNombre } from '@/lib/personal-acceso';
import s from './staff-panel.module.css';

export default function PinListo({ id, nombre, pin, local, enlaceAcceso, onListo }: {
  id: string;
  nombre: string | null;
  pin: string;
  local: string;
  /** Dirección para entrar; null si el PIN solo sirve en los aparatos del local. */
  enlaceAcceso: string | null;
  onListo: () => void;
}) {
  const tituloRef = useRef<HTMLHeadingElement>(null);
  const [copiado, setCopiado] = useState<'si' | 'no' | null>(null);
  const corto = primerNombre(nombre) || 'Esta persona';
  const enlace = enlaceAcceso ? `${enlaceAcceso}?${PARAMETRO_PERSONA}=${codigoDePersona(id)}` : null;
  const mensaje = mensajeDeAcceso({ nombre, local, pin, enlace });

  // Sale en lugar de una ficha larga: se lleva a la vista y el foco la sigue.
  useEffect(() => {
    tituloRef.current?.focus({ preventScroll: true });
    tituloRef.current?.closest('section')?.scrollIntoView({ block: 'start' });
  }, []);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(mensaje);
      setCopiado('si');
    } catch {
      setCopiado('no');
    }
  }

  return (
    <div className={s.listo}>
      <h2 id="ficha-titulo" ref={tituloRef} tabIndex={-1}>{corto} ya puede entrar</h2>
      <p>
        {enlace
          ? 'Con este PIN entra en la tablet del local y en su propio teléfono.'
          : 'Con este PIN entra en los aparatos del local.'}
      </p>
      <div className={s.pinGrande} role="img" aria-label={`PIN ${[...pin].join(' ')}`}>
        {[...pin].map((d, i) => <span key={i}>{d}</span>)}
      </div>
      <p className={s.unaVez}>Mándaselo ahora: no se vuelve a mostrar. Si lo pierde, le creas otro.</p>
      <Button
        size="action" className="w-full"
        render={<a href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`} target="_blank" rel="noopener noreferrer" />}
      >
        <Icon name="whatsapp" size={18} /> Enviar por WhatsApp
      </Button>
      <div className={s.listoFila}>
        <Button type="button" variant="secondary" size="touch" onClick={copiar}>
          {copiado === 'si' ? 'Copiado' : 'Copiar mensaje'}
        </Button>
        <Button type="button" variant="secondary" size="touch" onClick={onListo}>Listo</Button>
      </div>
      <p className={s.error} role="status" style={{ margin: 0 }}>
        {copiado === 'no' ? 'No se pudo copiar. Mándalo por WhatsApp o dile el PIN.' : ''}
      </p>
    </div>
  );
}
