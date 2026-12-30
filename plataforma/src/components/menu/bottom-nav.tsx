'use client';

import type { ReactNode } from 'react';
import { Icon } from '@/components/icons-carta';
import styles from './bottom-nav.module.css';

/** Alto de la navegación y su separación inferior, sin safe area. */
export const NAV_HEIGHT = 76;
export type NavTab = 'menu' | 'pedidos' | 'fidelidad' | 'cuenta';

/** Lo que lleva el comensal, dicho en la barra flotante encima de la navegación. */
export interface PedidoEnBarra {
  count: number;
  importe: string;
  /** «Ver carrito» / «Ver pedido» (textos del tema). */
  label: string;
  /** Nombre accesible completo: «Ver carrito · 2 platillos · Q80.00». */
  ariaLabel: string;
  /** Puntos estimados que sumará este pedido (0 = no mostrar). */
  puntosGanar?: number;
  onOpen: () => void;
}

interface Props {
  active: NavTab;
  ordersEnabled: boolean;
  loyaltyOn: boolean;
  onSelectMenu: () => void;
  onSelectPedidos: () => void;
  onSelectFidelidad: () => void;
  onSelectCuenta: () => void;
  /** Bolsa flotante encima de los 4 tabs (los tabs NUNCA ocultan sus nombres). */
  pedido?: PedidoEnBarra | null;
  /** Un pedido confirmado que el restaurante todavía no tiene: va donde va
      la bolsa, encima de las pestañas. */
  aviso?: ReactNode;
  /** Opcional: si no vive en la cápsula superior (p. ej. Vitrina), va aquí. */
  mesero?: ReactNode;
  /** Punto verde en «Pedidos» cuando hay un pedido activo en curso. */
  hasActiveOrder?: boolean;
  /** Punto de acento en «Puntos» cuando ya alcanza para un premio. */
  hasUnlockedReward?: boolean;
}

/* NAVEGACIÓN NATIVA ESTABLE + BOLSA FLOTANTE
   ------------------------------------------------------------
   Las pestañas nunca mutan ni ocultan sus nombres al agregar un platillo.
   Cuando el comensal lleva algo en la bolsa, una barra flotante compacta se
   desliza encima de la navegación con cantidad, puntos a ganar y total, dentro
   del mismo <nav> para mantener la semántica y el foco predecible. */
export default function BottomNav({
  active,
  ordersEnabled,
  loyaltyOn,
  onSelectMenu,
  onSelectPedidos,
  onSelectFidelidad,
  onSelectCuenta,
  pedido = null,
  aviso = null,
  mesero = null,
  hasActiveOrder = false,
  hasUnlockedReward = false,
}: Props) {
  const tabs: Array<{ key: NavTab; label: string; icon: string; action: () => void; dot?: 'ok' | 'accent' }> = [
    { key: 'menu', label: 'Menú', icon: 'home', action: onSelectMenu },
    ...(ordersEnabled ? [{ key: 'pedidos' as NavTab, label: 'Pedidos', icon: 'receipt', action: onSelectPedidos, dot: hasActiveOrder ? 'ok' as const : undefined }] : []),
    ...(loyaltyOn ? [{ key: 'fidelidad' as NavTab, label: 'Puntos', icon: 'star', action: onSelectFidelidad, dot: hasUnlockedReward ? 'accent' as const : undefined }] : []),
    { key: 'cuenta', label: 'Cuenta', icon: 'user', action: onSelectCuenta },
  ];
  const lleva = !!pedido && pedido.count > 0;

  return (
    <nav className={styles.dock} aria-label="Navegación principal">
      <div className={styles.stack}>
        {aviso}
        {lleva && (
          <button
            type="button"
            data-carrito-destino=""
            className={`press ${styles.bagDock}`}
            onClick={pedido!.onOpen}
            aria-label={pedido!.ariaLabel}
          >
            <span className={styles.bagCount}>{pedido!.count}</span>
            <span className={styles.bagText}>
              <span className={styles.bagLabel}>{pedido!.label}</span>
              {!!pedido!.puntosGanar && pedido!.puntosGanar > 0 && (
                <span className={styles.bagSub}>Sumas +{pedido!.puntosGanar} pts</span>
              )}
            </span>
            <span className={styles.bagTotal}>{pedido!.importe}</span>
          </button>
        )}

        <div className={styles.bar}>
          {tabs.map((tab) => {
            const isActive = active === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                className={styles.item}
                onClick={tab.action}
                aria-current={isActive ? 'page' : undefined}
              >
                <span className={styles.mark}>
                  <Icon name={tab.icon} size={19} strokeWidth={isActive ? 2.3 : 1.9} />
                  {tab.dot && !isActive && (
                    <span className={styles.dot} data-tone={tab.dot} aria-hidden />
                  )}
                </span>
                <span className={styles.label}>{tab.label}</span>
              </button>
            );
          })}
          {mesero}
        </div>
      </div>
    </nav>
  );
}
