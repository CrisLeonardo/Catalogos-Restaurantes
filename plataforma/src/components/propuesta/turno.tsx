'use client';

/* ============================================================
   UN TURNO ENTERO · tres momentos, una sola escena fija
   ------------------------------------------------------------
   En la PC la escena se queda fija y tu dedo avanza la noche: el pedido
   entra, la cocina lo mueve de columna y, al cerrar, la caja cuadra. En el
   teléfono (y con «reducir movimiento») no hay nada fijo: los tres momentos
   se leen uno debajo del otro, ya en su estado final.
   ============================================================ */

import { useEffect, useRef } from 'react';
import { alLenis } from './lenis-ref';
import { lineasEjemplo, totalEjemplo } from '@/lib/ejemplos-rincon502';

/* GSAP solo se descarga cuando la escena fija va a existir (PC con movimiento
   permitido): en el teléfono la página no carga ni una línea de la librería. */
const ESCENA_FIJA = '(min-width: 900px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)';

const CAPITULOS = [
  {
    t: 'El pedido entra solo.',
    p: 'Del QR de la mesa, del celular del mesero o del enlace de tu menú: todo cae en el mismo lugar, ya con mesa, platillos y total.',
  },
  {
    t: 'La cocina lo ve en su pantalla.',
    p: 'Sin gritos ni papelitos. Cada comanda llega con su tiempo y pasa de columna con un toque, hasta que sale a la mesa.',
  },
  {
    t: 'Al cerrar, la caja cuadra.',
    p: 'Sabes cuánto vendiste, cómo te pagaron y qué se está acabando. Desde tu celular, aunque no estés en el local.',
  },
];

const HORAS = [12, 18, 34, 41, 30, 22, 38, 56, 72, 88, 64, 40];

export function Turno() {
  const raiz = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    let cancelado = false;
    let desmontar: (() => void) | null = null;
    const mql = window.matchMedia(ESCENA_FIJA);

    const arrancar = async () => {
      if (desmontar || cancelado) return;
      const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')]);
      if (cancelado) return;
      gsap.registerPlugin(ScrollTrigger);
      const mm = gsap.matchMedia();
      /* El scroll suave de Lenis avisa a ScrollTrigger en cada paso. */
      const quitarLenis = alLenis((l) => { l?.on('scroll', ScrollTrigger.update); });
      const refrescar = () => ScrollTrigger.refresh();
      document.fonts?.ready.then(refrescar);
      window.addEventListener('load', refrescar);

    mm.add(ESCENA_FIJA, () => {
      el.classList.add('is-anim');
      const q = gsap.utils.selector(el);
      const pantallas = q('[data-pant]');
      const [p1, p2, p3] = pantallas;
      const caps = q('[data-cap]');
      const total = q('[data-total]')[0];
      const cuenta = { v: 0 };

      const col = () => {
        const g = q('[data-kds-grid]')[0] as HTMLElement;
        const un = (g.clientWidth - 24) / 3; // 3 columnas, 12 px de hueco
        return un + 12;
      };

      gsap.set([p2, p3], { autoAlpha: 0, y: 28 });
      gsap.set(q('[data-fila]'), { autoAlpha: 0, y: 18 });
      gsap.set(q('[data-kc="c"]'), { autoAlpha: 0, y: 16 });
      gsap.set(q('[data-barra]'), { scaleY: 0, transformOrigin: '50% 100%' });
      gsap.set(q('[data-sello]'), { autoAlpha: 0, scale: 1.7, rotate: -14 });
      gsap.set(q('[data-aviso]'), { autoAlpha: 0, x: 24 });
      gsap.set(q('[data-pago]'), { scaleX: 0, transformOrigin: '0 50%' });

      const tl = gsap.timeline({
        defaults: { ease: 'power3.out' },
        scrollTrigger: {
          trigger: el,
          start: 'top top',
          end: '+=3200',
          pin: '.pr-turno-pin',
          scrub: 0.7,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const i = self.progress < 0.33 ? 0 : self.progress < 0.67 ? 1 : 2;
            caps.forEach((c, k) => c.toggleAttribute('data-activo', k === i));
          },
        },
      });

      /* 1 · entran los pedidos */
      tl.to(q('[data-fila]'), { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.28 }, 0.05);
      /* paso a la cocina */
      tl.to(p1, { autoAlpha: 0, y: -28, duration: 0.3, ease: 'power2.in' }, 1);
      tl.to(p2, { autoAlpha: 1, y: 0, duration: 0.35 }, 1.18);
      /* 2 · la cocina mueve las comandas */
      tl.to(q('[data-kc="b"]'), { x: () => col(), duration: 0.35 }, 1.5);
      tl.set(q('[data-kc="b"]'), { attr: { 'data-fase': 'cocina' } }, 1.8);
      tl.to(q('[data-kc="a"]'), { x: () => col(), duration: 0.3 }, 1.7);
      tl.set(q('[data-kc="a"]'), { attr: { 'data-fase': 'cocina' } }, 2.0);
      tl.to(q('[data-kc="c"]'), { autoAlpha: 1, y: 0, duration: 0.3 }, 1.85);
      tl.to(q('[data-kc="a"]'), { x: () => col() * 2, duration: 0.35 }, 2.1);
      tl.set(q('[data-kc="a"]'), { attr: { 'data-fase': 'listo' } }, 2.45);
      /* paso a la caja */
      tl.to(p2, { autoAlpha: 0, y: -28, duration: 0.3, ease: 'power2.in' }, 2.6);
      tl.to(p3, { autoAlpha: 1, y: 0, duration: 0.35 }, 2.78);
      /* 3 · la caja cuadra */
      tl.to(cuenta, {
        v: 1240, duration: 0.7, ease: 'power2.out',
        onUpdate: () => { total.textContent = `Q${Math.round(cuenta.v).toLocaleString('en-US')}`; },
      }, 2.85);
      tl.to(q('[data-barra]'), { scaleY: 1, duration: 0.4, stagger: 0.035 }, 2.9);
      tl.to(q('[data-pago]'), { scaleX: 1, duration: 0.4, stagger: 0.1 }, 3.2);
      tl.to(q('[data-sello]'), { autoAlpha: 1, scale: 1, rotate: -6, duration: 0.3, ease: 'back.out(2.2)' }, 3.4);
      tl.to(q('[data-aviso]'), { autoAlpha: 1, x: 0, duration: 0.3 }, 3.55);
      tl.to({}, { duration: 0.4 }); // un respiro al final

      caps[0].setAttribute('data-activo', '');
      return () => {
        el.classList.remove('is-anim');
        caps.forEach((c) => c.removeAttribute('data-activo'));
      };
    });

      desmontar = () => { quitarLenis(); window.removeEventListener('load', refrescar); mm.revert(); };
    };

    if (mql.matches) void arrancar();
    const alCambiar = (e: MediaQueryListEvent) => { if (e.matches) void arrancar(); };
    mql.addEventListener('change', alCambiar);
    return () => {
      cancelado = true;
      mql.removeEventListener('change', alCambiar);
      desmontar?.();
    };
  }, []);

  return (
    <section id="turno" className="pr-turno" ref={raiz} aria-labelledby="turno-titulo">
      <div className="pr-turno-pin">
      <div className="pr-in pr-turno-in">
        <div className="pr-turno-texto">
          <h2 id="turno-titulo" className="pr-h2" data-pr-titulo>
            <span><i>Una noche entera,</i></span>{' '}
            <span><i>sin papelitos.</i></span>
          </h2>
          <ol className="pr-caps">
            {CAPITULOS.map((c, i) => (
              <li key={c.t} data-cap data-activo={i === 0 ? '' : undefined}>
                <span className="pr-cap-n" aria-hidden>{i + 1}</span>
                <h3>{c.t}</h3>
                <p>{c.p}</p>
              </li>
            ))}
          </ol>
          <p className="pr-ejemplo">Datos de ejemplo de Rincón 502, nuestro restaurante de demostración.</p>
        </div>

        <div className="pr-escena" role="group" aria-label="Los tres momentos del turno: el pedido entra, la cocina lo mueve y la caja cuadra">
          {/* 1 · Pedidos que entran */}
          <div className="pr-pant pr-pant-pedidos" data-pant>
            <header className="pr-pant-cab">
              <b>Pedidos de hoy</b>
              <span className="pr-pill">3 nuevos</span>
            </header>
            <ul className="pr-inbox">
              <li data-fila>
                <span className="pr-via">QR</span>
                <span className="pr-inbox-t"><b>Mesa 4</b><small>{lineasEjemplo(128).join(' · ')}</small></span>
                <span className="pr-inbox-q">{totalEjemplo(128)}</span>
                <span className="pr-chipm" data-f="nuevo">NUEVO</span>
              </li>
              <li data-fila>
                <span className="pr-via">Mesero</span>
                <span className="pr-inbox-t"><b>Mesa 7</b><small>{lineasEjemplo(130).join(' · ')}</small></span>
                <span className="pr-inbox-q">{totalEjemplo(130)}</span>
                <span className="pr-chipm" data-f="nuevo">NUEVO</span>
              </li>
              <li data-fila>
                <span className="pr-via pr-via-web">En línea</span>
                <span className="pr-inbox-t"><b>Para llevar</b><small>{lineasEjemplo(129).join(' · ')}</small></span>
                <span className="pr-inbox-q">{totalEjemplo(129)}</span>
                <span className="pr-chipm" data-f="nuevo">NUEVO</span>
              </li>
            </ul>
          </div>

          {/* 2 · La pantalla de cocina */}
          <div className="pr-pant pr-pant-kds" data-pant>
            <header className="pr-pant-cab">
              <b>Cocina</b>
              <span className="pr-pill pr-pill-oscuro">en vivo</span>
            </header>
            <div className="pr-kds-cols" aria-hidden>
              <span>Nuevo</span><span>En cocina</span><span>Listo</span>
            </div>
            <div className="pr-kds" data-kds-grid>
              <article className="pr-kc" data-kc="a" data-col="3" data-fase="listo" style={{ gridRow: 1 }}>
                <header><b>#128 · Mesa 4</b><em className="pr-kc-chip" /></header>
                <p>{lineasEjemplo(128)[0]}<br />{lineasEjemplo(128)[1]}</p>
                <small>04:12</small>
              </article>
              <article className="pr-kc" data-kc="b" data-col="2" data-fase="cocina" style={{ gridRow: 2 }}>
                <header><b>#129 · Llevar</b><em className="pr-kc-chip" /></header>
                <p>{lineasEjemplo(129)[0]}<br />{lineasEjemplo(129)[1]}</p>
                <small>02:40</small>
              </article>
              <article className="pr-kc" data-kc="c" data-col="1" data-fase="nuevo" style={{ gridRow: 3 }}>
                <header><b>#130 · Mesa 7</b><em className="pr-kc-chip" /></header>
                <p>{lineasEjemplo(130)[0]}<br />{lineasEjemplo(130)[1]}</p>
                <small>00:35</small>
              </article>
            </div>
            <p className="pr-kds-pie" aria-hidden><span>3 en curso</span><span>Tiempo medio 06:30</span></p>
          </div>

          {/* 3 · El cierre de caja */}
          <div className="pr-pant pr-pant-caja" data-pant>
            <header className="pr-pant-cab">
              <b>Cierre de hoy</b>
              <span className="pr-sello" data-sello aria-label="La caja cuadra">Cuadra</span>
            </header>
            <div className="pr-caja-cifra">
              <b data-total>Q1,240</b>
              <span>32 pedidos</span>
            </div>
            <div className="pr-barras" aria-hidden>
              {HORAS.map((h, i) => (
                <span key={i} data-barra style={{ '--h': `${h}%` } as React.CSSProperties}><i>{12 + i}</i></span>
              ))}
            </div>
            <ul className="pr-pagos">
              <li><span>Efectivo</span><b>Q640</b><span className="pr-track"><i data-pago style={{ '--w': '100%' } as React.CSSProperties} /></span></li>
              <li><span>Tarjeta</span><b>Q600</b><span className="pr-track"><i data-pago style={{ '--w': '94%' } as React.CSSProperties} /></span></li>
            </ul>
            <p className="pr-aviso" data-aviso><i aria-hidden />Queso cheddar: quedan 2 kg. Pídelo mañana temprano.</p>
          </div>
        </div>
      </div>
      </div>
    </section>
  );
}
