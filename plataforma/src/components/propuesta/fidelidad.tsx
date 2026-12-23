import type { CSSProperties } from 'react';
import Link from 'next/link';
import { etiquetaPlan, nombrePlanMinimo } from '@/lib/planes-comparativa';
import { CLIENTA_EJEMPLO as ANA } from '@/lib/ejemplos-rincon502';

/* ============================================================
   FIDELIDAD Y RECOMPRA · «Tus clientes vuelven solos»
   ------------------------------------------------------------
   Mismo lenguaje visual de «La comanda viva»: tinta profunda con
   el plato coral asomando en la esquina, tarjeta física de sellos
   de Rincón 502 en papel térmico con borde dentado, y la nota del
   panel «Te extrañamos» debajo. Server component puro, sin JS extra.
   ============================================================ */

const PILARES = [
  {
    titulo: 'Puntos y catálogo de premios',
    texto: 'Cada pedido suma puntos en su celular, sin bajar apps. Tú decides cuántos puntos dan y qué canjean.',
  },
  {
    titulo: '«Te extrañamos» (+30 días)',
    texto: 'Detecta clientes con puntos que dejaron de pedir hace un mes y prepara su mensaje con el saldo real.',
  },
  {
    titulo: 'Cupones y promociones',
    texto: `Códigos de descuento desde ${nombrePlanMinimo('cupones')}; compra mínima, fecha y límite de usos en ${nombrePlanMinimo('advanced-coupons')}.`,
  },
  {
    titulo: 'Encuestas 1–5★ y Google',
    texto: 'Califican al recibir su pedido. Si dejan 1 o 2 estrellas te avisa al momento para rescatarlos.',
  },
];

export function Fidelidad() {
  return (
    <section id="fidelidad" className="pr-sec pr-fid" aria-labelledby="fidelidad-titulo">
      <div className="pr-fid-plato" aria-hidden />
      <div className="pr-in pr-fid-grid">
        <div className="pr-fid-copy">
          <p className="pr-etiqueta pr-etiqueta-claro">Fidelidad · {etiquetaPlan('loyalty')}</p>
          <h2 id="fidelidad-titulo" className="pr-h2 pr-h2-claro" data-pr-titulo>
            <span><i>Tus clientes</i></span>{' '}
            <span className="pr-vid-acento"><i>vuelven solos.</i></span>
          </h2>
          <p className="pr-lead pr-lead-claro">
            No basta con que te pidan una vez. Leogin convierte cada compra en puntos, cupones y reseñas para que
            vuelvan a ti en lugar de irse a otra app.
          </p>

          <ul className="pr-fid-pilares" data-pr-papeles>
            {PILARES.map((p, i) => (
              <li key={p.titulo} style={{ '--k': i } as CSSProperties}>
                <h3>{p.titulo}</h3>
                <p>{p.texto}</p>
              </li>
            ))}
          </ul>

          <div className="pr-fid-cta">
            <Link href="/planes#comparativa" className="pr-btn pr-btn-linea-claro">
              Ver todo lo que incluye {nombrePlanMinimo('loyalty')}
            </Link>
          </div>
        </div>

        <div className="pr-fid-escena" data-pr-papeles>
          {/* Tarjeta térmica de puntos de Rincón 502 */}
          <div className="pr-fid-sombra">
            <div className="pr-fid-tarjeta" role="group" aria-label={`Ejemplo de tarjeta de puntos en Rincón 502: ${ANA.nombre} tiene ${ANA.puntos} puntos y le faltan ${ANA.faltan} para unas ${ANA.premio} gratis`}>
              <div className="pr-fid-cab">
                <span>RINCÓN 502 · PUNTOS</span>
                <span className="pr-fid-tag">SIN APP</span>
              </div>

              <div className="pr-fid-saldo">
                <b>{ANA.puntos} pts</b>
                <span>{ANA.nombre}</span>
              </div>

              <div className="pr-fid-sellos" aria-hidden>
                {Array.from({ length: ANA.sellos }, (_, i) => i + 1).map((n) => (
                  <span key={n} className={n < ANA.sellos ? 'pr-sello-ok' : 'pr-sello-falta'}>
                    {n < ANA.sellos ? (
                      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5 12.5l4.5 4.5L19 7.5" />
                      </svg>
                    ) : (
                      `+${ANA.faltan}`
                    )}
                  </span>
                ))}
              </div>

              <div className="pr-fid-barra" aria-hidden>
                <span style={{ width: `${(ANA.puntos / ANA.meta) * 100}%` }} />
              </div>

              <p className="pr-fid-meta">
                <span>Te faltan {ANA.faltan} pts</span>
                <b>{ANA.premio} gratis</b>
              </p>

              <p className="pr-fid-pie">
                <span>Cuenta Leogin · Con tu QR, sin app</span>
              </p>
            </div>
          </div>

          {/* Nota del panel: «Te extrañamos» */}
          <div className="pr-fid-aviso">
            <span className="pr-fid-punto" aria-hidden />
            <div>
              <b>Panel › Te extrañamos</b>
              <span>6 clientes con puntos llevan más de 30 días sin pedir · Mensaje listo con su saldo real.</span>
            </div>
          </div>

          <p className="pr-fid-ejemplo">Ejemplo de Rincón 502, nuestro restaurante de demostración.</p>
        </div>
      </div>
    </section>
  );
}
