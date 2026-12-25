import type { Metadata } from 'next';
import { Antojo } from '@/components/antojo/antojo';
import { Cabecera } from '@/components/propuesta/cabecera';
import { SiteFooter, contactHref } from '@/components/site-chrome';
import { CUANTOS_CARTELES } from '@/lib/formatos-atrae';
import { imagenesWeb } from '@/lib/og-web';
import { DEMO_SLUG, marketingUrl, subdomainUrl } from '@/lib/tenant';
import '@/components/propuesta/propuesta.css';
import '@/components/propuesta/paginas.css';

/* Carteles gratis para cualquiera que venda comida, sin cuenta: el
   gancho de la web (plan 2026-12-23, etapa 1). Cada cartel que sale de aquí
   dice dónde se hizo. La pantalla y sus reglas, en components/antojo. */

const TITULO = 'Carteles gratis para vender tu platillo — Leogin';
const DESCRIPCION =
  `Sube la foto de tu platillo, escribe el precio y descarga ${CUANTOS_CARTELES} carteles para WhatsApp, Instagram y Facebook, en imagen o en video. Gratis y sin cuenta.`;
const tarjeta = imagenesWeb('antojo', `Leogin: tu platillo, en ${CUANTOS_CARTELES} carteles gratis`);

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  alternates: { canonical: marketingUrl('/antojo') },
  openGraph: { title: TITULO, description: DESCRIPCION, url: marketingUrl('/antojo'), siteName: 'Leogin', locale: 'es_GT', type: 'website', images: tarjeta.og },
  twitter: { ...tarjeta.twitter, title: TITULO, description: DESCRIPCION },
};

export default function AntojoPage() {
  return (
    <div className="pr">
      <Cabecera demoUrl={subdomainUrl(DEMO_SLUG)} contacto={contactHref('Hola, hice un cartel en Leogin y quiero saber más')} rutaActual="antojo" />
      <main id="contenido" tabIndex={-1}>
        <Antojo sitio={marketingUrl('/antojo').replace(/^https?:\/\//, '')} />
      </main>
      <SiteFooter />
    </div>
  );
}
