'use client';

import { startTransition, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { comoVaMiPago } from '@/lib/actions/pago-en-linea';
import { Card } from '@/components/ui/card';
import { Icon } from '@/components/icons';

/* ============================================================
   DE VUELTA DE RECURRENTE — «¿ya quedó?»
   ------------------------------------------------------------
   El dueño vuelve con `?pago=<id>`. El aviso de Recurrente suele llegar
   antes que él, pero no siempre: aquí se pregunta unas veces y mientras
   tanto no se le enseña otra vez el botón de pagar. El resultado aparece
   junto con los cobros ya al día, nunca «recibimos tu pago» con el cobro
   todavía pendiente debajo.
   ============================================================ */

const INTENTOS = 5;
const ESPERA_MS = 2500;

type Estado = 'confirmando' | 'pagado' | 'por-revisar' | 'sin-confirmar' | 'nada';

const TEXTO = {
  confirmando: { icono: 'rotate', titulo: 'Confirmando tu pago…', detalle: 'Toma unos segundos.', tono: null },
  pagado: { icono: 'checkCircle', titulo: 'Recibimos tu pago', detalle: 'Tu recibo queda en el historial de cobros.', tono: 'ok' },
  'por-revisar': {
    icono: 'clock', titulo: 'Recibimos tu pago y lo estamos revisando',
    detalle: 'No vuelvas a pagar: te escribimos si hace falta algo.', tono: 'warn',
  },
  'sin-confirmar': {
    icono: 'clock', titulo: 'Todavía no vemos tu pago',
    detalle: 'Si ya pagaste, no pagues otra vez: aparece aquí en unos minutos.', tono: 'warn',
  },
} as const;

export default function VueltaDePago({ pagoId, children }: { pagoId: string; children: React.ReactNode }) {
  const router = useRouter();
  const [estado, setEstado] = useState<Estado>('confirmando');

  useEffect(() => {
    let vivo = true;
    let reloj: ReturnType<typeof setTimeout>;
    async function preguntar(intento: number) {
      const r = await comoVaMiPago(pagoId).catch(() => 'error' as const);
      if (!vivo) return;
      if ((r === 'sin-pagar' || r === 'error') && intento < INTENTOS) {
        reloj = setTimeout(() => preguntar(intento + 1), ESPERA_MS);
        return;
      }
      startTransition(() => {
        // «En camino» lo dice la tarjeta de pago, que llega con los cobros.
        setEstado(r === 'pagado' || r === 'por-revisar' ? r : r === 'sin-pagar' || r === 'error' ? 'sin-confirmar' : 'nada');
        if (r !== 'error' && r !== 'desconocido') router.refresh();
      });
    }
    preguntar(1);
    return () => { vivo = false; clearTimeout(reloj); };
  }, [pagoId, router]);

  const t = estado === 'nada' ? null : TEXTO[estado];
  return (
    <>
      {t && (
        <Card
          className="flex items-start gap-3 p-5" role="status"
          style={t.tono ? { border: `1px solid var(--c-${t.tono}-line)` } : undefined}
        >
          <Icon
            name={t.icono} size={20} className={estado === 'confirmando' ? 'motion-safe:animate-spin' : undefined}
            style={{ color: t.tono ? `var(--c-${t.tono})` : 'var(--u-text-3)', flexShrink: 0, marginTop: 2 }}
          />
          <div>
            <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--u-text)', lineHeight: 1.3 }}>{t.titulo}</div>
            <div style={{ fontSize: 13, color: 'var(--u-text-3)', marginTop: 2, lineHeight: 1.5 }}>{t.detalle}</div>
          </div>
        </Card>
      )}
      {estado !== 'confirmando' && children}
    </>
  );
}
