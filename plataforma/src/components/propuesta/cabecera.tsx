'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import LeoginLogo from '@/components/leogin-logo';
import { conEvento, EVENTOS } from '@/lib/analytics';

/* Cabecera de la propuesta: transparente sobre el titular y, al bajar, papel
   sólido con un filo (sin vidrio ni desenfoque). En el teléfono el menú es una
   hoja a pantalla completa. */

const ENLACES: { href: string; texto: string; esRuta?: boolean }[] = [
  { href: '#que-es', texto: 'Cómo funciona' },
  { href: '#fidelidad', texto: 'Fidelidad' },
  { href: '#incluye', texto: 'Qué incluye' },
  { href: '/planes', texto: 'Planes', esRuta: true },
  { href: '/descargas', texto: 'Escritorio', esRuta: true },
];

export function Cabecera({
  demoUrl,
  contacto,
  rutaActual = 'inicio',
}: {
  demoUrl: string;
  contacto: string;
  rutaActual?: 'inicio' | 'planes' | 'descargas' | 'en-linea' | 'legal' | 'antojo';
}) {
  const [abajo, setAbajo] = useState(false);
  const [abierto, setAbierto] = useState(false);
  const hrefAncla = (ancla: string) => (rutaActual === 'inicio' ? ancla : `/${ancla}`);
  const esActual = (href: string) =>
    (rutaActual === 'planes' && href === '/planes') ||
    (rutaActual === 'descargas' && href === '/descargas');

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
          <Link href="/" aria-label="Leogin, inicio" className="pr-cab-logo" onClick={() => setAbierto(false)}>
            <LeoginLogo size={26} />
          </Link>

          <nav aria-label="Navegación principal" className="pr-cab-nav">
            {ENLACES.map((e) => (
              e.esRuta
                ? (
                  <Link
                    key={e.href}
                    href={e.href}
                    className="pr-enlace"
                    aria-current={esActual(e.href) ? 'page' : undefined}
                  >
                    {e.texto}
                  </Link>
                )
                : <a key={e.href} href={hrefAncla(e.href)} className="pr-enlace">{e.texto}</a>
            ))}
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
          {ENLACES.map((e, i) => (
            e.esRuta ? (
              <Link
                key={e.href}
                href={e.href}
                onClick={() => setAbierto(false)}
                aria-current={esActual(e.href) ? 'page' : undefined}
                style={{ '--i': i } as React.CSSProperties}
              >
                {e.texto}
              </Link>
            ) : (
              <a key={e.href} href={hrefAncla(e.href)} onClick={() => setAbierto(false)} style={{ '--i': i } as React.CSSProperties}>
                {e.texto}
              </a>
            )
          ))}
          <a href={hrefAncla('#preguntas')} onClick={() => setAbierto(false)} style={{ '--i': ENLACES.length } as React.CSSProperties}>Preguntas</a>
          <a href={demoUrl} style={{ '--i': ENLACES.length + 1 } as React.CSSProperties}>Probar la demo</a>
          <Link href="/login" onClick={() => setAbierto(false)} style={{ '--i': ENLACES.length + 2 } as React.CSSProperties}>Acceder</Link>
        </nav>
        <a href={contacto} target="_blank" rel="noopener noreferrer" className="pr-btn pr-btn-linea">Hablar por WhatsApp</a>
      </div>
    </>
  );
}
