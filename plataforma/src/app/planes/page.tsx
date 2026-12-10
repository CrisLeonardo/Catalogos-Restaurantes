import type { CSSProperties } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { imagenesWeb } from '@/lib/og-web';
import { Icon } from '@/components/icons';
import { Leo } from '@/components/leo';
import { conEvento, EVENTOS } from '@/lib/analytics';
import { SiteFooter, contactHref, CONTACT_ICON, CONTACT_VIA } from '@/components/site-chrome';
import {
  PLAN_EN_LINEA_HABILITADO,
  PLANS,
  PUBLIC_PLANS,
  INCLUDED_MODULES,
  planPriceLabel,
  planPriceQ,
  PLAN_ACCENT_INK,
  publicPlanCapabilities,
  planPresentation,
  planGrowthCopy,
  planComparisonCopy,
  reglaDelTopeEnLinea,
  type PlanPricing,
} from '@/lib/plans';
import { ACTIVATABLE_MODULES } from '@/lib/modules';
import { getEffectivePlanPricing } from '@/lib/db/billing';
import { fmtMoney } from '@/lib/money';
import { marketingUrl, subdomainUrl, DEMO_SLUG } from '@/lib/tenant';
import type { PlanAlta } from '@/lib/alta';
import { AbrirPorAncla } from '@/components/abrir-por-ancla';
import { Cabecera } from '@/components/propuesta/cabecera';
import { Motor } from '@/components/propuesta/motor';
import { ElegirPlan, type PlanFila } from '@/components/propuesta/elegir-plan';
import '@/components/propuesta/propuesta.css';
import '@/components/propuesta/paginas.css';

const TITULO = 'Planes y precios — Leogin';
const DESCRIPCION =
  'Menú digital gratis para siempre, con planes de pedidos en línea a precio fijo — sin cobro por tus ventas.';

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  alternates: { canonical: marketingUrl('/planes') },
  openGraph: {
    title: TITULO,
    description: DESCRIPCION,
    url: marketingUrl('/planes'),
    siteName: 'Leogin',
    locale: 'es_GT',
    type: 'website',
    images: imagenesWeb('planes', 'Leogin: precio fijo, nunca un % de tus ventas').og,
  },
  twitter: {
    ...imagenesWeb('planes', 'Leogin: precio fijo, nunca un % de tus ventas').twitter,
    title: TITULO,
    description: DESCRIPCION,
  },
};

export const revalidate = 600;

const FEATURE_ROWS = publicPlanCapabilities();

function buildFaqs(pricing: PlanPricing) {
  return [
    {
      q: '¿Por qué no cobran según lo que vendo?',
      a: 'Porque no queremos ser un costo que crece cuando te va mejor. Pagas un precio fijo por el plan, con sus funciones incluidas — igual en un mes flojo que en tu mejor mes. Es la misma razón por la que existimos: reemplazar el modelo de comisión de las apps de delivery por algo predecible.',
    },
    {
      q: '¿Qué pasa si mi restaurante crece mucho?',
      a: planGrowthCopy(pricing),
    },
    {
      q: '¿Qué incluye cada plan?',
      a: PLAN_EN_LINEA_HABILITADO
        ? 'Cada plan ya trae definido lo suyo — no hay funciones sueltas que comprar aparte. Si vendes solo para llevar y a domicilio y vas empezando, En línea te alcanza; si además atiendes en mostrador y necesitas cocina, caja y reportes, Estándar. Si atiendes en mesas con meseros o necesitas reservaciones, lealtad y encuestas, elige Premium.'
        : 'Cada plan ya trae definido lo suyo — no hay funciones sueltas que comprar aparte. Si solo quieres publicar tu carta con QR, empieza gratis con Básico; si recibes pedidos para llevar, a domicilio o en mostrador y necesitas cocina, caja y reportes, Estándar. Si atiendes en mesas con meseros o necesitas reservaciones, lealtad y encuestas, elige Premium.',
    },
    {
      q: '¿Cuál es la diferencia entre los planes?',
      a: planComparisonCopy(pricing),
    },
    {
      q: '¿Cómo funciona Multisucursal / Franquicias?',
      a: `Cada sucursal paga su propio plan completo según lo que necesita. El grupo paga además Q${pricing.groupPanelFee}/mes por el panel consolidado que muestra todas las sucursales juntas.`,
    },
    {
      q: '¿Hay periodo de prueba?',
      a:
        pricing.trialDays > 0
          ? `El plan Básico es gratis para siempre, sin necesidad de probarlo. ${PLAN_EN_LINEA_HABILITADO ? 'En línea, Estándar y Premium' : 'Estándar y Premium'} tienen ${pricing.trialDays} días de prueba gratis, sin tarjeta — tu carta vuelve a Básico al vencer. Para seguir en tu plan, confirma expresamente la mensualidad antes de esa fecha.`
          : 'El plan Básico es gratis para siempre: con él ya tienes tu menú digital con QR y puedes conocer Leogin sin pagar. Los planes con pedidos se cobran desde que los activas, sin contrato: puedes cancelar cuando quieras.',
    },
    {
      q: '¿Cómo pago mi plan?',
      a: 'Cada mes, por transferencia o depósito bancario. En tu panel, en Mi suscripción, ves la cuenta, tu código de pago y subes la foto del comprobante; lo revisamos y queda pagado. No necesitas tarjeta.',
    },
  ];
}

function planesDeLaWeb(pricing: PlanPricing): PlanFila[] {
  return PUBLIC_PLANS.map((code) => {
    const gratis = pricing.prices[code] === 0;
    const puntos = planPresentation({ plan: code, pricing })
      .points.filter((p) => p.positive)
      .map((p) => p.text);
    return {
      code: code as PlanAlta,
      nombre: PLANS[code].name,
      precio: gratis ? 'Gratis' : planPriceQ(pricing, code),
      gratis,
      resumen: puntos.slice(0, 2).join(' · '),
    };
  });
}

function fmtQ(n: number) {
  return fmtMoney(n, 'GTQ', 0);
}

function PlanFeatureRow({ value }: { value: boolean | number | string }) {
  if (typeof value === 'boolean') {
    return (
      <>
        {value ? (
          <span className="pg-check-ok" aria-hidden>
            <Icon name="check" size={14} strokeWidth={2.6} />
          </span>
        ) : (
          <span className="pg-check-no" aria-hidden>
            <Icon name="minus" size={14} strokeWidth={2.4} />
          </span>
        )}
        <span className="sr-only">{value ? 'Incluido' : 'No incluido'}</span>
      </>
    );
  }
  if (value === 'unlimited') {
    return <span style={{ fontWeight: 650 }}>Ilimitados</span>;
  }
  return <span style={{ fontWeight: 650 }}>{String(value)}</span>;
}

export default async function PlanesPage() {
  const pricing = await getEffectivePlanPricing();
  const FAQS = buildFaqs(pricing);
  const demoUrl = subdomainUrl(DEMO_SLUG);
  const dudasHref = contactHref('Hola, tengo dudas sobre qué plan de Leogin me conviene');
  const ventasHref = contactHref('Hola, quiero una demo de Leogin para mi restaurante');
  const franquiciaHref = contactHref('Hola, quiero información sobre planes para mi grupo de restaurantes / franquicia');

  const exclusivosPremium = [
    ...ACTIVATABLE_MODULES.filter(
      (m) =>
        INCLUDED_MODULES.PREMIUM.includes(m.key) &&
        !INCLUDED_MODULES.EN_LINEA.includes(m.key) &&
        !INCLUDED_MODULES.ESTANDAR.includes(m.key),
    ),
    ...(PLANS.PREMIUM.hasAdvancedCoupons && !PLANS.ESTANDAR.hasAdvancedCoupons
      ? [
          {
            key: 'cupones-avanzados',
            icon: 'percent',
            label: 'Reglas avanzadas de cupón',
            description: 'Compra mínima, límite de usos y fecha de inicio para tus cupones.',
          },
        ]
      : []),
  ];

  return (
    <div className="pr">
      <Motor />
      <div className="pr-avance" aria-hidden />
      <Cabecera demoUrl={demoUrl} contacto={dudasHref} enPortada={false} actual="planes" />

      <main id="contenido" tabIndex={-1}>
        {/* ── 1 · Hero + Selector de plan por preguntas ────────── */}
        <section className="pg-hero">
          <div className="pr-in">
            <div className="pg-hero-centro">
              <p className="pr-etiqueta">Planes y precios · Sin comisión</p>
              <h1 className="pr-h1">
                <span className="pr-h1-l">
                  <span style={{ '--i': 0 } as CSSProperties}>Precio</span>{' '}
                  <span style={{ '--i': 1 } as CSSProperties}>fijo.</span>
                </span>
                <span className="pr-h1-l pr-h1-acento">
                  <span style={{ '--i': 2 } as CSSProperties}>Nunca</span>{' '}
                  <span style={{ '--i': 3 } as CSSProperties}>un</span>{' '}
                  <span style={{ '--i': 4 } as CSSProperties}>%</span>{' '}
                  <span style={{ '--i': 5 } as CSSProperties}>de</span>{' '}
                  <span style={{ '--i': 6 } as CSSProperties}>tus</span>{' '}
                  <span style={{ '--i': 7 } as CSSProperties}>ventas.</span>
                </span>
              </h1>
              <p className="pr-lead">
                Eliges plan por cómo trabajas, no por cuánto vendes: sin comisión por pedido, sin contratos largos y con
                carta con QR gratis para siempre.
              </p>
            </div>

            <div style={{ marginTop: 'clamp(32px, 4.5vw, 52px)' }}>
              <ElegirPlan
                planes={planesDeLaWeb(pricing)}
                trialDays={pricing.trialDays}
                contacto={{ href: dudasHref, via: CONTACT_VIA }}
                origen="planes"
              />
            </div>

            <div className="pg-nota-uso">
              <strong>Sin cobro por ventas:</strong> ningún plan cobra comisión ni un porcentaje de lo que facturas.{' '}
              {PLAN_EN_LINEA_HABILITADO
                ? reglaDelTopeEnLinea(planPriceLabel(pricing, 'ESTANDAR'))
                : 'Estándar y Premium no tienen límite de pedidos ni cargos sorpresa.'}
            </div>
          </div>
        </section>

        {/* ── 2 · Banda oscura: Lo que solo trae Premium ──────── */}
        <section className="pr-sec pg-prem-sec" aria-labelledby="prem-titulo">
          <div className="pg-prem-plato" aria-hidden />
          <div className="pr-in">
            <div className="pg-prem-cab">
              <div>
                <p className="pr-etiqueta pr-etiqueta-claro">Operación completa</p>
                <h2 id="prem-titulo" className="pr-h2 pr-h2-claro" data-pr-titulo>
                  <span><i>Lo que solo</i></span>{' '}
                  <span className="pg-acento-claro"><i>trae Premium.</i></span>
                </h2>
              </div>
              <p className="pr-lead pr-lead-claro">
                Pensado para restaurantes con mesas, meseros y programas para que tus clientes vuelvan una y otra vez.
              </p>
            </div>

            <details className="pg-det-oscuro" open>
              <summary>
                Ver exclusivas de Premium ({exclusivosPremium.length})
                <Icon name="chevronDown" size={17} />
              </summary>
              <div className="pg-prem-grid">
                {exclusivosPremium.map((m) => (
                  <article key={m.key} className="pg-prem-card">
                    <div className="pg-prem-card-top">
                      <span className="pg-prem-ico" aria-hidden>
                        <Icon name={m.icon} size={18} />
                      </span>
                      <h3>{m.label}</h3>
                    </div>
                    <p>{m.description}</p>
                  </article>
                ))}
              </div>
            </details>
          </div>
        </section>

        {/* ── 3 · Tabla comparativa completa (#comparativa) ────── */}
        <section id="comparativa" className="pr-sec pg-comp-sec" aria-labelledby="comp-titulo">
          <AbrirPorAncla id="comparativa" />
          <AbrirPorAncla id="comparativa" desde={1024} />
          <div className="pr-in">
            <p className="pr-etiqueta">Comparativa completa</p>
            <h2 id="comp-titulo" className="pr-h2" data-pr-titulo>
              <span><i>Los {PUBLIC_PLANS.length === 3 ? 'tres' : 'cuatro'} planes,</i></span>{' '}
              <span><i>lado a lado.</i></span>
            </h2>
            <p className="pr-lead pr-quees-lead">
              Todo claro desde el inicio, sin letras pequeñas ni funciones ocultas.
            </p>

            <details className="pg-comp-det">
              <summary>
                Ver todo lado a lado
                <Icon name="chevronDown" size={17} />
              </summary>

              <div
                className="pg-tabla-wrap"
                tabIndex={0}
                role="region"
                aria-label={`Comparativa de los ${PUBLIC_PLANS.length === 3 ? 'tres' : 'cuatro'} planes`}
              >
                <table className="pg-tabla">
                  <thead>
                    <tr>
                      <th scope="col">Función</th>
                      {PUBLIC_PLANS.map((code) => {
                        const p = PLANS[code];
                        return (
                          <th key={code} scope="col">
                            {p.name}
                            <span className="pg-tabla-precio" style={{ color: PLAN_ACCENT_INK[code] }}>
                              {planPriceLabel(pricing, code)}
                            </span>
                          </th>
                        );
                      })}
                    </tr>
                    <tr className="pg-tabla-fila-meta">
                      <th scope="row">Usuarios del panel</th>
                      {PUBLIC_PLANS.map((code) => {
                        const p = PLANS[code];
                        return <td key={code}>{p.users === 'unlimited' ? 'Ilimitados' : String(p.users)}</td>;
                      })}
                    </tr>
                  </thead>
                  <tbody>
                    {(['orderScope', 'productsLabel', 'policy'] as const).map((key) => (
                      <tr key={key}>
                        <th scope="row">
                          {key === 'orderScope'
                            ? 'Modalidades de pedido'
                            : key === 'productsLabel'
                              ? 'Platillos'
                              : 'Límite de pedidos'}
                        </th>
                        {PUBLIC_PLANS.map((code) => (
                          <td key={code}>{planPresentation({ plan: code, pricing })[key]}</td>
                        ))}
                      </tr>
                    ))}
                    {FEATURE_ROWS.map(({ label, key }) => (
                      <tr key={key}>
                        <th scope="row">{label}</th>
                        {PUBLIC_PLANS.map((code) => {
                          const val = planPresentation({ plan: code, pricing }).capabilities.find(
                            (item) => item.key === key,
                          )!.included;
                          return (
                            <td key={code}>
                              <PlanFeatureRow value={val as boolean | number | string} />
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </div>
        </section>

        {/* ── 4 · Grupos y franquicias ─────────────────────────── */}
        <section className="pr-sec pg-grupos" aria-labelledby="grupos-titulo">
          <div className="pr-in pg-grupos-grid">
            <div className="pg-grupos-copy">
              <p className="pr-etiqueta">Grupos y franquicias</p>
              <h2 id="grupos-titulo" className="pr-h2" data-pr-titulo>
                <span><i>Varias sucursales,</i></span>{' '}
                <span><i>un solo panel.</i></span>
              </h2>
              <p className="pr-lead">
                Cada sucursal elige el plan que necesita y paga el suyo. El panel consolidado de grupo se cobra una sola
                vez ({fmtQ(pricing.groupPanelFee)}/mes), sin importar cuántas sucursales tengas.
              </p>
              <p className="pr-micro">
                Con tu cuenta ya ves cada restaurante por separado sin pagar nada extra. Para grupos grandes armamos un
                plan a medida.
              </p>
              <a
                href={franquiciaHref}
                target="_blank"
                rel="noopener noreferrer"
                className="pr-btn pr-btn-linea pr-btn-lg"
              >
                <Icon name="sparkle" size={16} />
                Hablar con ventas sobre mi franquicia
              </a>
            </div>

            <div className="pg-grupos-ejemplo" data-pr-papeles>
              <div className="pg-grupos-papel">
                <div className="pg-grupos-cab">
                  <span>EJEMPLO DE GRUPO</span>
                  <span>2 SUCURSALES</span>
                </div>
                <ul>
                  <li>
                    <span>Sucursal 1 · Estándar</span>
                    <i aria-hidden />
                    <b>{fmtQ(pricing.prices.ESTANDAR)}</b>
                  </li>
                  <li>
                    <span>{PLAN_EN_LINEA_HABILITADO ? 'Sucursal 2 · En línea' : 'Sucursal 2 · Premium'}</span>
                    <i aria-hidden />
                    <b>{fmtQ(PLAN_EN_LINEA_HABILITADO ? pricing.prices.EN_LINEA : pricing.prices.PREMIUM)}</b>
                  </li>
                  <li>
                    <span>Panel de grupo (único)</span>
                    <i aria-hidden />
                    <b>{fmtQ(pricing.groupPanelFee)}</b>
                  </li>
                </ul>
                <p className="pg-grupos-tot">
                  <span>TOTAL MENSUAL</span>
                  <b>
                    {fmtQ(
                      pricing.prices.ESTANDAR +
                        (PLAN_EN_LINEA_HABILITADO ? pricing.prices.EN_LINEA : pricing.prices.PREMIUM) +
                        pricing.groupPanelFee,
                    )}
                  </b>
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* ── 5 · Preguntas frecuentes ─────────────────────────── */}
        <section className="pr-sec pr-faq" aria-labelledby="planes-faq-titulo">
          <div className="pr-in pr-faq-grid">
            <div className="pr-faq-lado">
              <p className="pr-etiqueta">Dudas frecuentes</p>
              <h2 id="planes-faq-titulo" className="pr-h2" data-pr-titulo>
                <span><i>Todo claro antes</i></span>{' '}
                <span><i>de elegir.</i></span>
              </h2>
              <p className="pr-lead">
                ¿Prefieres que revisemos juntos qué plan encaja con tu local?{' '}
                <a
                  href={dudasHref}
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
              {FAQS.map((faq, i) => (
                <details key={faq.q} className="pr-det" open={i === 0}>
                  <summary>
                    <span>{faq.q}</span>
                    <span className="pr-det-mas" aria-hidden>
                      <i />
                      <i />
                    </span>
                  </summary>
                  <div className="pr-det-cuerpo">
                    <p>{faq.a}</p>
                  </div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── 6 · Cierre con Leo ───────────────────────────────── */}
        <section className="pr-cierre">
          <div className="pr-in">
            <div className="pr-cierre-banda">
              <div className="pr-cierre-plato" aria-hidden />
              <div className="pr-cierre-leo" aria-hidden>
                <Leo id="pr-leo-planes" />
              </div>
              <div className="pr-cierre-texto">
                <h2 className="pr-h2 pr-h2-claro" data-pr-titulo>
                  <span><i>¿Listo para ordenar</i></span>{' '}
                  <span><i>tu restaurante?</i></span>
                </h2>
                <p className="pr-lead pr-lead-claro">
                  {pricing.trialDays > 0
                    ? `Empieza con ${pricing.trialDays} días gratis. Sin tarjeta, sin compromiso, y tu menú queda en vivo el mismo día.`
                    : 'Empieza con tu menú digital gratis. Sin contrato, y tu restaurante queda en vivo el mismo día.'}
                </p>
                <div className="pr-hero-ctas">
                  <Link
                    href="/registro"
                    {...conEvento('pr-btn pr-btn-coral pr-btn-lg', EVENTOS.clicCrear, 'planes abajo')}
                  >
                    Crear mi restaurante gratis
                  </Link>
                  <a
                    href={ventasHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="pr-btn pr-btn-linea-claro pr-btn-lg"
                  >
                    <Icon name={CONTACT_ICON} size={18} /> Hablar con ventas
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
