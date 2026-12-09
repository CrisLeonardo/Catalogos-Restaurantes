'use client';

/* ============================================================
   ¿QUÉ PLAN TE CONVIENE? — Portada #planes («La comanda viva»)
   ------------------------------------------------------------
   Selector rápido arriba («¿Cómo te piden tus clientes?») que marca
   la comanda del plan recomendado, y los tres planes completos
   (Básico, Estándar, Premium) con sus cuatro puntos reales — sin
   recortar a dos líneas — en tarjetas de papel térmico.
   ============================================================ */

import Link from 'next/link';
import { useState } from 'react';
import { conEvento, EVENTOS } from '@/lib/analytics';
import { enlaceDeAlta, planParaTuCaso, type CasoDeLaWeb, type PlanAlta } from '@/lib/alta';
import { guardarPerfil } from '@/lib/perfil-negocio';

export type PlanFila = {
  code: PlanAlta;
  nombre: string;
  precio: string;
  gratis: boolean;
  escalon: string;
  puntos: { text: string; positive: boolean }[];
};

const CASO_DEL_PLAN: Record<PlanAlta, CasoDeLaWeb> = {
  BASICO: 'carta',
  ESTANDAR: 'mostrador',
  PREMIUM: 'mesas',
};

const CASOS: { valor: CasoDeLaWeb; texto: string }[] = [
  { valor: 'carta', texto: 'Solo quiero mi carta' },
  { valor: 'llevar', texto: 'Para llevar o a domicilio' },
  { valor: 'mostrador', texto: 'En mostrador' },
  { valor: 'mesas', texto: 'En mesas con mesero' },
];

export function ElegirPlan({ planes, trialDays, contacto }: {
  planes: PlanFila[];
  trialDays: number;
  contacto: { href: string; via: string };
}) {
  const [caso, setCaso] = useState<CasoDeLaWeb | null>(null);
  const elegido = caso ? planParaTuCaso(caso) : null;

  return (
    <div className="pr-plan-v2">
      <div className="pr-plan-selector">
        <fieldset>
          <legend>¿Cómo te piden tus clientes?</legend>
          <div className="pr-plan-pills">
            {CASOS.map((c) => (
              <button
                key={c.valor}
                type="button"
                className="pr-opcion pr-opcion-pill"
                aria-pressed={caso === c.valor}
                onClick={() => setCaso(c.valor)}
              >
                {c.texto}
              </button>
            ))}
          </div>
        </fieldset>
      </div>

      <ul className="pr-plan-grid" aria-live="polite">
        {planes.map((p) => {
          const esElegido = p.code === elegido;
          const esPremium = p.code === 'PREMIUM';
          const destacar = esElegido || (!elegido && esPremium);
          const ctaLabel = p.gratis
            ? 'Empezar gratis'
            : trialDays > 0
              ? `Probar ${p.nombre} ${trialDays} días`
              : `Empezar con ${p.nombre}`;

          return (
            <li
              key={p.code}
              className={`pr-pcard${esPremium ? ' pr-pcard-prem' : ''}`}
              data-elegido={esElegido ? '' : undefined}
              data-destacado={destacar ? '' : undefined}
            >
              <div className="pr-pcard-cab">
                <span className="pr-pcard-nombre">{p.nombre}</span>
                {esElegido ? (
                  <em className="pr-pcard-chip pr-pcard-chip-para-ti">Para ti</em>
                ) : esPremium ? (
                  <em className="pr-pcard-chip">Más completo</em>
                ) : null}
              </div>

              <div className="pr-pcard-precio">
                <span>{p.precio}</span>
                {p.gratis ? <small> para siempre</small> : <small> /mes</small>}
              </div>

              <p className={`pr-pcard-escalon pr-pcard-escalon-${p.code.toLowerCase()}`}>{p.escalon}</p>

              <ul className="pr-pcard-lista">
                {p.puntos.map((pt) => (
                  <li key={pt.text} className={pt.positive ? '' : 'pr-pcard-no'}>
                    <span className="pr-pcard-mark" aria-hidden>{pt.positive ? '✓' : '–'}</span>
                    <span>{pt.text}</span>
                  </li>
                ))}
              </ul>

              <Link
                href={enlaceDeAlta({ plan: p.code, caso: caso ?? CASO_DEL_PLAN[p.code] })}
                {...conEvento(
                  `pr-btn ${destacar ? 'pr-btn-coral' : 'pr-btn-linea'} pr-pcard-cta`,
                  EVENTOS.clicCrear,
                  `portada · tarjeta ${p.nombre}`,
                )}
                onClick={caso === 'llevar' ? () => guardarPerfil('en-linea') : undefined}
              >
                {ctaLabel}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="pr-plan-pie">
        <span className="pr-plan-comision">
          <span>Comisión por venta</span>
          <i aria-hidden />
          <b>Q0.00</b>
        </span>
        <p className="pr-plan-nota">
          {trialDays > 0
            ? `${trialDays} días gratis sin tarjeta en Estándar y Premium. `
            : 'Sin contrato, cancelas cuando quieras. '}
          ¿Dudas?{' '}
          <a href={contacto.href} target="_blank" rel="noopener noreferrer">
            Escríbenos {contacto.via}
          </a>.
        </p>
      </div>
    </div>
  );
}
