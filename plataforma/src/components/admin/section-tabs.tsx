'use client';

import { usePathname as useRealPathname } from 'next/navigation';
import { panelBaseFrom, panelHref } from '@/lib/panel-links';

import { useEffect, useRef } from 'react';
import Link from '@/components/admin/link-intencion';
import { useLinkStatus } from 'next/link';

/* Mientras abre la pestaña tocada, una raya bajo su nombre. Cambiar de
   Ahora a Tomar pedido o a Cocina cambia de armazón y puede tardar: sin
   esto el toque no respondía nada (auditoría 12-dic, P1-12). Ocupa siempre
   su sitio, solo cambia la opacidad: no mueve el texto. */
function PestanaPendiente() {
  const { pending } = useLinkStatus();
  return <span aria-hidden className="admin-tab-pending" data-pending={pending ? '1' : '0'} />;
}

import { Icon } from '@/components/icons';
import { isActivePath, type NavGroup } from '@/lib/admin-nav';

/* ============================================================
   PESTAÑAS DE SECCIÓN (rediseño 2026-08-21, Fase 3)
   ------------------------------------------------------------
   Lo que antes eran entradas sueltas de la barra lateral ahora son
   pestañas dentro de su grupo. Cocina, Mesas y Tomar pedidos no son
   seis sitios distintos: son cuatro caras de "Pedidos".

   Las pestañas BLOQUEADAS se quedan a la vista, con candado. Es
   deliberado y es donde se movió la venta: en la barra lateral un
   candado era ruido en medio del trabajo del día; aquí aparece justo
   cuando el dueño está buscando esa función, que es cuando la frase
   "esto es lo que hace y cuánto cuesta" significa algo.

   No se pinta la fila si el grupo tiene una sola pestaña: una
   pestaña sola no es una elección, es un adorno.
   ============================================================ */

interface Props {
  group: NavGroup;
  pathname: string;
  /** Vista previa del super admin: se ve todo, no navega. */
  preview?: boolean;
}

export default function SectionTabs({ group, pathname, preview = false }: Props) {
  /* `pathname` llega ya normalizado a la ruta interna (`/admin/...`) para que
     `isActivePath` siga valiendo; el prefijo del origen único se saca aparte,
     de la ruta real del navegador. Ver lib/panel-links.ts. */
  const base = panelBaseFrom(useRealPathname());
  const ref = useRef<HTMLElement>(null);

  /* En un teléfono cinco pestañas no caben (484 px de pestañas en 347 px de
     barra), así que la fila se desplaza. Sin esto se podía aterrizar en
     "Proveedores" con la pestaña activa fuera de cuadro: la pantalla decía
     una cosa y la barra enseñaba otra. Solo se toca el scroll HORIZONTAL de
     la propia fila — nunca el de la página. */
  useEffect(() => {
    const box = ref.current;
    if (!box || box.scrollWidth <= box.clientWidth) return;
    const active = box.querySelector<HTMLElement>('[data-active="1"]');
    if (!active) return;
    box.scrollLeft = active.offsetLeft - (box.clientWidth - active.offsetWidth) / 2;
  }, [pathname]);

  if (group.index || group.items.length < 2) return null;

  return (
    // Son enlaces entre pantallas: navegación con `aria-current`, no un
    // `tablist` (que exige hijos `tab` y el lector anunciaba vacío). LZ-12.
    <nav className="admin-tabs" aria-label={group.label} ref={ref}>
      {group.items.map((it) => {
        // «Mesas» lleva a servicio; el tablero de Mesas cuenta como la misma pestaña.
        const active = isActivePath(pathname, it.href)
          || (it.href === '/admin/mesero' && isActivePath(pathname, '/admin/mesas'));
        const content = (
          <>
            <span>{it.label}</span>
            {it.locked && <Icon name="key" size={12} aria-hidden />}
          </>
        );
        if (preview) {
          return (
            <span key={it.href} className="admin-tab" data-active={active ? '1' : '0'} data-locked={it.locked ? '1' : '0'}>
              {content}
            </span>
          );
        }
        return (
          <Link
            key={it.href}
            href={panelHref(base, it.locked ? '/admin/suscripcion' : it.href)}
            className="admin-tab press"
            data-active={active ? '1' : '0'}
            data-locked={it.locked ? '1' : '0'}
            data-tour-step={it.key}
            aria-current={active ? 'page' : undefined}
            title={it.locked ? `${it.label} no está en tu plan — mira qué incluye` : undefined}
          >
            {content}
            <PestanaPendiente />
          </Link>
        );
      })}
    </nav>
  );
}
