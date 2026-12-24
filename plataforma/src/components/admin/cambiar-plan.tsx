'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Section } from '@/components/ui/section';
import { Icon } from '@/components/icons';
import { cambiarMiPlan } from '@/lib/actions/cambiar-plan';
import { TEXTO_SIN_PRUEBA, type MotivoSinPrueba } from '@/lib/prueba-del-dueno';
import {
  PLANS, PLAN_POINTS, PUBLIC_PLANS, PLAN_COLOR_VAR, isUpgrade, loQueSePierde, planPriceLabel, planPriceQ,
  planChangePresentation, type planPresentation, type PlanCode, type PlanPricing,
} from '@/lib/plans';

/* ============================================================
   CAMBIAR DE PLAN — Mi suscripción (plan 2026-10-28, fase 3)
   ------------------------------------------------------------
   Los planes uno al lado del otro; tocar uno abre la confirmación
   con lo que cambia: el precio, desde cuándo, y —si es bajar— lo que
   se deja de tener, dicho antes y no después. Antes cada «Actualizar»
   abría un WhatsApp a Leogin.

   Durante una prueba voluntaria (migración 205) la misma lista sirve
   para probar otro plan con la misma fecha de vencimiento o para volver
   a Básico terminando la prueba. Maqueta aprobada:
   docs/diseno/MAQUETA_CAMBIO_DE_PLAN_EN_PRUEBA_2026-11-25.html.
   ============================================================ */

/* Cómo se paga la mensualidad (components/admin/paga-tu-plan.tsx): con
   Recurrente conectado, en línea; si no, transferencia con comprobante. */
const COMO_SE_PAGA = (hoy: boolean, enLinea: boolean) => enLinea
  ? `Con tarjeta o transferencia. ${hoy ? 'Al confirmar' : 'Cuando se genere el cobro'}, aquí arriba verás el botón para pagar.`
  : `Por transferencia o depósito. ${hoy ? 'Al confirmar' : 'Cuando se genere el cobro'}, aquí arriba verás la cuenta, tu código de pago y dónde subir el comprobante. Queda pendiente de pago hasta que lo revisemos.`;

interface Props {
  restaurantId: string;
  planActual: PlanCode;
  pricing: PlanPricing;
  /** Solo el dueño cambia el plan; el personal ve los planes sin botón. */
  esDueno: boolean;
  enPrueba: boolean;
  puedeProbar?: boolean;
  /** Por qué este dueño ya no lleva prueba aquí (migración 205). */
  sinPrueba?: MotivoSinPrueba;
  /** Cuándo se cobra si contrata ahora un plan de pago: «hoy» o «1 dic 2026». */
  primerCobro: string;
  /** ¿Está conectado el pago en línea con Recurrente? */
  pagoEnLinea: boolean;
  /** Ya tiene mensualidad: cambia el precio, no empieza a pagar. */
  yaPaga: boolean;
  /** Prueba voluntaria en curso: vencimiento y si ya confirmó la contratación. */
  pruebaEnCurso?: { endsAt: string; confirmada: boolean } | null;
  currentPresentation?: ReturnType<typeof planPresentation> | null;
}

export default function CambiarPlan({ restaurantId, planActual, pricing, esDueno, enPrueba, puedeProbar = false, sinPrueba = null, primerCobro, pagoEnLinea, yaPaga, pruebaEnCurso = null, currentPresentation }: Props) {
  const router = useRouter();
  const [elegido, setElegido] = useState<PlanCode | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hecho, setHecho] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const pierde = elegido ? loQueSePierde(planActual, elegido) : [];
  const sube = elegido ? isUpgrade(planActual, elegido) : false;
  const iniciaPrueba = puedeProbar && !!elegido && elegido !== 'BASICO';
  const preview = elegido ? planChangePresentation(currentPresentation, elegido, pricing) : null;
  const terminaPrueba = !!pruebaEnCurso && elegido === 'BASICO';
  const cambiaPrueba = !!pruebaEnCurso && !!elegido && elegido !== 'BASICO';
  const vencePrueba = pruebaEnCurso
    ? new Intl.DateTimeFormat('es-GT', { day: 'numeric', month: 'long', timeZone: 'America/Guatemala' }).format(new Date(pruebaEnCurso.endsAt))
    : '';
  /* ¿Este cambio termina en un cobro? (no en prueba, no gratis, no precio acordado) */
  const cobraMensualidad = !!elegido && !!preview && !terminaPrueba && !cambiaPrueba && !iniciaPrueba
    && pricing.prices[elegido] !== 0 && !preview.manual && !enPrueba;
  const retiro = pruebaEnCurso?.confirmada ? ` Se retira la contratación de ${PLANS[planActual].name} que confirmaste.` : '';

  function confirmar() {
    if (!elegido || !preview) return;
    setError(null);
    start(async () => {
      const r = await cambiarMiPlan(restaurantId, elegido, {
        planActual, importe: preview.monthlyAmount, moneda: preview.currency, iniciarPrueba: iniciaPrueba,
      });
      if ('error' in r) return setError(r.error);
      setHecho(iniciaPrueba ? 'Tu prueba empezó.'
        : terminaPrueba ? 'Tu prueba terminó. Tu carta sigue en el plan Gratis.'
        : cambiaPrueba ? `Ahora pruebas ${PLANS[r.plan].name}.`
        : `Listo: ya estás en ${PLANS[r.plan].name}.`);
      setElegido(null);
      // Arriba queda lo que sigue: la prueba, o la cuenta para pagar.
      if (iniciaPrueba || cambiaPrueba || (cobraMensualidad && primerCobro === 'hoy')) window.scrollTo(0, 0);
      router.refresh();
    });
  }

  return (
    <Section title="Cambiar de plan">
      <div id="cambiar-plan" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10 }}>
        {PUBLIC_PLANS.map((code) => {
          const p = PLANS[code];
          const actual = code === planActual;
          const activo = code === elegido;
          return (
            <button
              key={code}
              type="button"
              disabled={actual || !esDueno || pending}
              onClick={() => { setHecho(null); setError(null); setElegido(activo ? null : code); }}
              aria-pressed={activo}
              style={{
                textAlign: 'left', padding: '14px 14px', borderRadius: 'var(--radius-lg)', cursor: actual || !esDueno ? 'default' : 'pointer',
                background: 'var(--adm-card)', color: 'inherit',
                border: activo ? `2px solid ${PLAN_COLOR_VAR[code]}` : actual ? '1px solid var(--adm-border-2)' : '1px solid var(--adm-border)',
                display: 'flex', flexDirection: 'column', gap: 8,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
                <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--u-text)', display: 'flex', alignItems: 'center', gap: 7 }}>
                  <span aria-hidden style={{ width: 8, height: 8, borderRadius: 'var(--radius-full)', background: PLAN_COLOR_VAR[code] }} />
                  {p.name}
                </span>
                <span className="t-mono" style={{ fontSize: 13, fontWeight: 700, color: 'var(--u-text-2)' }}>{actual && currentPresentation ? currentPresentation.monthlyLabel : planPriceLabel(pricing, code)}</span>
              </div>
              {actual && <span className="chip chip-ok" style={{ alignSelf: 'flex-start' }}>{pruebaEnCurso ? 'Lo estás probando' : currentPresentation?.manual ? 'Tu plan · precio acordado' : 'Tu plan'}</span>}
              <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
                {PLAN_POINTS[code].map((pt) => (
                  <li key={pt.text} style={{ display: 'flex', gap: 6, fontSize: 12, color: pt.positive ? 'var(--u-text-3)' : 'var(--u-text-4)' }}>
                    <Icon name={pt.positive ? 'check' : 'x'} size={13} style={{ flexShrink: 0, marginTop: 1, color: pt.positive ? 'var(--c-ok)' : 'var(--u-text-4)' }} />
                    {pt.text}
                  </li>
                ))}
              </ul>
              {!actual && esDueno && (
                <span className="adm-elegir-plan" data-on={activo ? '1' : undefined}>
                  {activo ? 'Elegido' : 'Elegir este plan'}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {!esDueno && (
        <p style={{ fontSize: 12, color: 'var(--u-text-4)', margin: '8px 0 0' }}>Solo el dueño del restaurante puede cambiar el plan.</p>
      )}

      {elegido && preview && (
        <Card className="p-4" style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--u-text)' }}>
            {terminaPrueba ? 'Volver a ' : iniciaPrueba || cambiaPrueba ? 'Probar ' : sube ? 'Subir a ' : 'Cambiar a '}{PLANS[elegido].name} · {preview.monthlyLabel}
          </div>
          <p style={{ fontSize: 13, color: 'var(--u-text-3)', margin: 0, lineHeight: 1.5 }}>
            {terminaPrueba
              ? `Tu prueba termina ahora, sin cobro.${retiro} Tu carta, tus platillos y tus datos se conservan. No podrás iniciar otra prueba en este restaurante.`
              : cambiaPrueba
              ? `Sigues en tu prueba hasta el ${vencePrueba}, ahora con ${PLANS[elegido].name}.${retiro} Si quieres seguir, confirma la mensualidad de ${planPriceQ(pricing, elegido)} antes de esa fecha.`
              : iniciaPrueba
              ? `Prueba el plan durante ${pricing.trialDays} días sin tarjeta. Si quieres seguir, confirma la mensualidad antes del vencimiento.`
              : pricing.prices[elegido] === 0
              ? 'Es gratis: dejas de pagar mensualidad desde tu próximo corte. Tu carta y tu QR siguen funcionando; lo que ya debías sigue pendiente en esta pantalla.'
              : preview.manual
              ? `El cambio del plan es inmediato. Se conserva tu mensualidad acordada (${preview.monthlyLabel}); la tarifa pública de ${preview.name} es ${preview.publicLabel}.`
              : enPrueba
                ? `Sigues en tu prueba gratis. Al terminar, se cobra ${planPriceLabel(pricing, elegido)}.`
                : `${sinPrueba ? `${TEXTO_SIN_PRUEBA[sinPrueba]} ` : ''}Tendrás ${PLANS[elegido].name} en cuanto confirmes.`}
          </p>
          {/* Auditoría 28-nov (P0-05): un plan de pago no se activa sin decir
              cuánto, cuándo y cómo se paga. */}
          {cobraMensualidad && (
            <dl className="adm-resumen-cobro">
              <div><dt>Mensualidad</dt><dd className="t-mono">{preview.monthlyLabel}</dd></div>
              <div><dt>{yaPaga ? 'Próximo cobro' : 'Primer cobro'}</dt><dd>{primerCobro === 'hoy' ? 'Hoy' : `El ${primerCobro}`}</dd></div>
              <div><dt>Cómo pagas</dt><dd>{COMO_SE_PAGA(primerCobro === 'hoy', pagoEnLinea)}</dd></div>
            </dl>
          )}
          {pierde.length > 0 && (
            <div className="note note-warn" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 4 }}>
              <strong style={{ fontSize: 13 }}>Dejarás de tener:</strong>
              <ul style={{ margin: 0, paddingLeft: 18, fontSize: 13 }}>
                {pierde.map((t) => <li key={t}>{t}</li>)}
              </ul>
            </div>
          )}
          {error && <p role="alert" style={{ fontSize: 13, color: 'var(--c-danger)', margin: 0 }}>{error}</p>}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button type="button" variant={terminaPrueba ? 'outline' : 'primary'} onClick={confirmar} disabled={pending} className="rounded-adm-full">
              {pending ? 'Guardando…'
                : terminaPrueba ? 'Terminar prueba y volver a Gratis'
                : cambiaPrueba ? `Probar ${PLANS[elegido].name}`
                : iniciaPrueba ? 'Iniciar prueba' : `Confirmar cambio a ${PLANS[elegido].name}`}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setElegido(null)} disabled={pending}>Cancelar</Button>
          </div>
        </Card>
      )}
      {hecho && <p role="status" style={{ fontSize: 13, color: 'var(--c-ok)', margin: '10px 0 0', fontWeight: 600 }}>{hecho}</p>}
    </Section>
  );
}
