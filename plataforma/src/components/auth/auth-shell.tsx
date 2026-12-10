import type { ReactNode } from 'react';
import Link from 'next/link';
import LeoginLogo, { LeoginMark, LeoginNombre } from '@/components/leogin-logo';
import { Icon } from '@/components/icons';
import s from './auth.module.css';

export interface AuthHighlight {
  icon: string;
  text: string;
}

interface AuthShellProps {
  /** Etiqueta pequeña del panel editorial (solo PC). */
  eyebrow: string;
  /** Titular del panel editorial (solo PC). */
  headline: string;
  /** Bajada corta del panel editorial (solo PC). */
  description: string;
  /** Puntos breves con ícono (solo PC). */
  highlights: AuthHighlight[];
  /** Nota sólida al pie del panel editorial (solo PC). */
  footnote?: ReactNode;
  /** Enlace de cambio rápido entre Iniciar sesión y Crear cuenta. */
  switchPrompt: string;
  switchLabel: string;
  switchHref: string;
  children: ReactNode;
}

/**
 * Contenedor compartido de `/login` (dominio raíz) y `/registro`.
 * En PC muestra el panel editorial oscuro de Leogin a la izquierda y el
 * formulario sólido a la derecha. En teléfono deja solo una cabecera compacta
 * de 56 px para que el primer campo empiece en el primer tercio de la pantalla.
 */
export function AuthShell({
  eyebrow,
  headline,
  description,
  highlights,
  footnote,
  switchPrompt,
  switchLabel,
  switchHref,
  children,
}: AuthShellProps) {
  return (
    <div className={s.shell}>
      <header className={s.movilCab}>
        <Link href="/" aria-label="Leogin — inicio" className={s.movilLogo}>
          <LeoginLogo size={25} />
        </Link>
        <Link href={switchHref} className={s.movilCambio}>
          {switchLabel}
        </Link>
      </header>

      <div className={s.grid}>
        <aside className={s.aside} aria-label="Acerca de Leogin">
          <div className={s.asideCab}>
            <Link href="/" aria-label="Leogin — inicio" className={s.asideLogo}>
              <LeoginMark size={30} />
              <LeoginNombre letra={22} />
            </Link>
            <Link href="/" className={s.volver}>
              <Icon name="chevronLeft" size={15} />
              Inicio
            </Link>
          </div>

          <div className={s.asideCuerpo}>
            <p className={s.asideEtiqueta}>{eyebrow}</p>
            <h2 className={s.asideTitulo}>{headline}</h2>
            <p className={s.asideTexto}>{description}</p>

            <ul className={s.asideLista}>
              {highlights.map((item) => (
                <li key={item.text}>
                  <span className={s.asideIcono} aria-hidden>
                    <Icon name={item.icon} size={16} />
                  </span>
                  <span>{item.text}</span>
                </li>
              ))}
            </ul>

            {footnote && <div className={s.asideNota}>{footnote}</div>}
          </div>

          <div className={s.asidePie}>
            <span>Hecho en Guatemala</span>
            <span>Sin instalar nada</span>
          </div>
        </aside>

        <main id="contenido" tabIndex={-1} className={s.main}>
          <div className={s.pcBarra}>
            <span>{switchPrompt}</span>
            <Link href={switchHref}>{switchLabel}</Link>
          </div>

          <div className={`anim-fade-up ${s.centro}`}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
