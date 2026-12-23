'use client';

/* Ahora · Mesas · Cocina, dentro de la barra de arriba.
   ------------------------------------------------------------------
   Maqueta aprobada: docs/diseno/pedidos-restaurante-vivo (22-dic-2026).
   Antes eran una segunda franja debajo del título. Aquí cada una lleva
   cuántos pide a alguien, y en la PC «Tomar pedido» está siempre a mano
   (en el teléfono es el «+» de la barra de abajo). */

import { usePathname as useRealPathname } from 'next/navigation';
import { useLinkStatus } from 'next/link';
import Link from '@/components/admin/link-intencion';
import { Icon } from '@/components/icons';
import { isActivePath, RUTA_TOMAR_PEDIDO, type NavGroup } from '@/lib/admin-nav';
import { panelBaseFrom, panelHref } from '@/lib/panel-links';
import { useBarraPedidos } from './barra';

const CUENTA = { '/admin/pedidos': 'ahora', '/admin/mesas': 'mesas', '/admin/mesero': 'mesas', '/admin/cocina': 'cocina' } as const;
const DICE = {
  ahora: (n: number) => `${n} ${n === 1 ? 'pedido en curso' : 'pedidos en curso'}`,
  mesas: (n: number) => (n === 1 ? '1 mesa te espera' : `${n} mesas te esperan`),
  cocina: (n: number) => `${n} en cocina`,
};

/** Mientras abre la pestaña tocada: cambiar a Cocina cambia de armazón y puede tardar. */
function Abriendo() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className="admin-tab-pending" data-pending={pending ? '1' : '0'} />;
}

export default function PestanasDePedidos({ group, pathname, preview = false }: { group: NavGroup; pathname: string; preview?: boolean }) {
  const base = panelBaseFrom(useRealPathname());
  const conteos = useBarraPedidos();
  const enSalon = isActivePath(pathname, '/admin/mesas') || isActivePath(pathname, RUTA_TOMAR_PEDIDO);
  return (
    <nav className="pase-tabs" aria-label={group.label}>
      {group.items.filter((it) => !it.accion).map((it) => {
        const cual = CUENTA[it.href as keyof typeof CUENTA];
        // Tomar pedido se abre desde Mesas: su pestaña sigue marcada.
        const activa = isActivePath(pathname, it.href) || (cual === 'mesas' && enSalon);
        const n = cual && !it.locked ? conteos[cual] ?? 0 : 0;
        const dentro = (
          <>
            {it.label}
            {n > 0 && <span className="pase-tabs-n"><span aria-hidden>{n > 99 ? '99+' : n}</span><span className="sr-only">, {DICE[cual](n)}</span></span>}
            {it.locked && <Icon name="key" size={12} aria-hidden />}
          </>
        );
        if (preview) return <span key={it.href} className="pase-tab" data-activa={activa ? '1' : undefined}>{dentro}</span>;
        return (
          <Link
            key={it.href}
            href={panelHref(base, it.locked ? '/admin/suscripcion' : it.href)}
            className="pase-tab"
            data-activa={activa ? '1' : undefined}
            data-locked={it.locked ? '1' : undefined}
            data-tour-step={it.key}
            aria-current={activa ? 'page' : undefined}
            title={it.locked ? `${it.label} no está en tu plan — mira qué incluye` : undefined}
          >
            {dentro}
            <Abriendo />
          </Link>
        );
      })}
    </nav>
  );
}

/** «Tomar pedido» de la PC. Con una mesa elegida en Mesas, empieza con ella. */
export function BotonTomarPedido() {
  const base = panelBaseFrom(useRealPathname());
  const { mesa } = useBarraPedidos();
  const href = panelHref(base, RUTA_TOMAR_PEDIDO);
  return (
    <Link href={mesa ? `${href}?mesa=${mesa}&vista=carta&volver=salon` : href} className="pase-boton" data-pri>
      <Icon name="plus" size={18} strokeWidth={2.2} />
      Tomar pedido
    </Link>
  );
}
