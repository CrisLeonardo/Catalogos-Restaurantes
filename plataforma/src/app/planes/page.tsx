import type { Metadata } from 'next';
import { imagenesWeb } from '@/lib/og-web';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { conEvento, EVENTOS } from '@/lib/analytics';
import { SiteHeader, SiteFooter, SectionHead, contactHref, CONTACT_ICON, CONTACT_VIA } from '@/components/site-chrome';
import { PLANS, PUBLIC_PLANS, INCLUDED_MODULES, planPriceLabel, planPriceQ, PLAN_ACCENT_INK, planPresentation, planGrowthCopy, planComparisonCopy, isModuleIncluded } from '@/lib/plans';
import type { PlanCode, PlanPricing } from '@/lib/plans';
import { ACTIVATABLE_MODULES } from '@/lib/modules';
import { getEffectivePlanPricing } from '@/lib/db/billing';
import { fmtMoney } from '@/lib/money';
import { marketingUrl } from '@/lib/tenant';
import { PlanPorPreguntas, type PlanDeLaWeb } from '@/components/landing-planes';
import type { PlanAlta } from '@/lib/alta';

const TITULO = 'Planes y precios — Leogin';
const DESCRIPCION = 'Menú digital gratis para siempre, con planes de pedidos en línea a precio fijo — sin cobro por tus ventas.';

/* Canonical y tarjeta propias: sin ellas, compartir /planes por WhatsApp
   no tenía vista previa (auditoría de lanzamiento 2026-11-23, WEB-06). */
export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  alternates: { canonical: marketingUrl('/planes') },
  openGraph: {
    title: TITULO, description: DESCRIPCION, url: marketingUrl('/planes'),
    siteName: 'Leogin', locale: 'es_GT', type: 'website',
    images: imagenesWeb('planes', 'Leogin: precio fijo, nunca un % de tus ventas').og,
  },
  twitter: { ...imagenesWeb('planes', 'Leogin: precio fijo, nunca un % de tus ventas').twitter, title: TITULO, description: DESCRIPCION },
};

// Los precios pueden cambiar desde /super/configuracion: la página se
// regenera sola (ISR) y además savePricingSettings la revalida al guardar.
export const revalidate = 600;



type FilaComparativa = {
  key: string;
  label: string;
  nota?: string;
  valor: (code: PlanCode, pricing: PlanPricing) => boolean | number | string;
};

type GrupoComparativa = {
  titulo: string;
  filas: FilaComparativa[];
};

const GRUPOS_COMPARATIVA: GrupoComparativa[] = [
  {
    titulo: 'Carta, marca y pedidos',
    filas: [
      { key: 'orderScope', label: 'Modalidades de pedido', valor: (c, p) => planPresentation({ plan: c, pricing: p }).orderScope },
      { key: 'productsLabel', label: 'Platillos activos', valor: (c, p) => planPresentation({ plan: c, pricing: p }).productsLabel },
      { key: 'policy', label: 'Límite de pedidos', valor: (c, p) => planPresentation({ plan: c, pricing: p }).policy },
      { key: 'catalogue', label: 'Menú digital QR, 8 diseños y Vitrina', nota: 'Tu logo, paleta de colores y modo Vitrina por ediciones.', valor: () => true },
      { key: 'importar', label: 'Importar carta con foto, PDF o Excel', nota: 'Sube tu menú actual sin escribir cada platillo a mano.', valor: () => true },
      { key: 'atrae', label: 'Atrae clientes', nota: 'Imágenes listas para estados, cartel QR y tarjetitas para bolsa.', valor: () => true },
      { key: 'orders', label: 'Pedidos en línea y seguimiento en vivo', nota: 'Zonas de reparto con tarifa y estado en tiempo real.', valor: (c) => PLANS[c].hasOrders },
      { key: 'encargos', label: 'Encargos con galería y cupo', nota: 'Recibe solicitudes, cotiza y confirma pedidos especiales.', valor: (c) => PLANS[c].hasOrders },
      { key: 'realtime', label: 'Alertas de pedidos en tiempo real', valor: (c) => PLANS[c].hasRealtime },
    ],
  },
  {
    titulo: 'Fidelidad y crecimiento',
    filas: [
      { key: 'cupones', label: 'Cupones y descuentos', nota: 'Códigos de porcentaje o monto fijo con vigencia.', valor: (c) => isModuleIncluded(c, 'cupones') },
      { key: 'advanced-coupons', label: 'Reglas avanzadas de cupón', nota: 'Compra mínima, límite de usos y fecha de inicio.', valor: (c) => PLANS[c].hasAdvancedCoupons },
      { key: 'loyalty', label: 'Lealtad: puntos y catálogo de premios', nota: 'Tus clientes acumulan puntos desde el navegador, sin bajar app.', valor: (c) => isModuleIncluded(c, 'loyalty') },
      { key: 'te-extranamos', label: '«Te extrañamos» (+30 días sin pedir)', nota: 'Recupera clientes con puntos enviándoles su saldo real.', valor: (c) => isModuleIncluded(c, 'loyalty') },
      { key: 'encuestas', label: 'Encuestas 1–5★ y reseñas Google', nota: 'Aviso inmediato al dueño si alguien califica con 1 o 2 estrellas.', valor: (c) => isModuleIncluded(c, 'encuestas') },
    ],
  },
  {
    titulo: 'Salón, cocina e impresión',
    filas: [
      { key: 'kitchen', label: 'Pantalla de cocina en vivo', nota: 'Nuevo, en cocina y listo desde celular, tablet o PC.', valor: (c) => PLANS[c].hasOrders },
      { key: 'escritorio', label: 'Leogin Escritorio y respaldo sin internet', nota: 'App para Windows con modo cocina y operación en red local.', valor: (c) => PLANS[c].hasOrders },
      { key: 'printing', label: 'Impresión automática (1 impresora)', nota: 'Comandas y recibos con la PC del local.', valor: (c) => PLANS[c].hasPrinting },
      { key: 'print-stations', label: 'Una impresora por estación', nota: 'Cocina, barra y caja por separado.', valor: (c) => PLANS[c].hasPrintStations },
      { key: 'waiter', label: 'Panel de mesero y plano de mesas', valor: (c) => PLANS[c].hasWaiterPanel },
      { key: 'llamada_mesero', label: 'Llamar al mesero desde el QR', valor: (c) => isModuleIncluded(c, 'llamada_mesero') },
      { key: 'reservaciones', label: 'Reservaciones en línea', valor: (c) => isModuleIncluded(c, 'reservaciones') },
      { key: 'lista_espera', label: 'Lista de espera digital', valor: (c) => isModuleIncluded(c, 'lista_espera') },
    ],
  },
  {
    titulo: 'Control, costos y equipo',
    filas: [
      { key: 'users', label: 'Usuarios del panel', valor: (c) => PLANS[c].users },
      { key: 'sales-summary', label: 'Resumen de ventas', valor: (c) => PLANS[c].hasOrders },
      { key: 'finance', label: 'Reportes financieros y corte de caja', valor: (c) => PLANS[c].hasFinance },
      { key: 'inventory', label: 'Inventario de platillos', valor: (c) => PLANS[c].hasProductInventory },
      { key: 'recetas', label: 'Recetas, ingredientes y costo por platillo', valor: (c) => isModuleIncluded(c, 'recetas') },
      { key: 'analytics', label: 'Analítica avanzada', nota: 'Horas pico, platillos más vendidos y ticket promedio.', valor: (c) => PLANS[c].hasAnalytics },
      { key: 'staff', label: 'Personal con roles y permisos por trabajo', valor: (c) => PLANS[c].hasAnalytics },
    ],
  },
];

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
      a: 'Cada plan ya trae definido lo suyo — no hay funciones sueltas que comprar aparte. Si solo quieres tu carta digital con QR, Básico es gratis para siempre. Si recibes pedidos para llevar, a domicilio o en mostrador y necesitas cocina, caja y reportes, elige Estándar. Si atiendes en mesas con meseros o necesitas reservaciones, lealtad y encuestas, elige Premium.',
    },
    {
      q: '¿Cuál es la diferencia entre los planes?',
      a: planComparisonCopy(pricing),
    },
    {
      q: '¿Cómo funciona Multisucursal / Franquicias?',
      a: 'Cada sucursal paga su propio plan completo según lo que necesita. El grupo paga además ' + `Q${pricing.groupPanelFee}/mes` + ' por el panel consolidado que muestra todas las sucursales juntas.',
    },
    {
      q: '¿Hay periodo de prueba?',
      a: pricing.trialDays > 0
        ? `El plan Básico es gratis para siempre, sin necesidad de probarlo. Estándar y Premium tienen ${pricing.trialDays} días de prueba gratis, sin tarjeta — tu carta vuelve a Básico al vencer. Para seguir en tu plan, confirma expresamente la mensualidad antes de esa fecha.`
        : 'El plan Básico es gratis para siempre: con él ya tienes tu menú digital con QR y puedes conocer Leogin sin pagar. Los planes con pedidos se cobran desde que los activas, sin contrato: puedes cancelar cuando quieras.',
    },
    /* Cómo se paga (auditoría 28-nov, PLAN-03). TODO(leonardo): si se elige
       un proveedor de cobro con tarjeta, cambiar esta respuesta. El pago
       anual es una decisión pendiente (§6.4 de la auditoría). */
    {
      q: '¿Cómo pago mi plan?',
      a: 'Cada mes, por transferencia o depósito bancario. En tu panel, en Mi suscripción, ves la cuenta, tu código de pago y subes la foto del comprobante; lo revisamos y queda pagado. No necesitas tarjeta.',
    },
  ];
}

/* Todos los puntos por plan para «¿qué plan te conviene?» (sin recortar a 2). */
function planesDeLaWeb(pricing: PlanPricing): PlanDeLaWeb[] {
  return PUBLIC_PLANS.map((code) => {
    const gratis = pricing.prices[code] === 0;
    const puntos = planPresentation({ plan: code, pricing }).points;
    return {
      code: code as PlanAlta,
      nombre: PLANS[code].name,
      precio: gratis ? 'Gratis' : planPriceQ(pricing, code),
      gratis,
      resumen: puntos.filter((p) => p.positive).map((p) => p.text).join(' · '),
      puntos,
    };
  });
}

function fmtQ(n: number) {
  return fmtMoney(n, 'GTQ', 0);
}

/**
 * Celda de la comparativa de planes.
 *
 * Los iconos de Icon salen con aria-hidden, así que una celda de sí/no era
 * literalmente una celda VACÍA para un lector de pantalla: la tabla que decide
 * la compra no se podía leer. El texto oculto le da a cada celda su valor real
 * sin cambiar nada de lo que se ve.
 */
function PlanFeatureRow({ value }: { value: boolean | number | string }) {
  if (typeof value === 'boolean') {
    return (
      <>
        {/* `display: block` + margen automático: el icono es un bloque y
            `text-align: center` de la celda no lo centraba, así que las ✓/✗
            no caían bajo su plan (auditoría 2026-10-02, WEB-04). */}
        {value
          ? <Icon name="check" size={16} style={{ color: 'var(--c-ok)', display: 'block', margin: '0 auto' }} />
          : <Icon name="x" size={16} style={{ color: 'var(--u-text-4)', display: 'block', margin: '0 auto' }} />}
        <span className="sr-only">{value ? 'Incluido' : 'No incluido'}</span>
      </>
    );
  }
  if (value === 'unlimited') {
    return (
      <span style={{ fontSize: 13, color: 'var(--u-text-2)', fontWeight: 600 }}>Ilimitados</span>
    );
  }
  return <span style={{ fontSize: 13, color: 'var(--u-text-2)', fontWeight: 600 }}>{String(value)}</span>;
}

export default async function PlanesPage() {
  const pricing = await getEffectivePlanPricing();
  const FAQS = buildFaqs(pricing);
  return (
    <div style={{ width: '100%', minHeight: '100svh' }}>
      <SiteHeader />

      {/* Sin <main> la página entera quedaba fuera de una región principal y
          el salto al contenido no tenía destino (WEB-UX-09). */}
      <main id="contenido" tabIndex={-1}>
      {/* Hero */}
      <section className="lp-shell" style={{ textAlign: 'center', padding: 'clamp(48px, 7vw, 88px) 20px clamp(36px, 5vw, 56px)' }}>
        <div className="lp-eyebrow">Planes y precios</div>
        <h1 className="lp-h1" style={{ fontSize: 'clamp(32px, 5.2vw, 54px)', marginTop: 16, maxWidth: 760, marginInline: 'auto' }}>
          Precio fijo. <span style={{ color: 'var(--brand-accent-ink)' }}>Nunca</span> un % de tus ventas
        </h1>
        <p className="lp-lead" style={{ margin: '18px auto 0', maxWidth: 600 }}>
          Eliges plan por cómo trabajas, no por cuánto vendes: sin comisión por pedido y sin cobros sorpresa.
        </p>
      </section>

      {/* ¿Qué plan te conviene? (V.3, línea N 2026-11-18): la pregunta marca
          el plan y los cuatro caben en una tarjeta con el precio en una
          línea. Antes eran cuatro tarjetas largas que había que leer enteras. */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '0 18px 24px' }}>
        <PlanPorPreguntas planes={planesDeLaWeb(pricing)} origen="planes" trialDays={pricing.trialDays} contacto={{ href: contactHref('Hola, tengo dudas sobre qué plan de Leogin me conviene'), via: CONTACT_VIA }} />
      </section>

      {/* Nota de uso justo */}
      <section style={{ maxWidth: 760, margin: '0 auto', padding: '0 18px 52px' }}>
        <div className="lp-card-quiet" style={{ padding: '18px 22px' }}>
          <p style={{ fontSize: 13.5, color: 'var(--u-text-3)', lineHeight: 1.6, margin: 0 }}>
            <strong style={{ color: 'var(--u-text-2)' }}>Sin cobro por ventas:</strong>{' '}
            ningún plan cobra comisión ni un porcentaje de lo que facturas. Estándar y Premium no tienen tope de pedidos: pagas el mismo precio fijo tanto en temporada baja como en tu mejor mes.
          </p>
        </div>
      </section>

      {/* Lo que incluye Premium — visible de inmediato, encabezando con Fidelidad */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '0 18px 44px' }}>
        <SectionHead
          eyebrow="Fidelidad, salón y control total"
          title="Lo que solo trae Premium"
          lead="Además de todo Estándar, Premium incluye el sistema de puntos para que tus clientes vuelvan solos y herramientas completas para salón y costos."
        />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 14, marginTop: 22 }}>
          {[
            ...ACTIVATABLE_MODULES
              .filter((m) => INCLUDED_MODULES.PREMIUM.includes(m.key) && !INCLUDED_MODULES.ESTANDAR.includes(m.key))
              .sort((a, b) => (a.key === 'loyalty' ? -1 : b.key === 'loyalty' ? 1 : 0)),
            ...(PLANS.PREMIUM.hasAdvancedCoupons && !PLANS.ESTANDAR.hasAdvancedCoupons
              ? [{ key: 'cupones-avanzados', icon: 'percent', label: 'Reglas avanzadas de cupón', description: 'Compra mínima, límite de usos y fecha de inicio para tus cupones.', badge: undefined as 'POPULAR' | 'NUEVO' | undefined }]
              : []),
          ].map((m) => (
            <div
              key={m.key}
              className="lp-card lp-card-lift"
              style={{
                borderRadius: 18, padding: '18px 18px', display: 'flex', flexDirection: 'column', gap: 8,
                border: m.key === 'loyalty' ? '1.5px solid var(--brand-accent)' : undefined,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 9 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                  <Icon name={m.icon} size={17} style={{ color: 'var(--brand-accent-ink)' }} />
                  <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--u-text)' }}>{m.label}</span>
                </div>
                {m.key === 'loyalty' && (
                  <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', padding: '3px 8px', borderRadius: 999, background: 'color-mix(in srgb, var(--brand-accent) 14%, var(--lp-card))', color: 'var(--brand-accent-ink)' }}>
                    Popular
                  </span>
                )}
              </div>
              <p style={{ fontSize: 12.5, color: 'var(--u-text-3)', lineHeight: 1.5, margin: 0 }}>
                {m.key === 'loyalty'
                  ? 'Tus clientes acumulan puntos con cada pedido sin bajar app, canjean premios de tu catálogo y «Te extrañamos» te ayuda a recuperar a quienes llevan +30 días sin pedir.'
                  : m.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Tabla de comparación completa — siempre abierta y agrupada en 4 bloques */}
      <section id="comparativa" style={{ maxWidth: 1100, margin: '0 auto', padding: '0 18px 64px', scrollMarginTop: 84 }}>
        <SectionHead
          eyebrow="Lado a lado"
          title="Comparativa completa de los tres planes"
          lead="Todo ordenado por área para que veas exactamente qué incluye cada plan desde el primer vistazo."
        />
        <p className="lp-cmp-hint" style={{ fontSize: 12, color: 'var(--u-text-4)', margin: '10px 0 0' }}>
          Desliza la tabla hacia los lados para comparar los tres planes →
        </p>
        <div style={{ height: 14 }} />
        <div className="lp-card lp-comparativa" style={{ overflowX: 'auto' }} tabIndex={0} role="region" aria-label="Comparativa de los tres planes">
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13.5, minWidth: 580 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--u-hair)' }}>
                <th scope="col" style={{ padding: '14px 16px', textAlign: 'left', fontSize: 11, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'var(--u-text-4)' }}>Función</th>
                {PUBLIC_PLANS.map((code) => {
                  const p = PLANS[code];
                  return (
                    <th key={code} scope="col" style={{ padding: '14px 8px', textAlign: 'center', fontSize: 13.5, fontWeight: 800, color: 'var(--u-text)', whiteSpace: 'nowrap' }}>
                      {p.name}
                      <span style={{ display: 'block', marginTop: 2, fontSize: 12, fontWeight: 700, color: PLAN_ACCENT_INK[code], fontVariantNumeric: 'tabular-nums' }}>
                        {planPriceLabel(pricing, code)}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            {GRUPOS_COMPARATIVA.map((grupo) => (
              <tbody key={grupo.titulo}>
                <tr style={{ borderTop: '1px solid var(--u-hair)', borderBottom: '1px solid var(--u-hair)', background: 'color-mix(in srgb, var(--brand-accent) 7%, var(--lp-card))' }}>
                  <td
                    colSpan={PUBLIC_PLANS.length + 1}
                    style={{
                      padding: '10px 16px', textAlign: 'left', fontSize: 11.5, fontWeight: 800,
                      letterSpacing: '0.07em', textTransform: 'uppercase', color: 'var(--brand-accent-ink)',
                      background: 'color-mix(in srgb, var(--brand-accent) 7%, var(--lp-card))',
                    }}
                  >
                    {grupo.titulo}
                  </td>
                </tr>
                {grupo.filas.map((fila, i) => (
                  <tr
                    key={fila.key}
                    style={{
                      borderBottom: i < grupo.filas.length - 1 ? '1px solid var(--u-hair)' : 'none',
                      background: i % 2 === 0 ? 'color-mix(in srgb, var(--u-text) 2%, transparent)' : 'transparent',
                    }}
                  >
                    <th
                      scope="row"
                      style={{
                        padding: '11px 16px', fontSize: 13, fontWeight: 600, textAlign: 'left',
                        color: 'var(--u-text-2)',
                        background: i % 2 === 0 ? 'color-mix(in srgb, var(--u-text) 2%, var(--lp-card))' : 'var(--lp-card)',
                      }}
                    >
                      {fila.label}
                      {fila.nota && (
                        <span style={{ display: 'block', fontSize: 11.5, fontWeight: 400, color: 'var(--u-text-4)', marginTop: 2, lineHeight: 1.4 }}>
                          {fila.nota}
                        </span>
                      )}
                    </th>
                    {PUBLIC_PLANS.map((code) => (
                      <td key={code} style={{ padding: '11px 8px', textAlign: 'center' }}>
                        <PlanFeatureRow value={fila.valor(code, pricing)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ))}
          </table>
        </div>
      </section>

      {/* Franquicias / multisucursal */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '0 18px 64px' }}>
        <SectionHead
          eyebrow="Grupos y franquicias"
          title="Varias sucursales, un solo panel"
          lead="Cada sucursal elige el plan que necesita y paga el suyo. El panel de grupo, para verlas todas juntas, se cobra una sola vez por grupo."
        />
        <p style={{ fontSize: 12.5, color: 'var(--u-text-4)', marginTop: 14, lineHeight: 1.6 }}>
          Con tu cuenta ya ves cada restaurante por separado y entras a su panel sin pagar nada extra. El panel
          de grupo agrega las ventas de todas tus sucursales en un solo reporte por{' '}
          {fmtQ(pricing.groupPanelFee)}/mes, una sola vez por grupo, sin importar cuántas sucursales tengas.
          Por ejemplo, una sucursal en Estándar ({fmtQ(pricing.prices.ESTANDAR)}) y otra en Premium
          ({fmtQ(pricing.prices.PREMIUM)}) con panel de grupo pagan{' '}
          {fmtQ(pricing.prices.ESTANDAR + pricing.prices.PREMIUM + pricing.groupPanelFee)} al mes.
          Para grupos grandes, escríbenos: armamos un plan a medida.
        </p>
        <a
          href={contactHref('Hola, quiero información sobre planes para mi grupo de restaurantes / franquicia')}
          target="_blank"
          rel="noopener noreferrer"
          className="lp-btn lp-btn-soft"
          style={{ marginTop: 18 }}
        >
          <Icon name="sparkle" size={14} />
          Hablar con ventas sobre mi franquicia
        </a>
      </section>

      {/* FAQ */}
      <section style={{ maxWidth: 760, margin: '0 auto', padding: '0 18px 72px' }}>
        <SectionHead eyebrow="Dudas" title="Preguntas frecuentes" />
        <div style={{ marginTop: 20 }}>
          {FAQS.map((faq, i) => (
            <details key={faq.q} className="lp-faq" open={i === 0}>
              <summary>
                {faq.q}
                <Icon name="chevronDown" size={18} className="lp-faq-mark" />
              </summary>
              <p className="lp-body lp-faq-body">{faq.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* CTA Final */}
      <section style={{ maxWidth: 600, margin: '0 auto', padding: '0 18px 80px', textAlign: 'center' }}>
        <div className="lp-card" style={{ padding: 'clamp(34px, 5vw, 48px) 28px', boxShadow: 'var(--lp-shadow-md)' }}>
          <h2 className="lp-h2" style={{ fontSize: 'clamp(24px, 3.2vw, 32px)' }}>
            ¿Listo para modernizar tu restaurante?
          </h2>
          <p className="lp-lead" style={{ fontSize: 15.5, margin: '14px auto 26px', maxWidth: 440 }}>
            {pricing.trialDays > 0
              ? `Empieza con ${pricing.trialDays} días gratis. Sin tarjeta, sin compromiso, y tu menú queda en vivo el mismo día.`
              : 'Empieza con tu menú digital gratis. Sin contrato, y tu restaurante queda en vivo el mismo día.'}
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
            <Link href="/registro" {...conEvento('lp-btn lp-btn-primary', EVENTOS.clicCrear, 'planes abajo')}>
              Crear mi restaurante gratis
            </Link>
            <a
              href={contactHref('Hola, quiero una demo de Leogin para mi restaurante')}
              target="_blank" rel="noopener noreferrer"
              className="lp-btn lp-btn-soft"
            >
              <Icon name={CONTACT_ICON} size={16} /> Hablar con ventas
            </a>
          </div>
        </div>
      </section>
      </main>

      <SiteFooter />
    </div>
  );
}
