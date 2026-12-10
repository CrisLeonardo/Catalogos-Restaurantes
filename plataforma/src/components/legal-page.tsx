import { SiteFooter, contactHref } from '@/components/site-chrome';
import { Cabecera } from '@/components/propuesta/cabecera';
import { Motor } from '@/components/propuesta/motor';
import { subdomainUrl, DEMO_SLUG } from '@/lib/tenant';
import '@/components/propuesta/propuesta.css';
import '@/components/propuesta/paginas.css';

/* ============================================================
   Chrome compartido para páginas legales (términos, privacidad).
   Unificado en la estética «La comanda viva» (.pr): misma cabecera,
   mismo papel y hoja editorial limpia para leer sin cansancio.
   ============================================================ */

export function LegalShell({
  title,
  updated,
  intro,
  children,
}: {
  title: string;
  updated: string;
  intro?: string;
  children: React.ReactNode;
}) {
  const demoUrl = subdomainUrl(DEMO_SLUG);
  const contacto = contactHref('Hola, tengo una consulta legal sobre Leogin');

  return (
    <div className="pr">
      <Motor />
      <div className="pr-avance" aria-hidden />
      <Cabecera demoUrl={demoUrl} contacto={contacto} enPortada={false} actual="legal" />

      <main id="contenido" tabIndex={-1} className="lg-wrap">
        <div className="pr-in">
          <article className="lg-hoja">
            <header className="lg-cab">
              <p className="pr-etiqueta" style={{ marginBottom: 14 }}>
                Legal · Leogin
              </p>
              <h1 className="pr-h1">{title}</h1>
              <p className="lg-meta">Última actualización: {updated}</p>
              {intro && <p className="lg-intro">{intro}</p>}
            </header>
            <div>{children}</div>
          </article>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}

export function LegalSection({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="lg-sec">
      <h2>
        <span className="lg-sec-n">{String(n).padStart(2, '0')}</span>
        <span>{title}</span>
      </h2>
      <div className="lg-sec-cuerpo">{children}</div>
    </section>
  );
}

export function LegalP({ children }: { children: React.ReactNode }) {
  return <p className="lg-p">{children}</p>;
}

export function LegalList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="lg-lista">
      {items.map((it, i) => (
        <li key={i}>
          <span className="lg-lista-dot" aria-hidden />
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}
