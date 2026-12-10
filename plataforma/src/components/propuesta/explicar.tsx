import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { PLANS, primerPlanConPedidos } from '@/lib/plans';

/* Las tres secciones que explican Leogin con palabras de todos los días
   (nada de «KDS», «POS» ni «módulos»), pensadas para quien nunca usó un
   sistema para su restaurante:
     · QueEs    — qué es, cómo se trabaja hoy vs. con Leogin y cómo funciona
     · Incluye  — qué hace por ti, una tarjeta con dibujo por cosa
     · Empezar  — cómo se arranca y qué se necesita
   Son server components: sin JS de más. */

const K = (i: number) => ({ '--k': i }) as CSSProperties;

/* ── Qué es Leogin ─────────────────────────────────────────── */

const ANTES = [
  'El mesero anota en papel y le grita el pedido a la cocina.',
  'Se pierden comandas y se olvidan platillos.',
  'Al cerrar, cuentas billetes y adivinas cuánto vendiste.',
];
const CON = [
  'El pedido llega solo a la cocina, escrito y sin errores.',
  'Cada pedido tiene su estado: preparando, listo, entregado.',
  'Al cerrar, la caja cuadra y ves tus ventas del día.',
];

const PASOS: { n: string; titulo: string; texto: string; dibujo: ReactNode }[] = [
  {
    n: '1', titulo: 'Tu cliente escanea el QR',
    texto: 'Ve tu carta con fotos en su celular y pide. No descarga nada.',
    dibujo: (
      <svg viewBox="0 0 56 56" aria-hidden>
        <rect x="6" y="6" width="44" height="44" rx="6" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <g fill="currentColor"><rect x="13" y="13" width="9" height="9" rx="1.5" /><rect x="34" y="13" width="9" height="9" rx="1.5" /><rect x="13" y="34" width="9" height="9" rx="1.5" /><rect x="26" y="26" width="5" height="5" /><rect x="35" y="35" width="8" height="8" rx="1.5" /><rect x="26" y="14" width="4" height="4" /><rect x="14" y="26" width="4" height="4" /></g>
      </svg>
    ),
  },
  {
    n: '2', titulo: 'La cocina lo ve al instante',
    texto: 'El pedido aparece en una pantalla de la cocina: un celular, una tablet o una PC. Sin gritar ni papelitos.',
    dibujo: (
      <svg viewBox="0 0 56 56" aria-hidden>
        <rect x="6" y="10" width="44" height="30" rx="5" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <path d="M22 46h12M28 40v6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <g fill="currentColor"><rect x="12" y="16" width="14" height="6" rx="2" /><rect x="30" y="16" width="14" height="6" rx="2" opacity=".45" /><rect x="12" y="26" width="14" height="6" rx="2" opacity=".45" /></g>
      </svg>
    ),
  },
  {
    n: '3', titulo: 'Lo entregas y cobras',
    texto: 'Marcas el pedido como listo, lo entregas y cobras en efectivo, con tarjeta o por transferencia.',
    dibujo: (
      <svg viewBox="0 0 56 56" aria-hidden>
        <rect x="5" y="14" width="46" height="28" rx="5" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <circle cx="28" cy="28" r="7" fill="none" stroke="currentColor" strokeWidth="2.4" />
        <path d="M12 21v.01M44 35v.01" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    n: '4', titulo: 'Ves cuánto vendiste',
    texto: 'Al cerrar el día, la caja cuadra sola y tienes tus ventas a la vista. Sin cuadernos ni calculadora.',
    dibujo: (
      <svg viewBox="0 0 56 56" aria-hidden>
        <path d="M8 46h40" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        <g fill="currentColor"><rect x="11" y="30" width="7" height="14" rx="2" opacity=".45" /><rect x="22" y="22" width="7" height="22" rx="2" opacity=".6" /><rect x="33" y="26" width="7" height="18" rx="2" opacity=".8" /><rect x="44" y="12" width="6" height="32" rx="2" /></g>
      </svg>
    ),
  },
];

export function QueEs() {
  return (
    <section id="que-es" className="pr-sec pr-quees" aria-labelledby="quees-titulo">
      <div className="pr-in">
        <p className="pr-etiqueta">Qué es Leogin</p>
        <h2 id="quees-titulo" className="pr-h2" data-pr-titulo>
          <span><i>El sistema que</i></span>{' '}<span><i>ordena tu restaurante.</i></span>
        </h2>
        <p className="pr-lead pr-quees-lead">
          Sirve para tres cosas: que tus clientes pidan sin esperar, que tu cocina no pierda ningún pedido y que tú sepas
          cuánto vendiste. Se usa desde el celular, la tablet o la computadora que ya tienes.
        </p>

        <div className="pr-antes-con" data-pr-papeles>
          <div className="pr-ac pr-ac-antes" style={K(0)}>
            <p className="pr-ac-cab"><span>HOY, SIN SISTEMA</span></p>
            <ul>
              {ANTES.map((t) => (
                <li key={t}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden><path d="M6 6l12 12M18 6L6 18" /></svg>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div className="pr-ac pr-ac-con" style={K(1)}>
            <p className="pr-ac-cab"><span>CON LEOGIN</span></p>
            <ul>
              {CON.map((t) => (
                <li key={t}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                  {t}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <h3 className="pr-h3">Así funciona, en cuatro pasos</h3>
        <ol className="pr-cuatro" data-pr-papeles>
          {PASOS.map((p, i) => (
            <li key={p.n} style={K(i)}>
              <span className="pr-cuatro-dibujo">{p.dibujo}<b>{p.n}</b></span>
              <h4>{p.titulo}</h4>
              <p>{p.texto}</p>
            </li>
          ))}
        </ol>

        <p className="pr-necesitas">
          <b>¿Qué necesito?</b> Un celular, tablet o computadora con internet. Nada más. Si tienes una PC Windows en caja
          o quieres imprimir comandas y trabajar sin internet, instala{' '}
          <Link href="/descargas">Leogin Escritorio</Link>.
        </p>
      </div>
    </section>
  );
}

/* ── Qué incluye ───────────────────────────────────────────── */

type Tarjeta = { titulo: string; texto: string; plan: string; dibujo: ReactNode; href?: string; enlaceTexto?: string };

export function Incluye() {
  const planPedidos = PLANS[primerPlanConPedidos()].name;
  const tarjetas: Tarjeta[] = [
    {
      titulo: 'Carta con QR', plan: 'Gratis',
      texto: 'Tus platillos con foto y precio. Cambias un precio y cambia para todos al instante.',
      dibujo: (
        <div className="pr-d pr-d-qr">
          <svg viewBox="0 0 40 40" aria-hidden><g fill="currentColor"><rect x="3" y="3" width="11" height="11" rx="2" /><rect x="26" y="3" width="11" height="11" rx="2" /><rect x="3" y="26" width="11" height="11" rx="2" /><rect x="19" y="19" width="6" height="6" /><rect x="29" y="29" width="8" height="8" rx="2" /><rect x="19" y="4" width="4" height="4" /><rect x="5" y="19" width="4" height="4" /></g></svg>
          <span><i /><i /><i /></span>
        </div>
      ),
    },
    {
      titulo: 'Pedidos desde el celular', plan: planPedidos,
      texto: 'Tus clientes piden solos, sin esperar al mesero. Tú recibes el pedido ya escrito.',
      dibujo: (
        <div className="pr-d pr-d-cel">
          <span className="pr-d-fila"><i />Rincón Clásica<b>Q52</b></span>
          <span className="pr-d-fila"><i />Papas con Queso<b>Q35</b></span>
          <span className="pr-d-boton">Pedir · Q87</span>
        </div>
      ),
    },
    {
      titulo: 'Pantalla de cocina', plan: planPedidos,
      texto: 'Cada pedido llega ordenado a la cocina. Cuando está listo, se marca y se avisa.',
      dibujo: (
        <div className="pr-d pr-d-cocina">
          <span><em>NUEVO</em><i /><i /></span>
          <span><em>COCINA</em><i /></span>
          <span><em>LISTO</em><i className="ok" /></span>
        </div>
      ),
    },
    {
      titulo: 'Caja y cobros', plan: PLANS.ESTANDAR.name,
      texto: 'Efectivo, tarjeta o transferencia. Al cerrar el turno, la caja te dice si cuadra.',
      dibujo: (
        <div className="pr-d pr-d-caja">
          <b>Q1,240</b>
          <span><i>Efectivo</i><i>Tarjeta</i><i>Transf.</i></span>
        </div>
      ),
    },
    {
      titulo: 'Domicilio y para llevar', plan: planPedidos,
      texto: 'Tu enlace propio para WhatsApp e Instagram. Tu cliente ve en qué va su pedido.',
      dibujo: (
        <div className="pr-d pr-d-ruta">
          <span className="pr-d-punto" /><span className="pr-d-linea" /><span className="pr-d-pin"><svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M12 2a7 7 0 00-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 00-7-7zm0 9.5A2.5 2.5 0 1112 6a2.5 2.5 0 010 5.5z" /></svg></span>
          <em>En camino</em>
        </div>
      ),
    },
    {
      titulo: 'Mesas y meseros', plan: PLANS.PREMIUM.name,
      texto: 'Un plano de tus mesas. El mesero pide desde su celular y la cocina lo ve.',
      dibujo: (
        <div className="pr-d pr-d-mesas">
          <i /><i className="c" /><i /><i className="c" /><i className="v" /><i />
        </div>
      ),
    },
    {
      titulo: 'Comandas impresas', plan: PLANS.ESTANDAR.name,
      texto: 'Si tienes impresora, la comanda sale sola en la cocina y el recibo en la caja con Leogin Escritorio.',
      href: '/descargas',
      enlaceTexto: 'Ver Escritorio →',
      dibujo: (
        <div className="pr-d pr-d-impr">
          <span><i /><i /><i /></span>
        </div>
      ),
    },
    {
      titulo: 'Inventario', plan: PLANS.ESTANDAR.name,
      texto: 'Sabes cuántos platillos te quedan y qué se está acabando, antes de que pase.',
      dibujo: (
        <div className="pr-d pr-d-inv">
          <span><i style={{ width: '82%' }} /></span>
          <span><i style={{ width: '56%' }} /></span>
          <span className="bajo"><i style={{ width: '16%' }} /><em>Quedan 3</em></span>
        </div>
      ),
    },
    {
      titulo: 'Ventas del día', plan: PLANS.ESTANDAR.name,
      texto: 'Cuánto vendiste hoy y esta semana, a la vista y sin cuadernos ni calculadora.',
      dibujo: (
        <div className="pr-d pr-d-barras">
          {[30, 44, 38, 58, 50, 72, 92].map((h, i) => <i key={i} style={{ height: `${h}%` }} className={i === 6 ? 'hoy' : ''} />)}
        </div>
      ),
    },
  ];

  return (
    <section id="incluye" className="pr-sec pr-incluye" aria-labelledby="incluye-titulo">
      <div className="pr-in">
        <p className="pr-etiqueta">Qué incluye</p>
        <h2 id="incluye-titulo" className="pr-h2" data-pr-titulo>
          <span><i>Todo lo que</i></span>{' '}<span><i>hace por ti.</i></span>
        </h2>
        <p className="pr-lead pr-quees-lead">
          Empiezas con lo que necesitas y sumas el resto cuando crezcas. Cada cosa viene con el plan que se indica.
        </p>
        <ul className="pr-bento" data-pr-papeles>
          {tarjetas.map((t, i) => (
            <li key={t.titulo} className="pr-b" style={K(i)}>
              <div className="pr-b-dibujo">{t.dibujo}</div>
              <h3>{t.titulo}</h3>
              <p>{t.texto}</p>
              <div className="pr-b-pie">
                <span className="pr-b-plan">{t.plan === 'Gratis' ? 'Gratis' : `Plan ${t.plan}`}</span>
                {t.href && t.enlaceTexto && (
                  <Link href={t.href} className="pr-b-link">{t.enlaceTexto}</Link>
                )}
              </div>
            </li>
          ))}
        </ul>
        <p className="pr-soloqr">
          ¿No ves algo que necesitas?{' '}<Link href="/planes#comparativa">Mira la lista completa por plan</Link>.
        </p>
      </div>
    </section>
  );
}

/* ── Empezar ───────────────────────────────────────────────── */

export function Empezar({ asistida, trialDays }: { asistida: string; trialDays: number }) {
  const pasos = [
    { n: '1', t: 'Crea tu cuenta', d: 'Con tu correo o tu cuenta de Google. Son dos minutos.' },
    { n: '2', t: 'Sube tu carta', d: 'Agrega tus platillos con foto y precio, desde el celular.' },
    { n: '3', t: 'Imprime tu QR', d: 'Lo pones en las mesas o lo compartes por WhatsApp. Listo, ya reciben pedidos.' },
  ];
  return (
    <section className="pr-sec pr-empezar" aria-labelledby="empezar-titulo">
      <div className="pr-in">
        <div className="pr-empezar-cab">
          <h2 id="empezar-titulo" className="pr-h2" data-pr-titulo>
            <span><i>Empezar toma</i></span>{' '}<span><i>unos minutos.</i></span>
          </h2>
          <p className="pr-lead">
            No necesitas instalar nada ni saber de computación.
            {trialDays > 0 ? ` Pruébalo ${trialDays} días gratis, sin tarjeta.` : ''}
          </p>
        </div>
        <ol className="pr-tres" data-pr-papeles>
          {pasos.map((p, i) => (
            <li key={p.n} style={K(i)}>
              <b>{p.n}</b>
              <h3>{p.t}</h3>
              <p>{p.d}</p>
            </li>
          ))}
        </ol>
        <p className="pr-asistida"><b>¿Prefieres que lo hagamos por ti?</b> {asistida}.</p>
      </div>
    </section>
  );
}
