'use client';

/* ============================================================
   ¿QUÉ PLAN TE CONVIENE? — Portada #planes («La comanda viva»)
   ------------------------------------------------------------
   Selector rápido arriba («¿Cómo te piden tus clientes?») que marca
   el plan recomendado. Los tres planes de pago van en tarjetas y
   Gratis queda en la franja debajo, según la maqueta del 20-dic.
   ============================================================ */

import Link from 'next/link';
import { useState } from 'react';
import { conEvento, EVENTOS } from '@/lib/analytics';
import { CASO_DEL_PLAN, enlaceDeAlta, planParaTuCaso, type CasoDeLaWeb } from '@/lib/alta';
import { guardarPerfil } from '@/lib/perfil-negocio';
import { PLANS, type planesDeLaWeb } from '@/lib/plans';

type PlanFila = ReturnType<typeof planesDeLaWeb>[number];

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
        {planes.filter((p) => p.code !== 'BASICO').map((p) => {
          const esElegido = p.code === elegido;
          const esPremium = p.code === 'PREMIUM';
          const destacar = esElegido || (!elegido && esPremium);
          const ctaLabel = trialDays > 0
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
                {esPremium ? (
                  <em className="pr-pcard-chip">Más completo</em>
                ) : esElegido ? (
                  <em className="pr-pcard-chip pr-pcard-chip-para-ti">Para ti</em>
                ) : null}
              </div>

              <div className="pr-pcard-precio">
                <span>{p.precio}</span>
                <small> /mes</small>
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

      <div className="pr-plan-pie pr-plan-gratis" data-elegido={elegido === 'BASICO' ? '' : undefined}>
        <p className="pr-plan-nota">
          <b>¿Solo necesitas digitalizar tu menú con QR?</b><br />
          Hasta {PLANS.BASICO.maxProducts} platillos con fotos y {PLANS.BASICO.users} usuario.
        </p>
        <Link
          href={enlaceDeAlta({ plan: 'BASICO', caso: 'carta' })}
          {...conEvento(`pr-btn ${elegido === 'BASICO' ? 'pr-btn-coral' : 'pr-btn-linea'}`, EVENTOS.clicCrear, 'planes · franja Gratis')}
        >
          Empieza gratis para siempre
        </Link>
      </div>

      <div className="pr-plan-pie">
        <span className="pr-plan-comision">
          <span>Comisión por venta</span>
          <i aria-hidden />
          <b>Q0.00</b>
        </span>
        <p className="pr-plan-nota">
          {trialDays > 0
            ? `${trialDays} días gratis sin tarjeta en los tres planes de pago. `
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
