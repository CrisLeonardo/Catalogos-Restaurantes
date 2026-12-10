import Link from 'next/link';
import { Icon } from '@/components/icons';
import { conEvento, EVENTOS } from '@/lib/analytics';
import LeoginLogo from '@/components/leogin-logo';
import { SiteMenu, LeoginInstallBanner } from '@/components/islas-de-la-raiz';
import { subdomainUrl, DEMO_SLUG } from '@/lib/tenant';
import { PLAN_EN_LINEA_HABILITADO } from '@/lib/plans';
import { CONTACT_ICON, CONTACT_VIA, contactoHref as contactHref } from '@/lib/contacto';

/**
 * Cabecera y pie del SITIO PÚBLICO de Leogin (distleogin.com).
 *
 * Antes cada página de plataforma se dibujaba su propia cabecera: la landing
 * tenía cinco enlaces + "Acceder" + CTA, /planes solo el logo y un botón,
 * /descargas otra variante, y los legales ninguna. Navegar entre ellas se
 * sentía como saltar entre tres sitios distintos. Aquí vive una sola.
 *
 * Server component a propósito: no hay estado, así que el sitio comercial no
 * paga JavaScript de cliente por su propio chrome.
 */

/* El contacto vive en lib/contacto.ts (auditoría 28-nov, P0-06). */
export { CONTACT_ICON, CONTACT_VIA, contactHref };

/**
 * `home` decide si los enlaces de sección apuntan a anclas de esta misma
 * página (landing) o de vuelta a "/". Sin esto, "Funciones" en /planes
 * hacía scroll a ninguna parte.
 */
export function SiteHeader({ home = false }: { home?: boolean }) {
  const anchor = (id: string) => (home ? `#${id}` : `/#${id}`);
  const demoUrl = subdomainUrl(DEMO_SLUG);

  return (
    <>
    {/* Con teclado, lo primero es saltarse la cabecera: cada página del
        sitio repite siete enlaces antes de su contenido (WEB-UX-09). Solo
        se ve al enfocarlo; el destino es el <main id="contenido"> de cada
        página. */}
    <a href="#contenido" className="lp-saltar">Saltar al contenido</a>
    <header className="lp-header">
      <div className="lp-header-inner">
        <Link href="/" aria-label="Leogin — inicio" style={{ flex: '0 0 auto', textDecoration: 'none' }}>
          <LeoginLogo size={27} />
        </Link>
        <nav aria-label="Navegación principal" className="lp-nav">
          <a href={anchor('que-es')} className="lp-navlink">Cómo funciona</a>
          <a href={anchor('casos')} className="lp-navlink">Tu caso</a>
          {PLAN_EN_LINEA_HABILITADO && <Link href="/vende-en-linea" className="lp-navlink">Vende en línea</Link>}
          <Link href="/planes" className="lp-navlink">Planes</Link>
          <a href={demoUrl} className="lp-navlink">Probar la demo</a>
          <Link href="/descargas" className="lp-navlink lp-navlink-extra">Escritorio</Link>
          <Link href="/login" className="lp-btn lp-btn-sm lp-btn-soft lp-nav-secondary" style={{ marginLeft: 8 }}>
            Acceder
          </Link>
          <Link href="/registro" {...conEvento('lp-btn lp-btn-sm lp-btn-primary', EVENTOS.clicCrear, 'cabecera')} style={{ marginLeft: 6 }}>
            <span className="lp-cta-full">Crear mi restaurante</span>
            <span className="lp-cta-short">Crear cuenta</span>
          </Link>
          <a href={contactHref()} target="_blank" rel="noopener noreferrer"
            className="lp-btn lp-btn-sm lp-btn-soft lp-wa" aria-label="Escríbenos por WhatsApp"
            style={{ marginLeft: 6 }}>
            <Icon name="whatsapp" size={16} />
          </a>
          {/* En el teléfono los cinco enlaces de arriba se ocultan; aquí es a
              donde se van (antes no iban a ningún sitio). */}
          <SiteMenu home={home} demoUrl={demoUrl} contacto={contactHref('Hola, quiero saber más de Leogin para mi restaurante')} />
        </nav>
      </div>
    </header>
    </>
  );
}

export function SiteFooter({ home = false }: { home?: boolean }) {
  const demoUrl = subdomainUrl(DEMO_SLUG);
  const anchor = (id: string) => (home ? `#${id}` : `/#${id}`);

  return (
    <footer className="pr-footer">
      {/* Quien todavía no es cliente: instalar AQUÍ es correcto, no hay
          panel propio al que mandarlo. Ver leogin-install-banner.tsx. */}
      <LeoginInstallBanner />
      <div className="pr-footer-in">
        <div className="pr-footer-grid">
          <div className="pr-footer-marca">
            <Link href="/" aria-label="Leogin, inicio" className="pr-footer-logo">
              <LeoginLogo size={25} />
            </Link>
            <p className="pr-footer-desc">
              El sistema para restaurantes hecho en Guatemala: carta con QR, pedidos, cocina, caja y app de escritorio en un solo lugar.
            </p>
            <a
              href={contactHref()}
              target="_blank"
              rel="noopener noreferrer"
              className="pr-footer-cta"
            >
              <Icon name={CONTACT_ICON} size={16} /> Hablar con nosotros
            </a>
          </div>

          <FooterCol title="Producto">
            <a href={anchor('que-es')} className="pr-footer-link">Cómo funciona</a>
            <a href={anchor('casos')} className="pr-footer-link">Elige tu caso</a>
            {PLAN_EN_LINEA_HABILITADO && <Link href="/vende-en-linea" className="pr-footer-link">Vende en línea</Link>}
            <Link href="/planes" className="pr-footer-link">Planes y precios</Link>
            <Link href="/descargas" className="pr-footer-link">Leogin Escritorio</Link>
            <a href={demoUrl} className="pr-footer-link">Demo en vivo</a>
          </FooterCol>

          <FooterCol title="Tu cuenta">
            <Link href="/registro" className="pr-footer-link">Crear restaurante</Link>
            <Link href="/login" className="pr-footer-link">Acceder al panel</Link>
            <Link href="/mi-cuenta" className="pr-footer-link">Mi cuenta</Link>
          </FooterCol>

          <FooterCol title="Legal">
            <Link href="/terminos" className="pr-footer-link">Términos</Link>
            <Link href="/privacidad" className="pr-footer-link">Privacidad</Link>
            {/* El mismo canal que los botones: WhatsApp si está configurado (auditoría 26-nov). */}
            <a href={contactHref('Hola, quiero saber más de Leogin para mi restaurante')} className="pr-footer-link">Contacto {CONTACT_VIA}</a>
          </FooterCol>
        </div>

        <div className="pr-footer-base">
          <span>
            © {new Date().getFullYear()} Leogin · Todos los derechos reservados
          </span>
          {/* Bandera dibujada y no el emoji 🇬🇹: Windows no pinta banderas
              emoji y se leía «GT Hecho en Guatemala» (WEB-05). */}
          <span className="pr-footer-gt">
            <svg width="18" height="12" viewBox="0 0 18 12" aria-hidden style={{ borderRadius: 2, boxShadow: '0 0 0 1px rgba(0,0,0,0.12)' }}>
              <rect width="6" height="12" fill="#4997D0" />
              <rect x="6" width="6" height="12" fill="#ffffff" />
              <rect x="12" width="6" height="12" fill="#4997D0" />
            </svg>
            Hecho en Guatemala
          </span>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="pr-footer-col">
      <div className="pr-footer-kicker">{title}</div>
      <nav aria-label={title}>{children}</nav>
    </div>
  );
}

/** Encabezado de sección reutilizable (kicker + título + entradilla). */
export function SectionHead({
  eyebrow, title, lead, center = false,
}: {
  eyebrow: string; title: string; lead?: string; center?: boolean;
}) {
  return (
    <div style={center ? { textAlign: 'center', maxWidth: 620, margin: '0 auto' } : undefined}>
      {/* Entra al deslizar: primero el título, después el texto (ver
          «Entradas al deslizar» en globals.css). */}
      <div className="lp-eyebrow" data-fx="">{eyebrow}</div>
      <h2 className="lp-h2" data-fx="" style={{ marginTop: 14, '--fx-i': 1 } as React.CSSProperties}>{title}</h2>
      {lead && (
        <p className="lp-lead" data-fx="" style={{ marginTop: 14, fontSize: 16, '--fx-i': 2, ...(center ? {} : { maxWidth: 620 }) } as React.CSSProperties}>
          {lead}
        </p>
      )}
    </div>
  );
}
