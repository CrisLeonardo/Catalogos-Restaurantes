'use client';

/* Un pedido programado que espera su hora (maqueta aprobada el 2026-12-24):
   la hora en grande, qué pasa mientras tanto y sus pasos. La comparten
   «Pedidos» y el enlace de seguimiento. */

import { Icon } from '@/components/icons-carta';
import { etiquetaDia, hora12 } from '@/lib/programados';
import { pasosDelProgramado } from '@/lib/pedido/seguimiento';
import type { PublicOrder } from '@/lib/actions/orders';

const ICONO: Record<string, string> = { recibido: 'receipt', aceptado: 'thumbsUp', preparando: 'cocina', listo: 'bag', camino: 'truck' };

export default function ProgramadoEnEspera({ pedido, local, textos }: {
  pedido: PublicOrder;
  local: string;
  textos: { listoRecoger: string; camino: string };
}) {
  if (!pedido.programadoPara) return null;
  const zona = pedido.zona || 'America/Guatemala';
  const cuando = new Date(pedido.programadoPara);
  const aceptado = !!pedido.programadoAceptado;
  const pasos = pasosDelProgramado({ orderType: pedido.orderType, createdAt: pedido.createdAt, aceptado, prepararDesde: pedido.prepararDesde }, textos, zona);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <div>
        <h2 className="t-display" style={{ fontSize: 32, lineHeight: 1.1, margin: 0, color: 'var(--u-text)' }}>
          {etiquetaDia(cuando, new Date(), zona)}<br />{hora12(cuando, zona)}
        </h2>
        <p style={{ margin: '8px 0 0', fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-2)', lineHeight: 1.45 }}>
          {aceptado
            ? `Puedes cerrar esta pantalla. ${pedido.orderType === 'DELIVERY' ? 'Te llega a tu hora.' : 'Ven a recogerlo a tu hora.'}`
            : `Esperando que ${local} lo acepte. Te avisamos aquí.`}
        </p>
      </div>

      <ol aria-label="Etapas del pedido" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
        {pasos.map((paso) => {
          const hecho = paso.estado === 'hecho';
          const activo = paso.estado === 'activo';
          return (
            <li key={paso.clave} aria-current={activo ? 'step' : undefined} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <span aria-hidden style={{
                width: 34, height: 34, borderRadius: 11, flexShrink: 0, display: 'grid', placeItems: 'center',
                background: activo ? 'var(--brand-accent)' : hecho ? 'var(--u-text)' : 'transparent',
                color: activo ? 'var(--brand-on-accent, #fff)' : hecho ? 'var(--brand-bg)' : 'var(--u-text-3)',
                border: activo || hecho ? 'none' : '1px solid var(--u-hair-2)',
              }}>
                <Icon name={hecho ? 'check' : ICONO[paso.clave] ?? 'check'} size={15} strokeWidth={hecho ? 2.6 : 1.5} />
              </span>
              <span style={{ fontSize: 'var(--m-fs-sm)', lineHeight: 1.3 }}>
                <span style={{ display: 'block', fontWeight: activo ? 700 : 600, color: hecho || activo ? 'var(--u-text)' : 'var(--u-text-3)' }}>{paso.label}</span>
                {paso.detalle && <span style={{ display: 'block', fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)' }}>{paso.detalle}</span>}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
