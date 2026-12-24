import type { Metadata } from 'next';
import Link from 'next/link';
import { imagenesWeb } from '@/lib/og-web';
import { Icon } from '@/components/icons';
import { Leo } from '@/components/leo';
import { conEvento, EVENTOS } from '@/lib/analytics';
import { SiteFooter, contactHref, CONTACT_ICON, CONTACT_VIA } from '@/components/site-chrome';
import { Cabecera } from '@/components/propuesta/cabecera';
import { ElegirPlan } from '@/components/propuesta/elegir-plan';
import {
  PLANS,
  PUBLIC_PLANS,
  INCLUDED_MODULES,
  planPriceLabel,
  planesDeLaWeb,
  PLAN_ACCENT_INK,
  planPresentation,
  planGrowthCopy,
  planComparisonCopy,
} from '@/lib/plans';
import type { PlanCode, PlanPricing } from '@/lib/plans';
import { planIncluye, type FuncionPlan } from '@/lib/planes-comparativa';
import { ACTIVATABLE_MODULES } from '@/lib/modules';
import { getEffectivePlanPricing } from '@/lib/db/billing';
import { modoRecurrente } from '@/lib/recurrente/cliente';
import { PREGUNTA_FEL } from '@/lib/ayuda/preguntas-publicas';
import { fmtMoney } from '@/lib/money';
import { marketingUrl, subdomainUrl, DEMO_SLUG } from '@/lib/tenant';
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

/** El ✓ de cada función sale del mismo sitio que las etiquetas de la landing. */
const incluye = (funcion: FuncionPlan) => (c: PlanCode) => planIncluye(c, funcion);

const GRUPOS_COMPARATIVA: GrupoComparativa[] = [
  {
    titulo: 'Carta, marca y pedidos',
    filas: [
      { key: 'orderScope', label: 'Modalidades de pedido', valor: (c, p) => planPresentation({ plan: c, pricing: p }).orderScope },
      { key: 'productsLabel', label: 'Platillos activos', valor: (c, p) => planPresentation({ plan: c, pricing: p }).productsLabel },
      { key: 'policy', label: 'Límite de pedidos', valor: (c, p) => planPresentation({ plan: c, pricing: p }).policy },
      { key: 'catalogue', label: 'Menú digital QR, 8 diseños y Vitrina', nota: 'Tu logo, paleta de colores y modo Vitrina por ediciones.', valor: incluye('catalogue') },
      { key: 'importar', label: 'Importar carta con foto, PDF o Excel', nota: 'Sube tu menú actual sin escribir cada platillo a mano.', valor: incluye('importar') },
      { key: 'atrae', label: 'Atrae clientes', nota: 'Difunde tu carta en redes, carteles y tarjetas. Si activas pedidos o puntos, incluye esos mensajes.', valor: incluye('atrae') },
      { key: 'orders', label: 'Pedidos en línea y seguimiento en vivo', nota: 'Zonas de reparto, pedidos programados, kiosco y seguimiento en tiempo real.', valor: incluye('orders') },
      { key: 'encargos', label: 'Encargos con galería y cupo', nota: 'La galería está en todos los planes. Con pedidos puedes recibir solicitudes, cotizar y confirmar encargos.', valor: incluye('encargos') },
      { key: 'realtime', label: 'Alertas de pedidos en tiempo real', valor: incluye('realtime') },
    ],
  },
  {
    titulo: 'Fidelidad y crecimiento',
    filas: [
      { key: 'cupones', label: 'Cupones y descuentos', nota: 'Códigos de porcentaje o monto fijo con vigencia.', valor: incluye('cupones') },
      { key: 'advanced-coupons', label: 'Reglas avanzadas de cupón', nota: 'Compra mínima, límite de usos y fecha de inicio.', valor: incluye('advanced-coupons') },
      { key: 'loyalty', label: 'Lealtad: puntos y catálogo de premios', nota: 'Tus clientes acumulan puntos desde el navegador, sin bajar app.', valor: incluye('loyalty') },
      { key: 'te-extranamos', label: '«Te extrañamos» (+30 días sin pedir)', nota: 'Recupera clientes con puntos enviándoles su saldo real.', valor: incluye('te-extranamos') },
      { key: 'encuestas', label: 'Encuestas 1–5★ y reseñas Google', nota: 'Aviso inmediato al dueño si alguien califica con 1 o 2 estrellas.', valor: incluye('encuestas') },
    ],
  },
  {
    titulo: 'Salón, cocina e impresión',
    filas: [
      { key: 'kitchen', label: 'Pantalla de cocina en vivo', nota: 'Nuevo, en cocina y listo desde celular, tablet o PC.', valor: incluye('kitchen') },
      { key: 'escritorio', label: 'Leogin Escritorio y respaldo sin internet', nota: 'App para Windows con modo cocina y operación en red local.', valor: incluye('escritorio') },
      { key: 'printing', label: 'Impresión automática (1 impresora)', nota: 'Comandas y recibos con la PC del local.', valor: incluye('printing') },
      { key: 'print-stations', label: 'Una impresora por estación', nota: 'Cocina, barra y caja por separado.', valor: incluye('print-stations') },
      { key: 'mesas', label: 'Mesas', valor: (c) => PLANS[c].mesas === 'unlimited' ? 'Ilimitadas' : PLANS[c].mesas || '—' },
      { key: 'waiter', label: 'Panel de mesero y plano de mesas', valor: incluye('waiter') },
      { key: 'llamada_mesero', label: 'Llamar al mesero desde el QR', valor: incluye('llamada_mesero') },
      { key: 'reservaciones', label: 'Reservaciones en línea', valor: incluye('reservaciones') },
      { key: 'lista_espera', label: 'Lista de espera digital', valor: incluye('lista_espera') },
    ],
  },
  {
    titulo: 'Control, costos y equipo',
    filas: [
      { key: 'users', label: 'Usuarios del panel', valor: (c) => PLANS[c].users },
      { key: 'sales-summary', label: 'Resumen de ventas', valor: incluye('sales-summary') },
      { key: 'finance', label: 'Reportes financieros y corte de caja', valor: incluye('finance') },
      { key: 'inventory', label: 'Inventario de platillos', valor: incluye('inventory') },
      { key: 'recetas', label: 'Recetas, costos y lista de compras', nota: 'Calcula el costo por platillo y actualiza existencias al guardar lo comprado.', valor: incluye('recetas') },
      { key: 'analytics', label: 'Analítica avanzada', nota: 'Horas pico, platillos más vendidos y ticket promedio.', valor: incluye('analytics') },
      { key: 'staff', label: 'Personal con roles y permisos por trabajo', valor: incluye('staff') },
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
      a: 'Gratis publica tu carta con QR. Emprendedor suma pedidos, caja e inventario. Estándar incorpora cocina, comandas y acceso para tus meseros. Premium añade control de compras y costos, lealtad, reservas y analítica avanzada.',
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
        ? `Los tres planes de pago tienen ${pricing.trialDays} días de prueba sin tarjeta. Tu carta vuelve al plan Gratis si la prueba vence sin confirmación. Para seguir en tu plan, confirma la mensualidad antes de esa fecha.`
        : 'El plan Gratis incluye tu menú digital con QR. Los planes de pago se cobran desde que los activas y puedes cancelar cuando quieras.',
    },
    {
      q: '¿Cómo pago mi plan?',
      a: modoRecurrente()
        ? 'Cada mes, con tarjeta o transferencia. En tu panel, en Mi suscripción, tocas Pagar y se confirma solo. No guardamos tu tarjeta ni te cobramos sin que lo hagas tú.'
        : 'Cada mes, por transferencia o depósito bancario. En tu panel, en Mi suscripción, ves la cuenta, tu código de pago y subes la foto del comprobante; lo revisamos y queda pagado. No necesitas tarjeta.',
    },
    { q: PREGUNTA_FEL.q, a: PREGUNTA_FEL.a },
  ];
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
              <b>Sin cobro por ventas:</b> ningún plan cobra comisión ni un porcentaje de lo que facturas. Los planes de pago no tienen tope de pedidos.
            </p>
          </div>
        </section>

        {/* ── Lo que solo trae Premium (tinta oscura + plato coral) */}
        <section className="pr-sec pr-prem-sec" aria-labelledby="prem-titulo">
          <div className="pr-prem-plato" aria-hidden />
          <div className="pr-in">
            <div className="pr-prem-cab">
              <p className="pr-etiqueta pr-etiqueta-claro">Fidelidad, reservas y control de costos</p>
              <h2 id="prem-titulo" className="pr-h2 pr-h2-claro">
                Lo que solo trae <span className="pr-vid-acento">Premium.</span>
              </h2>
              <p className="pr-lead pr-lead-claro">
                Además de todo Estándar, Premium suma puntos para que tus clientes vuelvan y herramientas para controlar compras, costos y reservaciones.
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
                      <h3>{m.key === 'recetas' ? 'Recetas, ingredientes y compras' : m.label}</h3>
                    </div>
                  </div>
                  <p>
                    {m.key === 'loyalty'
                      ? 'Tus clientes acumulan puntos con cada pedido sin bajar app, canjean premios de tu catálogo y «Te extrañamos» te ayuda a recuperar a quienes llevan +30 días sin pedir.'
                      : m.key === 'recetas' ? 'Calcula el costo por platillo, arma la lista de compras y actualiza tus existencias al registrar lo comprado.' : m.description}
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
              Comparativa completa de los cuatro planes.
            </h2>
            <p className="pr-lead pr-quees-lead">
              Todo ordenado por área para que veas exactamente qué incluye cada plan desde el primer vistazo.
            </p>
            <p className="pr-cmp-hint">Desliza la tabla hacia los lados para comparar los cuatro planes →</p>

            <div className="pr-cmp-wrap" tabIndex={0} role="region" aria-label="Comparativa de los cuatro planes">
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
                            {code === 'BASICO' ? 'Q0' : planPriceLabel(pricing, code)}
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
                      <tr key={fila.key} className="pr-cmp-row" data-funcion={fila.key}>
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
