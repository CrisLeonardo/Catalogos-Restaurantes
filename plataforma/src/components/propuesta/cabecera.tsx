'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import LeoginLogo from '@/components/leogin-logo';
import { conEvento, EVENTOS } from '@/lib/analytics';
import { PLAN_EN_LINEA_HABILITADO } from '@/lib/plans';

/* Cabecera unificada de la web pública («La comanda viva»): transparente
   sobre el titular y, al bajar, papel sólido con un filo (sin vidrio ni
   desenfoque). Se comparte en portada (`/`), `/planes`, `/vende-en-linea`,
   `/descargas` y páginas legales: fuera de la portada, las anclas resuelven
   a `/#...` y la ruta activa lleva `aria-current="page"`. */

export type RutaPublica = 'portada' | 'planes' | 'en-linea' | 'escritorio' | 'legal';

type EnlaceNav = {
  href: string;
  texto: string;
  ruta?: Exclude<RutaPublica, 'portada' | 'legal'>;
  esAncla?: boolean;
};

const ENLACES: EnlaceNav[] = [
  { href: '#video', texto: 'Video', esAncla: true },
  { href: '#que-es', texto: 'Cómo funciona', esAncla: true },
  ...(PLAN_EN_LINEA_HABILITADO ? [{ href: '/vende-en-linea', texto: 'Vende en línea', ruta: 'en-linea' as const }] : []),
  { href: '/planes', texto: 'Planes', ruta: 'planes' },
  { href: '/descargas', texto: 'Escritorio', ruta: 'escritorio' },
  { href: '#preguntas', texto: 'Preguntas', esAncla: true },
];

export function Cabecera({
  demoUrl,
  contacto,
  enPortada = true,
  actual,
}: {
  demoUrl: string;
  contacto: string;
  enPortada?: boolean;
  actual?: RutaPublica;
}) {
  const [abajo, setAbajo] = useState(false);
  const [abierto, setAbierto] = useState(false);

  const destino = (e: EnlaceNav) => (e.esAncla && !enPortada ? `/${e.href}` : e.href);

  useEffect(() => {
    const f = () => setAbajo(window.scrollY > 12);
    f();
    window.addEventListener('scroll', f, { passive: true });
    return () => window.removeEventListener('scroll', f);
  }, []);

  useEffect(() => {
    document.documentElement.style.overflow = abierto ? 'hidden' : '';
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false);
    window.addEventListener('keydown', esc);
    return () => {
      document.documentElement.style.overflow = '';
      window.removeEventListener('keydown', esc);
    };
  }, [abierto]);

  return (
    <>
      <a href="#contenido" className="pr-saltar">Saltar al contenido</a>
      <header className="pr-cab" data-abajo={abajo || abierto ? '' : undefined}>
        <div className="pr-cab-in">
          <Link
            href="/"
            aria-label="Leogin, inicio"
            aria-current={actual === 'portada' ? 'page' : undefined}
            className="pr-cab-logo"
            onClick={() => setAbierto(false)}
          >
            <LeoginLogo size={26} />
          </Link>

          <nav aria-label="Navegación principal" className="pr-cab-nav">
            {ENLACES.map((e) => {
              const esActual = e.ruta && e.ruta === actual;
              const href = destino(e);
              return e.esAncla && enPortada ? (
                <a key={e.href} href={href} className="pr-enlace">{e.texto}</a>
              ) : (
                <Link
                  key={e.href}
                  href={href}
                  className="pr-enlace"
                  aria-current={esActual ? 'page' : undefined}
                >
                  {e.texto}
                </Link>
              );
            })}
          </nav>

          <div className="pr-cab-acc">
            <Link href="/login" className="pr-enlace pr-cab-acceder">Acceder</Link>
            <Link href="/registro" {...conEvento('pr-btn pr-btn-sm pr-btn-coral', EVENTOS.clicCrear, 'cabecera')}>
              <span className="pr-t-largo">Crear mi restaurante</span>
              <span className="pr-t-corto">Crear cuenta</span>
            </Link>
            <button
              type="button"
              className="pr-menu-btn"
              aria-expanded={abierto}
              aria-controls="pr-hoja"
              aria-label={abierto ? 'Cerrar menú' : 'Abrir menú'}
              onClick={() => setAbierto((a) => !a)}
            >
              <span aria-hidden /><span aria-hidden />
            </button>
          </div>
        </div>
      </header>

      <div id="pr-hoja" className="pr-hoja" data-abierto={abierto ? '' : undefined} aria-hidden={!abierto} inert={!abierto}>
        <nav aria-label="Menú">
          {ENLACES.map((e, i) => {
            const esActual = e.ruta && e.ruta === actual;
            const href = destino(e);
            return e.esAncla && enPortada ? (
              <a key={e.href} href={href} onClick={() => setAbierto(false)} style={{ '--i': i } as React.CSSProperties}>
                {e.texto}
              </a>
            ) : (
              <Link
                key={e.href}
                href={href}
                aria-current={esActual ? 'page' : undefined}
                onClick={() => setAbierto(false)}
                style={{ '--i': i } as React.CSSProperties}
              >
                {e.texto}
              </Link>
            );
          })}
          <a href={demoUrl} style={{ '--i': ENLACES.length } as React.CSSProperties}>Probar la demo</a>
          <Link href="/login" onClick={() => setAbierto(false)} style={{ '--i': ENLACES.length + 1 } as React.CSSProperties}>Acceder</Link>
        </nav>
        <a href={contacto} target="_blank" rel="noopener noreferrer" className="pr-btn pr-btn-linea">Hablar por WhatsApp</a>
      </div>
    </>
  );
}
