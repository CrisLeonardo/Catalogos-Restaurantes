'use client';

/* Leogin Control en este aparato: agregarla a la pantalla de inicio y, ya con
   ella, cerrar el control en el dominio público. */

import { useEffect, useState } from 'react';
import { soloDesdeControl } from '@/lib/actions/control-seguridad';
import { useAccion } from './formulario';
import Pregunta from './pregunta';
import s from './control.module.css';

type Ofrecimiento = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };
type Como = 'mirando' | 'puesta' | 'boton' | 'iphone' | 'menu';

const TEXTO: Record<Como, string> = {
  mirando: 'Mirando este aparato…',
  puesta: 'Ya la tienes aquí, con su propio ícono.',
  boton: 'Ábrela con un toque, aparte de Leogin.',
  iphone: 'En Safari toca Compartir y luego «Agregar a inicio».',
  menu: 'Abre el menú del navegador y agrégala a este aparato.',
};

export function EstaApp() {
  const [como, setComo] = useState<Como>('mirando');
  const [ofrece, setOfrece] = useState<Ofrecimiento | null>(null);

  useEffect(() => {
    const puesta = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
    const inicial = setTimeout(() => setComo((c) => (c !== 'mirando' ? c : puesta ? 'puesta' : /iPhone|iPad/.test(navigator.userAgent) ? 'iphone' : 'menu')), 0);
    const alOfrecer = (e: Event) => { e.preventDefault(); setOfrece(e as Ofrecimiento); setComo('boton'); };
    const alPoner = () => { setOfrece(null); setComo('puesta'); };
    window.addEventListener('beforeinstallprompt', alOfrecer);
    window.addEventListener('appinstalled', alPoner);
    // Chrome solo ofrece el botón si la dirección ya tiene su trabajador.
    void navigator.serviceWorker?.register('/sw.js').catch(() => {});
    return () => { clearTimeout(inicial); window.removeEventListener('beforeinstallprompt', alOfrecer); window.removeEventListener('appinstalled', alPoner); };
  }, []);

  async function poner() {
    if (!ofrece) return;
    await ofrece.prompt();
    if ((await ofrece.userChoice).outcome === 'accepted') setComo('puesta');
    setOfrece(null);
  }

  return (
    <div className={s.lin}>
      <div><b>Leogin Control</b><small>{TEXTO[como]}</small></div>
      {ofrece && <button type="button" className={`${s.boton} ${s.principal}`} onClick={() => void poner()}>Agregar a inicio</button>}
    </div>
  );
}

/** Solo se dibuja dentro de Leogin Control. */
export function PuertaPublica({ cerrada, publico }: { cerrada: boolean; publico: string }) {
  const [pregunta, setPregunta] = useState(false);
  const { correr, pendiente, error } = useAccion();
  const cambiar = (solo: boolean) => correr(() => soloDesdeControl(solo), { delicada: true });
  return (
    <div className={s.lin}>
      <div>
        <b>{cerrada ? 'Solo se entra por Leogin Control' : `También se entra por ${publico}`}</b>
        <small>{cerrada ? `En ${publico} tu cuenta ya no abre nada.` : 'Cierra esa puerta cuando ya uses Leogin Control en tu teléfono y tu computadora.'}</small>
      </div>
      <button type="button" className={s.boton} disabled={pendiente} onClick={() => (cerrada ? cambiar(false) : setPregunta(true))}>
        {pendiente ? 'Guardando…' : cerrada ? 'Volver a abrirla' : 'Cerrar esa puerta'}
      </button>
      {error && <p className={`${s.error} ${s.entero}`} role="alert">{error}</p>}
      {pregunta && (
        <Pregunta
          titulo="¿Entrar solo por Leogin Control?" alCerrar={() => setPregunta(false)}
          texto={`Tu cuenta deja de abrir en ${publico} y se cierran tus otras sesiones. La de este aparato sigue.`}
          si={<button type="button" className={`${s.boton} ${s.principal}`} onClick={() => { setPregunta(false); cambiar(true); }}>Cerrar esa puerta</button>}
        />
      )}
    </div>
  );
}
