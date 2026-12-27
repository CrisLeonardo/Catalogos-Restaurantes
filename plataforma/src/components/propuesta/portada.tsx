import type { CSSProperties } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { Leo } from '@/components/leo';
import { AsistenteLeoPublico } from '@/components/asistente-leo/publico';
import { SiteFooter, contactHref, CONTACT_ICON, CONTACT_VIA } from '@/components/site-chrome';
import { conEvento, EVENTOS } from '@/lib/analytics';
import { getEffectivePlanPricing } from '@/lib/db/billing';
import { getLandingProof } from '@/lib/db/landing';
import { frecuentesPublicas, preguntasPublicas } from '@/lib/ayuda/preguntas-publicas';
import { modoRecurrente } from '@/lib/recurrente/cliente';
import { enlaceDeAlta, type PlanAlta } from '@/lib/alta';
import { PLANS, planPriceQ, planesDeLaWeb, configAsistidaCopy } from '@/lib/plans';
import { subdomainUrl, DEMO_SLUG } from '@/lib/tenant';
import { Cabecera } from '@/components/propuesta/cabecera';
import { HeroPedido } from '@/components/propuesta/hero-pedido';
import { Turno } from '@/components/propuesta/turno';
import { Fidelidad } from '@/components/propuesta/fidelidad';
import { ElegirPlan } from '@/components/propuesta/elegir-plan';
import { Motor } from '@/components/propuesta/motor';
import { QueEs, Incluye, Empezar } from '@/components/propuesta/explicar';
import { AtraePortada } from '@/components/propuesta/atrae-portada';
import { EscritorioPortada } from '@/components/propuesta/escritorio-portada';
import { VideoPresentacion } from '@/components/propuesta/video-presentacion';
import { structuredData } from '@/lib/seo/landing-jsonld';
import './propuesta.css';

/* ============================================================
   PORTADA DE LEOGIN · «La comanda viva»
   ------------------------------------------------------------
   Rediseño de la web pública. La portada entera es un turno de servicio
   contado con comandas: el titular es el de siempre y, a su lado, un pedido
   de verdad que se hace, se cocina y se cobra sin salir de la primera
   pantalla. Después: elige tu plan (cuatro comandas colgadas), la noche entera
   en una escena fija, la cuenta más corta (el recibo), el plan, las dudas y
   el cierre. Sustituye a components/landing.tsx (que sigue ahí solo por su
   JSON-LD y como respaldo): la sirve app/page.tsx en el dominio raíz.
   ============================================================ */

export async function PortadaContenido({ abrirVideoAlEntrar = false }: { abrirVideoAlEntrar?: boolean } = {}) {
  const [pricing, proof] = await Promise.all([getEffectivePlanPricing(), getLandingProof()]);
  const demoUrl = subdomainUrl(DEMO_SLUG);
  const ctaHref = contactHref();
  const precio = (code: PlanAlta) => `${planPriceQ(pricing, code)}${pricing.prices[code] === 0 ? '' : '/mes'}`;
  const preguntas = frecuentesPublicas(pricing);

  const casos: { etiqueta: string; titulo: string; lineas: string[]; plan: PlanAlta; href: string; destino: string }[] = [
    {
      etiqueta: 'Pedidos', titulo: 'Mostrador, llevar o redes',
      lineas: [
        'Menú QR sin límite de platillos y pedidos digitales',
        'Ventas, gastos y corte de caja',
        'Inventario básico',
        `${PLANS.EN_LINEA.users} usuario y ${PLANS.EN_LINEA.mesas} mesas`,
      ],
      plan: 'EN_LINEA', href: enlaceDeAlta({ plan: 'EN_LINEA', caso: 'mostrador' }),
      destino: pricing.trialDays > 0 ? 'Probar Emprendedor' : 'Empezar con Emprendedor',
    },
    {
      etiqueta: 'Mesas', titulo: 'Tengo mesas y meseros',
      lineas: [
        'Todo lo de Emprendedor',
        'Pantalla de cocina y comandas',
        'Accesos para meseros',
        `${PLANS.ESTANDAR.users} usuarios y ${PLANS.ESTANDAR.mesas} mesas`,
      ],
      plan: 'ESTANDAR', href: `${demoUrl}/?caso=mesas`, destino: 'Probar la demo de mesas',
    },
    {
      etiqueta: 'Más completo', titulo: 'Control de costos',
      lineas: [
        'Todo lo de Estándar',
        'Compras, recetas y costos',
        'Fidelización, reservaciones y analítica avanzada',
        'Usuarios y mesas sin límite',
      ],
      plan: 'PREMIUM', href: enlaceDeAlta({ plan: 'PREMIUM', caso: 'mesas' }),
      destino: pricing.trialDays > 0 ? 'Probar Premium' : 'Empezar con Premium',
    },
    {
      etiqueta: 'Carta digital', titulo: 'Solo quiero mi carta',
      lineas: [
        'Tu menú digital con fotos y código QR',
        `Hasta ${PLANS.BASICO.maxProducts} platillos activos`,
        'Difunde tu carta en redes y carteles',
        `${PLANS.BASICO.users} usuario, gratis para siempre`,
      ],
      plan: 'BASICO', href: enlaceDeAlta({ plan: 'BASICO', caso: 'carta' }), destino: 'Crear mi carta gratis',
    },
  ];

  return (
    <div className="pr">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData(pricing)) }} />
      <Motor />
      <div className="pr-avance" aria-hidden />
      <Cabecera demoUrl={demoUrl} contacto={contactHref('Hola, quiero saber más de Leogin para mi restaurante')} />

      <main id="contenido" tabIndex={-1}>
        {/* ── 1 · Titular y pedido de verdad ─────────────────── */}
        <section className="pr-hero">
          <div className="pr-in">
          <div className="pr-hero-grid">
            <div className="pr-hero-copy">
              <h1 className="pr-h1">
                <span className="pr-h1-l"><span style={{ '--i': 0 } as CSSProperties}>Tu</span> <span style={{ '--i': 1 } as CSSProperties}>restaurante,</span></span>
                <span className="pr-h1-l pr-h1-acento"><span style={{ '--i': 2 } as CSSProperties}>bajo</span> <span style={{ '--i': 3 } as CSSProperties}>control</span><span style={{ '--i': 4 } as CSSProperties}>.</span></span>
              </h1>
              <p className="pr-lead">
                Leogin es el sistema que ordena tu restaurante: tus clientes piden desde su celular, la cocina ve cada
                pedido en una pantalla y tú cobras y sabes cuánto vendiste.
              </p>
              <div className="pr-hero-ctas">
                <a href={demoUrl} {...conEvento('pr-btn pr-btn-coral pr-btn-lg', EVENTOS.clicCrear, 'portada · demo')}>
                  Probar la demo
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </a>
                <a href="#planes" className="pr-btn pr-btn-linea pr-btn-lg">Ver planes y precios</a>
              </div>
              <p className="pr-micro">
                {pricing.trialDays > 0
                  ? `Prueba cualquier plan ${pricing.trialDays} días gratis, sin tarjeta. La carta con QR queda gratis para siempre.`
                  : 'La carta con QR es gratis para siempre. Los pedidos van con un plan.'}
              </p>
            </div>

            <HeroPedido />
          </div>
          <ul className="pr-garantias">
            <li>Sin instalar nada</li>
            <li>Sin comisión por venta</li>
            <li>Cancelas cuando quieras</li>
          </ul>
        </div>
        </section>

        {/* ── 2 · Video de presentación («En su lugar», 1:57) ── */}
        <VideoPresentacion abrirAlEntrar={abrirVideoAlEntrar} />

        {/* ── 3 · Qué es Leogin, en palabras de todos los días ── */}
        <QueEs />

        {/* ── Atrae clientes: la foto que se vuelve anuncio ──── */}
        <AtraePortada />

        {/* ── 3 · Elige el que se parece al tuyo ─────────────── */}
        <section id="casos" className="pr-sec pr-casos">
          <div className="pr-in">
            <h2 className="pr-h2" data-pr-titulo>
              <span><i>Elige el que se</i></span>{' '}<span><i>parece al tuyo</i></span>
            </h2>
            <div className="pr-riel" data-pr-papeles>
              <ul className="pr-colgadas">
                {casos.map((c, i) => (
                  <li key={c.plan} style={{ '--k': i } as CSSProperties}>
                    <Link href={c.href} className="pr-ticket">
                      <span className="pr-ticket-clip" aria-hidden />
                      <span className="pr-ticket-papel">
                        <span className="pr-ticket-cab"><span>COMANDA {String(i + 1).padStart(2, '0')}</span><span>{c.etiqueta.toUpperCase()}</span></span>
                        <b className="pr-ticket-titulo">{c.titulo}</b>
                        <span className="pr-ticket-lineas">
                          {c.lineas.map((l) => <span key={l}>{l}</span>)}
                        </span>
                        <span className="pr-ticket-total">
                          <span>{PLANS[c.plan].name}</span>
                          <span className="pr-ticket-puntos" aria-hidden />
                          <b>{precio(c.plan)}</b>
                        </span>
                        <span className="pr-ticket-ir">
                          {c.destino}
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
            <p className="pr-soloqr">
              ¿No sabes cuál te conviene?{' '}
              <a href="#planes">Te ayudamos a elegir tu plan</a>.
            </p>
          </div>
        </section>

        {/* ── Ya lo usan (solo con testimonios guardados en el Super) ── */}
        {proof.testimonials.length > 0 && (
          <section id="clientes" className="pr-voces" aria-labelledby="voces-titulo">
            <div className="pr-in">
              <h2 id="voces-titulo" className="pr-h2" data-pr-titulo>
                <span><i>Ya lo usan</i></span>{' '}<span><i>restaurantes como el tuyo.</i></span>
              </h2>
              <ul className="pr-voces-lista">
                {proof.testimonials.map((t) => (
                  <li key={`${t.restaurant}-${t.person}`}>
                    <figure>
                      <blockquote>«{t.quote}»</blockquote>
                      <figcaption>
                        {t.logo
                          // eslint-disable-next-line @next/next/no-img-element -- ya viene reducida por /img
                          ? <img src={t.logo} alt="" width={44} height={44} className="pr-voces-logo" loading="lazy" decoding="async" />
                          : <span className="pr-voces-logo" style={{ color: t.accent }} aria-hidden>{t.restaurant.trim().charAt(0).toUpperCase()}</span>}
                        <span>
                          <b>{t.person}</b>
                          {t.role ? `${t.role} · ` : ''}<a href={t.menuUrl}>{t.restaurant}</a>
                        </span>
                      </figcaption>
                    </figure>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        {/* ── 4 · Una noche entera (escena fija en la PC) ─────── */}
        <Turno />

        {/* ── 5 · Fidelidad y recompra (puntos, premios y reseñas) */}
        <Fidelidad />

        {/* ── 6 · Qué incluye (por áreas, sin saturar) ────────── */}
        <Incluye />

        {/* ── 6 · La cuenta más corta ────────────────────────── */}
        <section className="pr-sec pr-recibo-sec" aria-labelledby="recibo-titulo">
          <div className="pr-in pr-recibo-grid">
            <div className="pr-recibo-texto">
              <h2 id="recibo-titulo" className="pr-h2 pr-h2-claro" data-pr-titulo>
                <span><i>La cuenta más</i></span>{' '}<span><i>corta que vas a leer.</i></span>
              </h2>
              <p className="pr-lead pr-lead-claro">
                Pagas una mensualidad fija. Lo que vendes es tuyo: igual en un mes flojo que en tu mejor mes, sin porcentajes sobre tus ventas.
              </p>
              <Link href="/registro" {...conEvento('pr-btn pr-btn-coral pr-btn-lg', EVENTOS.clicCrear, 'recibo')}>
                Crear mi restaurante
              </Link>
            </div>

            <div className="pr-recibo-zona" data-pr-papeles>
              <div className="pr-recibo">
                <div className="pr-recibo-papel">
                  <p className="pr-recibo-marca"><b>LEOGIN</b><span>Tu cuenta</span></p>
                  <ul>
                    <li style={{ '--l': 0 } as CSSProperties}><span>Mensualidad</span><i aria-hidden /><b>fija</b></li>
                    <li style={{ '--l': 1 } as CSSProperties}><span>Comisión por pedido</span><i aria-hidden /><b>Q0.00</b></li>
                    <li style={{ '--l': 2 } as CSSProperties}><span>Porcentaje de tus ventas</span><i aria-hidden /><b>0 %</b></li>
                    <li style={{ '--l': 3 } as CSSProperties}><span>App que descargar</span><i aria-hidden /><b>ninguna</b></li>
                    <li style={{ '--l': 4 } as CSSProperties}><span>Carta con QR</span><i aria-hidden /><b>gratis</b></li>
                    {pricing.trialDays > 0 && (
                      <li style={{ '--l': 5 } as CSSProperties}><span>Prueba, sin tarjeta</span><i aria-hidden /><b>{pricing.trialDays} días</b></li>
                    )}
                    <li style={{ '--l': 6 } as CSSProperties}><span>Cancelar</span><i aria-hidden /><b>cuando quieras</b></li>
                  </ul>
                  <p className="pr-recibo-total" style={{ '--l': 7 } as CSSProperties}>
                    <span>Comisión por venta</span><b>Q0.00</b>
                  </p>
                  <p className="pr-recibo-gracias" style={{ '--l': 8 } as CSSProperties}>
                    <span className="pr-barcode" aria-hidden />
                    Gracias por su visita
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── 7 · Cómo se empieza y qué plan te conviene ─────── */}
        <Empezar asistida={configAsistidaCopy(pricing)} trialDays={pricing.trialDays} />

        {/* ── 7b · Leogin Escritorio (Windows 10/11) ─────────── */}
        <EscritorioPortada />

        <section id="planes" className="pr-sec pr-planes">
          <div className="pr-in">
            <div className="pr-cab-sec">
              <h2 className="pr-h2" data-pr-titulo>
                <span><i>Precio fijo.</i></span>{' '}<span><i>Nunca un %</i></span>{' '}<span><i>de tus ventas.</i></span>
              </h2>
              <p className="pr-lead">
                Dinos cómo te piden y te decimos qué plan te conviene. Sin comisión por pedido y cancelas cuando quieras.
              </p>
            </div>
            <ElegirPlan
              planes={planesDeLaWeb(pricing)}
              trialDays={pricing.trialDays}
              contacto={{ href: ctaHref, via: CONTACT_VIA }}
            />
            <p className="pr-soloqr">
              <Link href="/planes#comparativa">Comparar los cuatro planes función por función →</Link>
            </p>
          </div>
        </section>

        {/* ── 8 · Dudas ──────────────────────────────────────── */}
        <section id="preguntas" className="pr-sec pr-faq">
          <div className="pr-in pr-faq-grid">
            <div className="pr-faq-lado">
              <h2 className="pr-h2" data-pr-titulo>
                <span><i>Lo que todos</i></span>{' '}<span><i>preguntan.</i></span>
              </h2>
              <AsistenteLeoPublico temas={preguntasPublicas(pricing, demoUrl, modoRecurrente() !== null)} soporteHref={ctaHref} />
            </div>
            <div className="pr-faq-lista">
              {preguntas.map((f) => (
                <details key={f.id} className="pr-det" name="pr-faq">
                  <summary>
                    <span>{f.q}</span>
                    <span className="pr-det-mas" aria-hidden><i /><i /></span>
                  </summary>
                  <div className="pr-det-cuerpo"><p>{f.a}</p></div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── 9 · Cierre ─────────────────────────────────────── */}
        <section className="pr-cierre">
          <div className="pr-in">
            <div className="pr-cierre-banda">
              <div className="pr-cierre-plato" aria-hidden />
              <div className="pr-cierre-leo" aria-hidden><Leo id="pr-leo-cierre" /></div>
              <div className="pr-cierre-texto">
                <h2 className="pr-h2 pr-h2-claro" data-pr-titulo>
                  <span><i>Ponlo bajo</i></span>{' '}<span><i>control hoy.</i></span>
                </h2>
                <p className="pr-lead pr-lead-claro">
                  Crea tu restaurante en minutos: la carta con QR es gratis. ¿Prefieres que te acompañemos? {configAsistidaCopy(pricing)}: escríbenos {CONTACT_VIA}.
                </p>
                <div className="pr-hero-ctas">
                  <Link href="/registro" {...conEvento('pr-btn pr-btn-coral pr-btn-lg', EVENTOS.clicCrear, 'cierre')}>
                    Crear mi restaurante
                  </Link>
                  <a href={ctaHref} target="_blank" rel="noopener noreferrer" className="pr-btn pr-btn-linea-claro pr-btn-lg">
                    <Icon name={CONTACT_ICON} size={18} /> Hablar con ventas
                  </a>
                </div>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter home />
    </div>
  );
}

export default function Portada() {
  return <PortadaContenido />;
}
