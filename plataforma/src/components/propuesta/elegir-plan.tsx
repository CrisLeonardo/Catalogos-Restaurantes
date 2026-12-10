'use client';

/* ¿Qué plan te conviene? Misma regla que el alta (lib/alta.ts): cómo te piden
   decide el plan y el botón lleva al registro con plan y caso ya puestos. Aquí
   la lista de precios es una cuenta, renglón por renglón. */

import Link from 'next/link';
import { useState } from 'react';
import { conEvento, EVENTOS } from '@/lib/analytics';
import { enlaceDeAlta, planParaTuCaso, type CasoDeLaWeb, type PlanAlta } from '@/lib/alta';
import { PLAN_EN_LINEA_HABILITADO } from '@/lib/plans';
import { guardarPerfil } from '@/lib/perfil-negocio';

export type PlanFila = {
  code: PlanAlta;
  nombre: string;
  precio: string;
  gratis: boolean;
  resumen: string;
};

const CASO_DEL_PLAN: Record<PlanAlta, CasoDeLaWeb> = {
  BASICO: 'carta', EN_LINEA: 'llevar', ESTANDAR: 'mostrador', PREMIUM: 'mesas',
};

const CASOS: { valor: CasoDeLaWeb; texto: string }[] = [
  { valor: 'carta', texto: 'Solo quiero mi carta' },
  { valor: 'llevar', texto: 'Para llevar o a domicilio' },
  { valor: 'mostrador', texto: 'En mostrador' },
  { valor: 'mesas', texto: 'En mesas con mesero' },
];

export function ElegirPlan({ planes, trialDays, contacto, origen = 'portada' }: {
  planes: PlanFila[];
  trialDays: number;
  contacto: { href: string; via: string };
  origen?: string;
}) {
  const [caso, setCaso] = useState<CasoDeLaWeb | null>(null);
  const [mas300, setMas300] = useState(false);
  const elegido = caso ? planParaTuCaso(caso, mas300) : null;
  const plan = planes.find((p) => p.code === elegido) ?? null;

  return (
    <div className="pr-plan">
      <div className="pr-plan-preg">
        <fieldset>
          <legend>¿Cómo te piden tus clientes?</legend>
          <div className="pr-opciones">
            {CASOS.map((c) => (
              <button key={c.valor} type="button" className="pr-opcion" aria-pressed={caso === c.valor} onClick={() => setCaso(c.valor)}>
                {c.texto}
              </button>
            ))}
          </div>
        </fieldset>

        {PLAN_EN_LINEA_HABILITADO && caso === 'llevar' && (
          <fieldset>
            <legend>¿Más de 300 pedidos al mes?</legend>
            <div className="pr-opciones pr-opciones-corto">
              <button type="button" className="pr-opcion" aria-pressed={!mas300} onClick={() => setMas300(false)}>No</button>
              <button type="button" className="pr-opcion" aria-pressed={mas300} onClick={() => setMas300(true)}>Sí</button>
            </div>
          </fieldset>
        )}

        <Link
          href={enlaceDeAlta(caso && elegido ? { plan: elegido, caso } : null)}
          {...conEvento('pr-btn pr-btn-coral pr-btn-lg', EVENTOS.clicCrear, `${origen} · ${plan?.nombre ?? 'sin plan'}`)}
          onClick={elegido === 'EN_LINEA' ? () => guardarPerfil('en-linea') : undefined}
        >
          {plan
            ? plan.gratis ? 'Empezar gratis con Básico' : trialDays > 0 ? `Iniciar prueba de ${plan.nombre}` : `Empezar con ${plan.nombre}`
            : 'Crear mi restaurante'}
        </Link>
        <p className="pr-plan-nota">
          {plan && !plan.gratis && trialDays > 0
            ? `${trialDays} días gratis. Empieza sin tarjeta.`
            : <>¿Dudas?{' '}
                <a href={contacto.href} target="_blank" rel="noopener noreferrer">Escríbenos {contacto.via}</a>.</>}
        </p>
      </div>

      <ul className="pr-cuenta" aria-live="polite">
        {planes.map((p) => (
          <li key={p.code} data-elegido={p.code === elegido ? '' : undefined}>
            <Link
              href={enlaceDeAlta({ plan: p.code, caso: caso ?? CASO_DEL_PLAN[p.code] })}
              {...conEvento('pr-cuenta-fila', EVENTOS.clicCrear, `${origen} · renglón ${p.nombre}`)}
              onClick={p.code === 'EN_LINEA' ? () => guardarPerfil('en-linea') : undefined}
            >
              <span className="pr-cuenta-nombre">
                {p.nombre}
                {p.code === elegido && <em>para ti</em>}
              </span>
              <span className="pr-cuenta-puntos" aria-hidden />
              <span className="pr-cuenta-precio"><span>{p.precio}</span>{!p.gratis && <small> /mes</small>}</span>
              <span className="pr-cuenta-resumen">{p.resumen}</span>
            </Link>
          </li>
        ))}
        <li className="pr-cuenta-pie" aria-hidden><span>Comisión por venta</span><span className="pr-cuenta-puntos" /><b>Q0.00</b></li>
      </ul>
    </div>
  );
}
