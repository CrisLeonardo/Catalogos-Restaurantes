import type { CSSProperties, ReactNode } from 'react';
import Link from 'next/link';
import { IncluyeTabs } from './incluye-tabs';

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
          <b>¿Qué necesito?</b> Un celular, tablet o computadora con internet. Nada más. Si quieres imprimir las comandas,
          una impresora y la computadora del local.
        </p>
      </div>
    </section>
  );
}

/* ── Qué incluye ───────────────────────────────────────────── */

export function Incluye() {
  return (
    <section id="incluye" className="pr-sec pr-incluye" aria-labelledby="incluye-titulo">
      <div className="pr-in">
        <p className="pr-etiqueta">Qué incluye</p>
        <h2 id="incluye-titulo" className="pr-h2" data-pr-titulo>
          <span><i>Todo lo que</i></span>{' '}<span><i>hace por ti.</i></span>
        </h2>
        <p className="pr-lead pr-quees-lead">
          Empiezas con lo que necesitas hoy y sumas el resto cuando crezcas. Elige un área para ver lo que trae cada plan.
        </p>
        <IncluyeTabs />
        <p className="pr-soloqr">
          ¿Quieres comparar los cuatro planes función por función?{' '}
          <Link href="/planes#comparativa">Mira la comparativa completa</Link>.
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
    { n: '3', t: 'Imprime tu QR', d: 'Lo pones en las mesas o compartes el link por WhatsApp. Listo, ya reciben pedidos.' },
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
