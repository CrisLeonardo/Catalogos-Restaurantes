'use client';

/* ============================================================
   ATRAE CLIENTES EN LA PORTADA · «Tu platillo, listo para publicar»
   (maqueta aprobada por el dueño el 2026-12-27)
   ------------------------------------------------------------
   Una foto que se vuelve anuncio: al llegar se ve el platillo solo y, un
   segundo después, el cartel. Las miniaturas enseñan la misma foto en cinco
   diseños de «Pide en línea».

   Los carteles los dibujó el panel (`lib/documents/en-linea-art.ts`) con la
   carta de Rincón 502, el restaurante de ejemplo, y se guardan ya hechos:
   aquí no se baja el dibujante. Si cambian esos diseños, hay que rehacerlos.
   El postre está modelado en 3D: no se presenta como foto de un cliente.

   Imágenes nuevas van en una carpeta nueva: el navegador guarda las de antes.
   ============================================================ */

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { enlaceDeAlta } from '@/lib/alta';
import { conEvento, EVENTOS } from '@/lib/analytics';
import { PLANS } from '@/lib/plans';
import './atrae-portada.css';

const RUTA = '/atrae-portada';
const PLATILLO = 'Volcán de Chocolate';
const ANUNCIOS = [
  { id: 'foto', nombre: 'Tu foto', nota: 'sin nada encima' },
  { id: 'todafoto', nombre: 'A toda foto', nota: 'la foto manda' },
  { id: 'mesa', nombre: 'Sobre la mesa', nota: 'tu platillo y tu carta' },
  { id: 'ventana', nombre: 'La ventana', nota: 'lo ven y lo piden' },
  { id: 'camino', nombre: 'En camino', nota: 'para quien lleva a domicilio' },
  { id: 'mensaje', nombre: 'Un mensaje', nota: 'escriben y reciben tu carta' },
] as const;

const fuente = (i: number) => `${RUTA}/${ANUNCIOS[i].id}.webp`;

export function AtraePortada() {
  const [{ actual, antes }, setVista] = useState<{ actual: number; antes: number | null }>({ actual: 0, antes: null });
  const marco = useRef<HTMLDivElement | null>(null);
  const tocado = useRef(false);

  const ver = (i: number) => setVista((v) => (v.actual === i ? v : { actual: i, antes: v.actual }));

  /* La foto se vuelve anuncio una sola vez, al llegar. Si la persona ya escogió, no se le cambia. */
  useEffect(() => {
    const el = marco.current;
    if (!el) return;
    const quieto = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const primero = new Image();
      primero.src = fuente(1);
      const cambiar = () => { if (!tocado.current) ver(1); };
      espera = setTimeout(() => { primero.decode().then(cambiar, () => undefined); }, quieto ? 0 : 1100);
    }, { threshold: 0.6 });
    io.observe(el);
    return () => { io.disconnect(); clearTimeout(espera); };
  }, []);

  /** Espera la imagen: sin eso, con internet lento el cambio enseñaría un hueco. */
  const pedido = useRef(0);
  function escoger(i: number) {
    tocado.current = true;
    const este = ++pedido.current;
    const im = new Image();
    im.src = fuente(i);
    im.decode().catch(() => undefined).then(() => { if (este === pedido.current) ver(i); });
  }

  const a = ANUNCIOS[actual];

  return (
    <section id="atrae" className="pr-sec pr-atrae" aria-labelledby="atrae-titulo">
      <div className="pr-in pr-atrae-grid">
        <div className="pr-atrae-texto">
          <h2 id="atrae-titulo" className="pr-h2 pr-h2-claro" data-pr-titulo>
            <span><i>Tu platillo, listo</i></span>{' '}<span><i>para publicar.</i></span>
          </h2>
          <p className="pr-lead pr-lead-claro">
            Con tu carta en Leogin, los anuncios se arman solos: tu foto, tu letra, tus colores y tus precios, en imagen o
            en video. Tú solo escoges cuál publicar.
          </p>
        </div>

        <div className="pr-atrae-escena">
          <div ref={marco} className="pr-atrae-grande">
            {antes !== null && (
              // eslint-disable-next-line @next/next/no-img-element -- ya viene al tamaño justo
              <img key={`antes-${antes}`} src={fuente(antes)} alt="" width={832} height={1040} />
            )}
            {/* eslint-disable-next-line @next/next/no-img-element -- ya viene al tamaño justo */}
            <img
              key={actual}
              src={fuente(actual)}
              alt={actual ? `Anuncio «${a.nombre}» de ejemplo: ${PLATILLO}, de Rincón 502` : `${PLATILLO}: la foto, sin nada encima`}
              width={832}
              height={1040}
              loading="lazy"
              decoding="async"
              className={antes === null ? undefined : 'pr-atrae-entra'}
            />
          </div>
          <div className="pr-atrae-tira" role="group" aria-label="La misma foto en cada anuncio">
            {ANUNCIOS.map((x, i) => (
              <button key={x.id} type="button" aria-label={x.nombre} aria-pressed={i === actual} onClick={() => escoger(i)}>
                {/* eslint-disable-next-line @next/next/no-img-element -- ya viene al tamaño justo */}
                <img src={`${RUTA}/${x.id}-chica.webp`} alt="" width={136} height={170} loading="lazy" decoding="async" />
              </button>
            ))}
          </div>
          <p className="pr-atrae-pie"><b>{a.nombre}</b> · {a.nota}</p>
        </div>

        <div className="pr-atrae-accion">
          <Link href={enlaceDeAlta({ plan: 'BASICO', caso: 'carta' })} {...conEvento('pr-btn pr-btn-coral pr-btn-lg', EVENTOS.clicCrear, 'atrae clientes')}>
            Crear mi carta gratis
          </Link>
          <p className="pr-micro">
            Con la carta gratis anuncias tu menú. Para recibir pedidos, desde el plan {PLANS.EN_LINEA.name}.
          </p>
        </div>
      </div>
    </section>
  );
}
