'use client';

/* El marco del control: barra lateral en PC, solo íconos en tableta y una
   cápsula abajo en el teléfono. Es UNA navegación; lo que cambia es el CSS
   (components/super/control/control.module.css). */

import { Suspense, use, useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Icon } from '@/components/icons';
import { LeoginMark, LeoginNombre } from '@/components/leogin-logo';
import { ConIdentidad } from '@/components/super/identidad';
import { ToastProvider, Toaster } from '@/components/ui/toast';
import { COOKIE_BARRA, guardarPreferencia } from '@/lib/preferencias-aparato';
import { ABRIR_BUSCADOR } from './control/boton-buscar';
import Buscador from './control/buscador';
import MandosDeCuenta from './control/cuenta';
import s from './control/control.module.css';

const NAV: { href: string; nombre: string; icono: string; tambien?: string[] }[] = [
  { href: '/super', nombre: 'Hoy', icono: 'inbox' },
  { href: '/super/ventas', nombre: 'Ventas', icono: 'trend' },
  { href: '/super/restaurantes', nombre: 'Clientes', icono: 'store', tambien: ['/super/cuentas', '/super/grupos'] },
  { href: '/super/cobros', nombre: 'Cobros', icono: 'wallet' },
  { href: '/super/ajustes', nombre: 'Ajustes', icono: 'settings' },
];

const dentro = (ruta: string, href: string) => ruta === href || ruta.startsWith(`${href}/`);

function Cuantos({ pendientes }: { pendientes: Promise<number> }) {
  const n = use(pendientes);
  if (!n) return null;
  return <span className={s.cuantos} aria-label={n === 1 ? '1 pendiente' : `${n} pendientes`}>{n}</span>;
}

export default function SuperShell({ children, plegada: alEntrar, pendientes }: {
  children: React.ReactNode;
  plegada: boolean;
  /** Se pinta cuando llega: el marco no espera a la cola. */
  pendientes: Promise<number>;
}) {
  const ruta = usePathname();
  const [plegada, setPlegada] = useState(alEntrar);
  const [buscando, setBuscando] = useState(false);

  useEffect(() => {
    function tecla(e: KeyboardEvent) {
      if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'k') { e.preventDefault(); setBuscando(true); }
      if (k === 'b') { e.preventDefault(); setPlegada((p) => !p); }
    }
    const abrir = () => setBuscando(true);
    window.addEventListener('keydown', tecla);
    window.addEventListener(ABRIR_BUSCADOR, abrir);
    return () => { window.removeEventListener('keydown', tecla); window.removeEventListener(ABRIR_BUSCADOR, abrir); };
  }, []);
  useEffect(() => { guardarPreferencia(COOKIE_BARRA, plegada ? '1' : '0'); }, [plegada]);

  return (
    <ToastProvider>
      <ConIdentidad>
        <div className={`${s.app} super-shell`} data-plegada={plegada ? '1' : undefined}>
          <aside className={s.lat}>
            <Link href="/super" className={s.casa}>
              <span><LeoginMark size={24} /></span>
              <span><LeoginNombre letra={18} /><small>Control</small></span>
            </Link>
            <button type="button" className={s.pleg} aria-expanded={!plegada} aria-label={plegada ? 'Abrir la barra' : 'Plegar la barra'} title={`${plegada ? 'Abrir' : 'Plegar'} la barra (Ctrl B)`} onClick={() => setPlegada((p) => !p)}>
              <Icon name="plegar" size={18} strokeWidth={1.5} />
            </button>
            <button type="button" className={s.buscador} title={plegada ? 'Buscar (Ctrl K)' : undefined} onClick={() => setBuscando(true)}>
              <Icon name="search" size={18} strokeWidth={1.5} /><span>Buscar</span><kbd>Ctrl K</kbd>
            </button>
            <nav className={s.nav} aria-label="Navegación de superadmin">
              {NAV.map((n) => {
                const aqui = n.href === '/super' ? ruta === '/super' : [n.href, ...(n.tambien ?? [])].some((h) => dentro(ruta, h));
                return (
                  <Link key={n.href} href={n.href} className={s.ir} aria-current={aqui ? 'page' : undefined} title={plegada ? n.nombre : undefined}>
                    <Icon name={n.icono} size={20} strokeWidth={1.5} />
                    <span>{n.nombre}</span>
                    {n.href === '/super' && <Suspense fallback={null}><Cuantos pendientes={pendientes} /></Suspense>}
                  </Link>
                );
              })}
            </nav>
            <div className={s.yo}>
              <div><b>Tu cuenta</b><small>Control total</small></div>
              <MandosDeCuenta />
            </div>
          </aside>
          <main className={s.cuerpo}>{children}</main>
          {buscando && <Buscador alCerrar={() => setBuscando(false)} />}
        </div>
      </ConIdentidad>
      <Toaster />
    </ToastProvider>
  );
}
