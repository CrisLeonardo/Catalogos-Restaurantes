import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { permanentRedirect } from 'next/navigation';
import { imagenesWeb } from '@/lib/og-web';
import { Icon } from '@/components/icons';
import { Leo } from '@/components/leo';
import { LandingIntro } from '@/components/landing-intro';
import { CtaEnLinea } from '@/components/en-linea/cta-en-linea';
import { SiteFooter, contactHref, CONTACT_ICON, CONTACT_VIA } from '@/components/site-chrome';
import { getEffectivePlanPricing } from '@/lib/db/billing';
import { PLAN_EN_LINEA_HABILITADO, planPriceLabel, PLANS, reglaDelTopeEnLinea } from '@/lib/plans';
import { subdomainUrl, rootDomainForUrls, marketingUrl, DEMO_SLUG } from '@/lib/tenant';
import { Cabecera } from '@/components/propuesta/cabecera';
import { Motor } from '@/components/propuesta/motor';
import { ChatAPedidoInteractivo } from '@/components/propuesta/chat-a-pedido';
import '@/components/propuesta/propuesta.css';
import '@/components/propuesta/paginas.css';

const TOPE = PLANS.EN_LINEA.monthlyOrderCap ?? 300;
const K = (i: number) => ({ '--k': i }) as CSSProperties;

const TITULO = 'Leogin para vender en línea — tu menú en un link, tus pedidos en orden';
const DESCRIPCION =
  'Para quien vende comida por WhatsApp, Instagram o Facebook: tu menú en un link, pedidos completos con dirección y forma de pago, avisos al instante y cuánto vendiste. Sin comisión.';

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  robots: PLAN_EN_LINEA_HABILITADO ? { index: true, follow: true } : { index: false, follow: false },
  alternates: { canonical: marketingUrl('/vende-en-linea') },
  openGraph: {
    title: TITULO,
    description: DESCRIPCION,
    url: marketingUrl('/vende-en-linea'),
    siteName: 'Leogin',
    locale: 'es_GT',
    type: 'website',
    images: imagenesWeb('vende-en-linea', 'Leogin: tu menú en un link, tus pedidos en orden').og,
  },
  twitter: {
    ...imagenesWeb('vende-en-linea', 'Leogin: tu menú en un link, tus pedidos en orden').twitter,
    title: TITULO,
    description: DESCRIPCION,
  },
};

export const revalidate = 600;

const DOLORES = [
  {
    chat: '«¿Precio?»',
    titulo: 'Contestas lo mismo todo el día',
    texto: 'El precio, el menú, si hay envío a su zona. Mientras le respondes a uno, otro se cansa de esperar y le compra a alguien más.',
  },
  {
    chat: '«¿Ya viene mi pedido?»',
    titulo: 'Un pedido se pierde entre mil mensajes',
    texto: 'La dirección quedó tres pantallas arriba y el «sin cebolla» en un audio. Basta uno mal para perder a ese cliente.',
  },
  {
    chat: '«¿Cuánto vendí esta semana?»',
    titulo: 'Al final no sabes cuánto vendiste',
    texto: 'Sumas notas, capturas y lo que te acuerdas. Nunca cuadra, y no sabes qué se vende más ni qué día te conviene abrir.',
  },
];

const PASOS = [
  {
    n: '1',
    titulo: 'Pones tu link en tu bio',
    texto: 'Tu menú vive en tunegocio.distleogin.com: en Instagram, Facebook, TikTok y tu estado de WhatsApp. Con fotos, precios y tu marca.',
  },
  {
    n: '2',
    titulo: 'Tus clientes piden solos',
    texto: 'Eligen, marcan su casa en el mapa y dicen cómo te pagan: efectivo al recibir o tarjeta con tu POS. El dinero te llega a ti, no pasa por Leogin.',
  },
  {
    n: '3',
    titulo: 'Te suena y despachas',
    texto: 'Llega completo a tu celular. Lo aceptas, lo marcas listo y tu cliente ve el avance sin escribirte «¿ya viene?».',
  },
];

const SI = [
  { icon: 'grid', t: 'Tu menú en un link', d: 'Fotos, precios, variantes y combos. Cambias un precio y se ve al momento.' },
  { icon: 'truck', t: 'Para recoger y a domicilio', d: 'Con mapa, zonas de envío y su tarifa. El cliente no tiene que explicarte cómo llegar.' },
  { icon: 'bellRing', t: 'Te suena cada pedido', d: 'En tu celular y en la computadora. Y si tu cliente quiere, te lo manda por WhatsApp ya escrito.' },
  { icon: 'clock', t: 'Tu horario manda', d: 'Fuera de horario tu menú avisa cuándo vuelves a abrir. Nadie pide a las 3 a. m. si no quieres.' },
  { icon: 'mapPin', t: 'Tu cliente sigue su pedido', d: 'Recibido, preparando, en camino: lo ve solo, en vivo.' },
];

const NO = ['Mesas y meseros', 'Pantalla de cocina', 'Impresoras de comandas', 'Caja por turnos', 'Inventario con recetas'];

function faqs(trialDays: number, enLinea: string, basico: string, estandar: string) {
  return [
    {
      q: '¿Necesito tener un local?',
      a: 'No. Leogin sirve igual si cocinas en tu casa, en una cocina sin mesas o si apenas estás empezando. Activas solo «para recoger» y «a domicilio», y tu panel no te enseña mesas ni meseros.',
    },
    {
      q: '¿Dejo de usar WhatsApp?',
      a: 'No hace falta. Al terminar su pedido tu cliente puede mandártelo por WhatsApp ya escrito, con todo, y tu número sigue en tu menú para cualquier duda. Lo que cambia es que ya no armas cada pedido a mano.',
    },
    {
      q: '¿Mis clientes tienen que descargar algo?',
      a: 'No. Tu menú abre en el navegador del celular, desde el link de tu bio o un QR. Sin apps, sin cuentas y sin contraseñas.',
    },
    {
      q: '¿Cómo me pagan?',
      a: 'El cliente elige al pedir: efectivo al recibir (te dice con cuánto, para que lleves el cambio) o tarjeta si llevas POS. El dinero te lo pagan a ti, como siempre: Leogin no lo toca ni se queda con un porcentaje.',
    },
    {
      q: '¿Y si solo vendo algunos días o por temporadas?',
      a: 'Pones tu horario y fuera de él tu menú avisa cuándo vuelves a abrir. Si un día no vendes, pausas los pedidos con un toque y los reanudas cuando quieras.',
    },
    {
      q: '¿Cuánto cuesta?',
      a: `El plan En línea cuesta ${enLinea}, sin costo de alta${trialDays > 0 ? `, y empiezas con ${trialDays} días gratis, sin tarjeta` : ', sin contrato'}. ${reglaDelTopeEnLinea(estandar)} Estándar suma más personas, reportes y corte de caja. Si por ahora solo quieres tu catálogo en un link, sin pedidos en línea, el Básico es ${basico.toLowerCase()} para siempre.`,
    },
  ];
}

export default async function VendeEnLinea() {
  if (!PLAN_EN_LINEA_HABILITADO) {
    permanentRedirect('/planes');
  }
  const pricing = await getEffectivePlanPricing();
  const demoUrl = subdomainUrl(DEMO_SLUG);
  const enLineaLabel = planPriceLabel(pricing, 'EN_LINEA');
  const basicoLabel = planPriceLabel(pricing, 'BASICO');
  const estandarLabel = planPriceLabel(pricing, 'ESTANDAR');
  const alDia = Math.ceil(pricing.prices.EN_LINEA / 30);
  const preguntas = faqs(pricing.trialDays, enLineaLabel, basicoLabel, estandarLabel);
  const contacto = contactHref('Hola, vendo comida en línea y quiero ver cómo funciona Leogin');

  const root = rootDomainForUrls();
  const base = `${root.includes('localhost') || root.startsWith('127.') ? 'http' : 'https'}://${root}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    url: `${base}/vende-en-linea`,
    mainEntity: preguntas.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };

  return (
    <div className="pr">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Motor />
      <div className="pr-avance" aria-hidden />
      <Cabecera demoUrl={demoUrl} contacto={contacto} rutaActual="en-linea" />

      <main id="contenido" tabIndex={-1}>
        {/* ── 1 · Hero + Escena interactiva Chat → Pedido ──────── */}
        <section className="vl-hero">
          <div className="pr-in">
            <div className="vl-hero-grid">
              <div className="vl-hero-copy">
                <p className="pr-etiqueta">Para quien vende por WhatsApp o Instagram</p>
                <h1 className="pr-h1">
                  <span className="pr-h1-l">
                    <span style={{ '--i': 0 } as CSSProperties}>Tu</span>{' '}
                    <span style={{ '--i': 1 } as CSSProperties}>menú</span>{' '}
                    <span style={{ '--i': 2 } as CSSProperties}>en</span>{' '}
                    <span style={{ '--i': 3 } as CSSProperties}>un</span>{' '}
                    <span style={{ '--i': 4 } as CSSProperties}>link.</span>
                  </span>
                  <span className="pr-h1-l pr-h1-acento">
                    <span style={{ '--i': 5 } as CSSProperties}>Tus</span>{' '}
                    <span style={{ '--i': 6 } as CSSProperties}>pedidos,</span>{' '}
                    <span style={{ '--i': 7 } as CSSProperties}>en</span>{' '}
                    <span style={{ '--i': 8 } as CSSProperties}>orden.</span>
                  </span>
                </h1>
                <p className="pr-lead">
                  Desde tu casa, una cocina sin mesas o recién empezando: tus clientes piden solos y a ti te llega cada
                  pedido completo — qué quiere, a dónde va y cómo paga.
                </p>

                <div className="pr-hero-ctas">
                  <CtaEnLinea className="pr-btn pr-btn-coral pr-btn-lg" lugar="portada">
                    Crear mi menú en línea
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </CtaEnLinea>
                  <a href={demoUrl} className="pr-btn pr-btn-linea pr-btn-lg">
                    Probar la demo
                  </a>
                </div>

                <p className="vl-precio-nota">
                  <strong>{enLineaLabel}</strong>
                  {pricing.trialDays > 0
                    ? ` · ${pricing.trialDays} días gratis · sin tarjeta · `
                    : ' · sin alta · sin contrato · '}
                  sin comisión por pedido · hasta {TOPE} pedidos al mes; si los pasas, nada se corta y decides tú si
                  pasas a Estándar ({estandarLabel}).
                </p>
              </div>

              <ChatAPedidoInteractivo />
            </div>

            <ul className="pr-garantias" style={{ justifyContent: 'center', marginTop: 'clamp(24px, 3vw, 40px)' }}>
              <li>Sin instalar nada</li>
              <li>El dinero te llega directo a ti</li>
              <li>0 % de comisión por pedido</li>
            </ul>
          </div>
        </section>

        {/* ── 2 · ¿Te suena? ───────────────────────────────────── */}
        <section className="pr-sec vl-dolores" aria-labelledby="vl-dolores-titulo">
          <div className="pr-in">
            <p className="pr-etiqueta">¿Te suena?</p>
            <h2 id="vl-dolores-titulo" className="pr-h2" data-pr-titulo>
              <span><i>Vender por chat funciona…</i></span>{' '}
              <span><i>hasta que funciona demasiado.</i></span>
            </h2>
            <p className="pr-lead pr-quees-lead">
              Cuando empiezan a llegar pedidos, el chat deja de alcanzar. Y lo que no se anota a tiempo, se pierde.
            </p>

            <ul className="vl-dolores-grid" data-pr-papeles>
              {DOLORES.map((d, i) => (
                <li key={d.titulo} className="vl-dolor-card" style={K(i)}>
                  <span className="vl-burbuja-tag">{d.chat}</span>
                  <h3>{d.titulo}</h3>
                  <p>{d.texto}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── 3 · Video en banda oscura («Del chat al pedido») ─── */}
        <section className="pr-sec pr-vid" aria-labelledby="vl-video-titulo">
          <div className="pr-vid-plato" aria-hidden />
          <div className="pr-in">
            <div className="vl-vid-grid">
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <p className="pr-etiqueta pr-etiqueta-claro" style={{ marginBottom: 0 }}>
                  Míralo en 30 segundos
                </p>
                <h2 id="vl-video-titulo" className="pr-h2 pr-h2-claro" data-pr-titulo>
                  <span><i>Del chat</i></span>{' '}
                  <span className="pg-acento-claro"><i>al pedido.</i></span>
                </h2>
                <p className="pr-lead pr-lead-claro">
                  De la primera «¿precio?» del día a saber cuánto vendiste el domingo. Dura 30 segundos, en vertical y
                  se entiende incluso sin sonido.
                </p>
                <div className="pr-hero-ctas">
                  <CtaEnLinea className="pr-btn pr-btn-coral pr-btn-lg" lugar="video">
                    Empezar mi menú en línea
                  </CtaEnLinea>
                </div>
              </div>

              <div className="vl-vid-media">
                <LandingIntro
                  ruta="intro-en-linea"
                  vertical
                  alt="Del chat al pedido: Leogin para quien vende en línea"
                  etiqueta="Del chat al pedido · 30 s"
                />
              </div>
            </div>
          </div>
        </section>

        {/* ── 4 · Cómo funciona en tres pasos ──────────────────── */}
        <section className="pr-sec" aria-labelledby="vl-pasos-titulo">
          <div className="pr-in">
            <div className="pr-empezar-cab">
              <div>
                <p className="pr-etiqueta">Así cambia</p>
                <h2 id="vl-pasos-titulo" className="pr-h2" data-pr-titulo>
                  <span><i>Del chat a un pedido</i></span>{' '}
                  <span><i>ordenado, en tres pasos.</i></span>
                </h2>
              </div>
              <p className="pr-lead">
                Sin instalar nada y sin saber de tecnología. Lo armas hoy mismo desde tu celular.
              </p>
            </div>

            <ol className="pr-tres" data-pr-papeles>
              {PASOS.map((p, i) => (
                <li key={p.n} style={K(i)}>
                  <b>{p.n}</b>
                  <h3>{p.titulo}</h3>
                  <p>{p.texto}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── 5 · Solo lo que necesitas (La poda) ──────────────── */}
        <section className="pr-sec vl-poda-sec" aria-labelledby="vl-poda-titulo">
          <div className="pr-in">
            <p className="pr-etiqueta">Solo lo que necesitas</p>
            <h2 id="vl-poda-titulo" className="pr-h2" data-pr-titulo>
              <span><i>Simple, porque</i></span>{' '}
              <span><i>tu negocio es simple.</i></span>
            </h2>
            <p className="pr-lead pr-quees-lead">
              Leogin trae mucho para restaurantes con local. Tú activas solo lo tuyo y lo demás ni te aparece.
            </p>

            <div className="vl-poda">
              <div className="vl-si-lista">
                {SI.map((s) => (
                  <div key={s.t} className="vl-si-item">
                    <span className="vl-si-ico" aria-hidden>
                      <Icon name={s.icon} size={19} />
                    </span>
                    <div>
                      <h3>{s.t}</h3>
                      <p>{s.d}</p>
                    </div>
                  </div>
                ))}
              </div>

              <aside className="vl-no-card">
                <p className="pr-etiqueta" style={{ marginBottom: 0 }}>
                  Lo que no te va a estorbar
                </p>
                <ul>
                  {NO.map((n) => (
                    <li key={n}>
                      <Icon name="minus" size={15} strokeWidth={2.6} aria-hidden />
                      <span>{n}</span>
                    </li>
                  ))}
                </ul>
                <p>
                  ¿Y si un día abres local? Todo eso ya vive dentro de Leogin: subes de plan y listo, sin cambiar de
                  sistema ni volver a subir tu menú.
                </p>
              </aside>
            </div>
          </div>
        </section>

        {/* ── 6 · Por temporadas (Vitrina) ─────────────────────── */}
        <section className="pr-sec" aria-labelledby="vl-vitrina-titulo">
          <div className="pr-in vl-vitrina-grid">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
              <p className="pr-etiqueta" style={{ marginBottom: 0 }}>
                ¿Vendes por temporadas o ediciones?
              </p>
              <h2 id="vl-vitrina-titulo" className="pr-h2" data-pr-titulo>
                <span><i>Abre pedidos el lunes.</i></span>{' '}
                <span><i>Ciérralos cuando se agote.</i></span>
              </h2>
              <p className="pr-lead">
                Para postres de autor, cajas de fin de semana o lo que preparas por tandas: el diseño Vitrina enseña
                cada pieza en grande, con cuenta regresiva y cuántas quedan. Lo escaso se antoja más.
              </p>
              <div className="vl-chips">
                {['Cuenta regresiva', '«Quedan 4 de 30»', 'Avísame cuando abra', 'Archivo de ediciones'].map((t) => (
                  <span key={t} className="vl-chip">{t}</span>
                ))}
              </div>
              <p className="pr-micro">
                El diseño Vitrina y su modo lanzamiento (cuenta regresiva y archivo de ediciones) vienen en todos los
                planes en <b>Personalizar › Vitrina</b>. El «Quedan 4 de 30» es el cupo de cada platillo y necesita
                recibir pedidos, desde En línea ({enLineaLabel}).
              </p>
            </div>

            <VitrinaMini />
          </div>
        </section>

        {/* ── 7 · Precio en pequeño sobre recibo oscuro ────────── */}
        <section className="pr-sec pr-recibo-sec" aria-labelledby="vl-precio-titulo">
          <div className="pr-in pr-recibo-grid">
            <div className="pr-recibo-texto">
              <p className="pr-etiqueta pr-etiqueta-claro" style={{ marginBottom: 0 }}>
                Precio fijo, sin comisión
              </p>
              <h2 id="vl-precio-titulo" className="vl-dia-cifra">
                Menos de Q{alDia} <small>al día</small>
              </h2>
              <p className="pr-lead pr-lead-claro">
                El plan En línea cuesta {enLineaLabel}, sin costo de alta y con hasta {TOPE} pedidos al mes. Lo que
                vendes es tuyo: no cobramos un porcentaje de tus pedidos.
              </p>
              <div className="pr-hero-ctas">
                <CtaEnLinea className="pr-btn pr-btn-coral pr-btn-lg" lugar="precio">
                  {pricing.trialDays > 0 ? `Probar ${pricing.trialDays} días gratis` : 'Empezar a vender'}
                </CtaEnLinea>
                <Link href="/planes" className="pr-btn pr-btn-linea-claro pr-btn-lg">
                  Ver todos los planes
                </Link>
              </div>
            </div>

            <div className="pr-recibo-zona" data-pr-papeles>
              <div className="pr-recibo">
                <div className="pr-recibo-papel">
                  <p className="pr-recibo-marca">
                    <b>EN LÍNEA</b>
                    <span>Plan fijo</span>
                  </p>
                  <ul>
                    <li><span>Mensualidad</span><i aria-hidden /><b>{enLineaLabel}</b></li>
                    <li><span>Pedidos al mes</span><i aria-hidden /><b>hasta {TOPE}</b></li>
                    <li><span>Comisión por venta</span><i aria-hidden /><b>Q0.00</b></li>
                    <li><span>App para clientes</span><i aria-hidden /><b>ninguna</b></li>
                    <li><span>Solo catálogo (Básico)</span><i aria-hidden /><b>{basicoLabel.toLowerCase()}</b></li>
                  </ul>
                  <p className="pr-recibo-total">
                    <span>Comisión</span>
                    <b>0 %</b>
                  </p>
                  <p className="pr-recibo-gracias">
                    <span className="pr-barcode" aria-hidden />
                    Lo que vendes es tuyo
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 8 · Preguntas frecuentes ─────────────────────────── */}
        <section className="pr-sec pr-faq" aria-labelledby="vl-faq-titulo">
          <div className="pr-in pr-faq-grid">
            <div className="pr-faq-lado">
              <p className="pr-etiqueta">Dudas frecuentes</p>
              <h2 id="vl-faq-titulo" className="pr-h2" data-pr-titulo>
                <span><i>Lo que preguntan</i></span>{' '}
                <span><i>quienes venden en línea.</i></span>
              </h2>
              <p className="pr-lead">
                ¿Quieres verlo armado con tus propios productos?{' '}
                <a
                  href={contacto}
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ color: 'var(--pr-coral-ink)', fontWeight: 700, textUnderlineOffset: 3 }}
                >
                  Escríbenos {CONTACT_VIA}
                </a>
                .
              </p>
            </div>

            <div className="pr-faq-lista">
              {preguntas.map((f, i) => (
                <details key={f.q} className="pr-det" open={i === 0}>
                  <summary>
                    <span>{f.q}</span>
                    <span className="pr-det-mas" aria-hidden>
                      <i />
                      <i />
                    </span>
                  </summary>
                  <div className="pr-det-cuerpo">
                    <p>{f.a}</p>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── 9 · Cierre con Leo ───────────────────────────────── */}
        <section className="pr-cierre">
          <div className="pr-in">
            <div className="pr-cierre-banda">
              <div className="pr-cierre-plato" aria-hidden />
              <div className="pr-cierre-leo" aria-hidden>
                <Leo id="leo-en-linea" />
              </div>
              <div className="pr-cierre-texto">
                <h2 className="pr-h2 pr-h2-claro" data-pr-titulo>
                  <span><i>Deja de armar</i></span>{' '}
                  <span><i>pedidos a mano.</i></span>
                </h2>
                <p className="pr-lead pr-lead-claro">
                  Sube tu menú hoy y pon el link en tu bio esta misma noche. ¿Prefieres que te ayudemos? Escríbenos y lo
                  armamos contigo.
                </p>
                <div className="pr-hero-ctas">
                  <CtaEnLinea className="pr-btn pr-btn-coral pr-btn-lg" lugar="cierre">
                    Crear mi menú en línea
                  </CtaEnLinea>
                  <a
                    href={contacto}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pr-btn pr-btn-linea-claro pr-btn-lg"
                  >
                    <Icon name={CONTACT_ICON} size={18} /> Escríbenos
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

/* ── Una pieza de Vitrina, dibujada ─────────────────────────── */
function VitrinaMini() {
  return (
    <div className="vl-vitrina-card" aria-hidden>
      <div className="vl-vitrina-cinta">EDICIÓN Nº 06 · CIERRA EN 2 D 14 H</div>
      <div className="vl-vitrina-foto">
        <svg viewBox="0 0 200 170">
          <ellipse cx="100" cy="150" rx="86" ry="12" fill="#EDE3D8" />
          <path d="M34 92h132v50a8 8 0 0 1-8 8H42a8 8 0 0 1-8-8z" fill="#FFF4E6" />
          <rect x="34" y="104" width="132" height="10" fill="#F3B6AE" />
          <rect x="34" y="126" width="132" height="10" fill="#F3B6AE" />
          <path
            d="M30 92c0-12 30-20 70-20s70 8 70 20c0 6-8 10-16 6s-12 6-22 2-14 6-24 2-14 6-24 2-14 6-24 0-14 4-20-2c-6 4-10-2-10-10z"
            fill="#FFFFFF"
          />
          <circle cx="62" cy="76" r="11" fill="#E8534A" />
          <circle cx="100" cy="70" r="12" fill="#E8534A" />
          <circle cx="138" cy="76" r="11" fill="#E8534A" />
          <path d="M100 58c-3-6 2-12 8-10" stroke="#2F9E6B" strokeWidth="4" fill="none" strokeLinecap="round" />
        </svg>
      </div>
      <div className="vl-vitrina-pie">
        <div className="vl-vitrina-row">
          <b>Tres leches de fresa</b>
          <span>Q45</span>
        </div>
        <div className="vl-vitrina-meta">
          <span>Quedan 4 de 30</span>
          <span>86 % reservado</span>
        </div>
        <div className="vl-vitrina-barra">
          <span />
        </div>
      </div>
    </div>
  );
}
