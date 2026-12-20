import type { Metadata } from 'next';
import Link from 'next/link';
import { imagenesWeb } from '@/lib/og-web';
import { Icon } from '@/components/icons';
import { Leo } from '@/components/leo';
import { conEvento, EVENTOS } from '@/lib/analytics';
import { SiteFooter, contactHref, CONTACT_ICON, CONTACT_VIA } from '@/components/site-chrome';
import { Cabecera } from '@/components/propuesta/cabecera';
import { ElegirPlan, type PlanFila } from '@/components/propuesta/elegir-plan';
import {
  PLANS,
  PUBLIC_PLANS,
  INCLUDED_MODULES,
  planPriceLabel,
  planPriceQ,
  PLAN_ACCENT_INK,
  planPresentation,
  planGrowthCopy,
  planComparisonCopy,
  isModuleIncluded,
} from '@/lib/plans';
import type { PlanCode, PlanPricing } from '@/lib/plans';
import { ACTIVATABLE_MODULES } from '@/lib/modules';
import { getEffectivePlanPricing } from '@/lib/db/billing';
import { fmtMoney } from '@/lib/money';
import { marketingUrl, subdomainUrl, DEMO_SLUG } from '@/lib/tenant';
import type { PlanAlta } from '@/lib/alta';
import '@/components/propuesta/propuesta.css';

const TITULO = 'Planes y precios — Leogin';
const DESCRIPCION = 'Menú digital gratis para siempre, con planes de pedidos en línea a precio fijo — sin cobro por tus ventas.';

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
      { key: 'atrae', label: 'Atrae clientes', nota: 'Difunde tu carta en redes, carteles y tarjetas. Si activas pedidos o puntos, incluye esos mensajes.', valor: () => true },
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
      { key: 'recetas', label: 'Recetas, costos y lista de compras', nota: 'Calcula el costo por platillo y actualiza existencias al guardar lo comprado.', valor: (c) => isModuleIncluded(c, 'recetas') },
      { key: 'analytics', label: 'Analítica avanzada', nota: 'Horas pico, platillos más vendidos y ticket promedio.', valor: (c) => PLANS[c].hasAnalytics },
      { key: 'staff', label: 'Personal con roles y permisos por trabajo', valor: (c) => PLANS[c].hasAnalytics },
    ],
  },
];

const ESCALON_PLAN: Record<PlanAlta, string> = {
  BASICO: 'Para publicar tu menú hoy',
  ESTANDAR: 'Todo Básico + pedidos, cocina y caja',
  PREMIUM: 'Todo Estándar + mesas y fidelidad',
};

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
      a: 'Cada sucursal elige y paga solo el plan que necesita. Desde Mi cuenta entras a cada local y ves todas tus sucursales juntas en el panel consolidado sin ningún cobro extra.',
    },
    {
      q: '¿Hay periodo de prueba?',
      a: pricing.trialDays > 0
        ? `El plan Básico es gratis para siempre, sin necesidad de probarlo. Estándar y Premium tienen ${pricing.trialDays} días de prueba gratis, sin tarjeta — tu carta vuelve a Básico al vencer. Para seguir en tu plan, confirma expresamente la mensualidad antes de esa fecha.`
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
    const puntos = planPresentation({ plan: code, pricing }).points;
    const planCode = code as PlanAlta;
    return {
      code: planCode,
      nombre: PLANS[code].name,
      precio: gratis ? 'Gratis' : planPriceQ(pricing, code),
      gratis,
      escalon: ESCALON_PLAN[planCode],
      puntos,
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
        {value
          ? <Icon name="check" size={16} className="pr-cmp-ok" />
          : <Icon name="x" size={16} className="pr-cmp-no" />}
        <span className="sr-only">{value ? 'Incluido' : 'No incluido'}</span>
      </>
    );
  }
  if (value === 'unlimited') {
    return <span className="pr-cmp-val">Ilimitados</span>;
  }
  return <span className="pr-cmp-val">{String(value)}</span>;
}

export default async function PlanesPage() {
  const pricing = await getEffectivePlanPricing();
  const demoUrl = subdomainUrl(DEMO_SLUG);
  const FAQS = buildFaqs(pricing);
  const ejemploTotal = pricing.prices.ESTANDAR + pricing.prices.PREMIUM;

  return (
    <div className="pr">
      <Cabecera
        demoUrl={demoUrl}
        contacto={contactHref('Hola, tengo dudas sobre qué plan de Leogin me conviene')}
        rutaActual="planes"
      />

      <main id="contenido" tabIndex={-1}>
        {/* ── Hero + selector + las 3 tarjetas de plan ───────── */}
        <section className="pr-planes-hero">
          <div className="pr-in">
            <div className="pr-planes-cab">
              <p className="pr-etiqueta">Planes y precios</p>
              <h1 className="pr-h1 pr-planes-h1">
                Precio fijo. <em>Nunca</em> un % de tus ventas.
              </h1>
              <p className="pr-lead">
                Eliges plan por cómo trabajas, no por cuánto vendes: sin comisión por pedido y sin cobros sorpresa.
              </p>
            </div>

            <ElegirPlan
              planes={planesDeLaWeb(pricing)}
              trialDays={pricing.trialDays}
              contacto={{
                href: contactHref('Hola, tengo dudas sobre qué plan de Leogin me conviene'),
                via: CONTACT_VIA,
              }}
            />

            <p className="pr-planes-nota">
              <b>Sin cobro por ventas:</b> ningún plan cobra comisión ni un porcentaje de lo que facturas. Estándar y
              Premium no tienen tope de pedidos: pagas el mismo precio fijo tanto en temporada baja como en tu mejor mes.
            </p>
          </div>
        </section>

        {/* ── Lo que solo trae Premium (tinta oscura + plato coral) */}
        <section className="pr-sec pr-prem-sec" aria-labelledby="prem-titulo">
          <div className="pr-prem-plato" aria-hidden />
          <div className="pr-in">
            <div className="pr-prem-cab">
              <p className="pr-etiqueta pr-etiqueta-claro">Fidelidad, salón y control total</p>
              <h2 id="prem-titulo" className="pr-h2 pr-h2-claro">
                Lo que solo trae <span className="pr-vid-acento">Premium.</span>
              </h2>
              <p className="pr-lead pr-lead-claro">
                Además de todo Estándar, Premium suma el sistema de puntos para que tus clientes vuelvan solos y
                herramientas completas para salón, reservas y costos.
              </p>
            </div>

            <ul className="pr-prem-grid">
              {[
                ...ACTIVATABLE_MODULES
                  .filter((m) => INCLUDED_MODULES.PREMIUM.includes(m.key) && !INCLUDED_MODULES.ESTANDAR.includes(m.key))
                  .sort((a, b) => (a.key === 'loyalty' ? -1 : b.key === 'loyalty' ? 1 : 0)),
                ...(PLANS.PREMIUM.hasAdvancedCoupons && !PLANS.ESTANDAR.hasAdvancedCoupons
                  ? [{ key: 'cupones-avanzados', icon: 'percent', label: 'Reglas avanzadas de cupón', description: 'Compra mínima, límite de usos y fecha de inicio para tus cupones.' }]
                  : []),
              ].map((m) => (
                <li key={m.key} className={`pr-prem-card${m.key === 'loyalty' ? ' pr-prem-card-top' : ''}`}>
                  <div className="pr-prem-head">
                    <div className="pr-prem-tit">
                      <Icon name={m.icon} size={18} />
                      <h3>{m.label}</h3>
                    </div>
                    {m.key === 'loyalty' && <span className="pr-prem-badge">Popular</span>}
                  </div>
                  <p>
                    {m.key === 'loyalty'
                      ? 'Tus clientes acumulan puntos con cada pedido sin bajar app, canjean premios de tu catálogo y «Te extrañamos» te ayuda a recuperar a quienes llevan +30 días sin pedir.'
                      : m.description}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Comparativa completa abierta y agrupada ────────── */}
        <section id="comparativa" className="pr-sec pr-planes-cmp" aria-labelledby="cmp-titulo">
          <div className="pr-in">
            <p className="pr-etiqueta">Lado a lado</p>
            <h2 id="cmp-titulo" className="pr-h2">
              Comparativa completa de los tres planes.
            </h2>
            <p className="pr-lead pr-quees-lead">
              Todo ordenado por área para que veas exactamente qué incluye cada plan desde el primer vistazo.
            </p>
            <p className="pr-cmp-hint">Desliza la tabla hacia los lados para comparar los tres planes →</p>

            <div className="pr-cmp-wrap" tabIndex={0} role="region" aria-label="Comparativa de los tres planes">
              <table className="pr-cmp-table">
                <thead>
                  <tr>
                    <th scope="col">Función</th>
                    {PUBLIC_PLANS.map((code) => {
                      const p = PLANS[code];
                      return (
                        <th key={code} scope="col">
                          {p.name}
                          <span className="pr-cmp-precio" style={{ color: PLAN_ACCENT_INK[code] }}>
                            {planPriceLabel(pricing, code)}
                          </span>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                {GRUPOS_COMPARATIVA.map((grupo) => (
                  <tbody key={grupo.titulo}>
                    <tr className="pr-cmp-grp">
                      <td colSpan={PUBLIC_PLANS.length + 1}>{grupo.titulo}</td>
                    </tr>
                    {grupo.filas.map((fila) => (
                      <tr key={fila.key} className="pr-cmp-row">
                        <th scope="row">
                          {fila.label}
                          {fila.nota && <span className="pr-cmp-nota">{fila.nota}</span>}
                        </th>
                        {PUBLIC_PLANS.map((code) => (
                          <td key={code}>
                            <PlanFeatureRow value={fila.valor(code, pricing)} />
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                ))}
              </table>
            </div>
          </div>
        </section>

        {/* ── Grupos y franquicias ───────────────────────────── */}
        <section className="pr-sec pr-grupo-sec" aria-labelledby="grupo-titulo">
          <div className="pr-in pr-grupo-grid">
            <div className="pr-grupo-copy">
              <p className="pr-etiqueta">Grupos y franquicias</p>
              <h2 id="grupo-titulo" className="pr-h2">
                Varias sucursales, un solo panel.
              </h2>
              <p className="pr-lead">
                Cada sucursal elige y paga solo el plan que necesita. Con tu cuenta entras a cada local y ves todas
                tus sucursales juntas en el panel consolidado, sin ningún cobro extra por grupo.
              </p>
              <a
                href={contactHref('Hola, quiero información sobre planes para mi grupo de restaurantes / franquicia')}
                target="_blank"
                rel="noopener noreferrer"
                className="pr-btn pr-btn-linea"
              >
                <Icon name="sparkle" size={16} />
                Hablar con ventas sobre mi franquicia
              </a>
            </div>

            <div className="pr-grupo-ticket" aria-label="Ejemplo de cuenta para un grupo de dos sucursales">
              <p className="pr-grupo-ticket-cab">
                <span>Ejemplo de grupo</span>
                <span>2 locales</span>
              </p>
              <ul>
                <li><span>Sucursal 1 · Estándar</span><i aria-hidden /><b>{fmtQ(pricing.prices.ESTANDAR)}</b></li>
                <li><span>Sucursal 2 · Premium</span><i aria-hidden /><b>{fmtQ(pricing.prices.PREMIUM)}</b></li>
                <li><span>Panel consolidado de grupo</span><i aria-hidden /><b>Incluido</b></li>
              </ul>
              <p className="pr-grupo-ticket-tot">
                <span>Total mensual</span>
                <b>{fmtQ(ejemploTotal)}</b>
              </p>
            </div>
          </div>
        </section>

        {/* ── Preguntas frecuentes (mismo acordeón .pr-det) ──── */}
        <section className="pr-sec pr-planes-faq" aria-labelledby="planes-faq-titulo">
          <div className="pr-in pr-planes-faq-in">
            <p className="pr-etiqueta">Dudas</p>
            <h2 id="planes-faq-titulo" className="pr-h2">Preguntas frecuentes.</h2>
            <div className="pr-planes-faq-lista">
              {FAQS.map((faq, i) => (
                <details key={faq.q} className="pr-det" open={i === 0}>
                  <summary>
                    <span>{faq.q}</span>
                    <span className="pr-det-mas" aria-hidden><i /><i /></span>
                  </summary>
                  <div className="pr-det-cuerpo"><p>{faq.a}</p></div>
                </details>
              ))}
            </div>
          </div>
        </section>

        {/* ── Cierre con Leo (exactamente igual que la portada) ─ */}
        <section className="pr-cierre">
          <div className="pr-in">
            <div className="pr-cierre-banda">
              <div className="pr-cierre-plato" aria-hidden />
              <div className="pr-cierre-leo" aria-hidden><Leo id="pr-planes-leo-cierre" /></div>
              <div className="pr-cierre-texto">
                <h2 className="pr-h2 pr-h2-claro">
                  ¿Listo para poner tu restaurante bajo control?
                </h2>
                <p className="pr-lead pr-lead-claro">
                  {pricing.trialDays > 0
                    ? `Empieza con ${pricing.trialDays} días gratis. Sin tarjeta, sin compromiso, y tu menú queda en vivo el mismo día.`
                    : 'Empieza con tu menú digital gratis para siempre. Sin contrato, y tu restaurante queda en vivo el mismo día.'}
                </p>
                <div className="pr-hero-ctas">
                  <Link href="/registro" {...conEvento('pr-btn pr-btn-coral pr-btn-lg', EVENTOS.clicCrear, 'planes abajo')}>
                    Crear mi restaurante gratis
                  </Link>
                  <a
                    href={contactHref('Hola, quiero una demo de Leogin para mi restaurante')}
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
