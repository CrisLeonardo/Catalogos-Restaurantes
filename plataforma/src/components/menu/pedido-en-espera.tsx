'use client';

/* ============================================================
   TU PEDIDO AÚN NO SE ENVÍA
   ------------------------------------------------------------
   Quien confirmó sin señal, cerró y volvió a la carta veía «Ver
   carrito» y nada le decía que el restaurante no tenía su pedido:
   solo se reintentaba al abrir el pago. Ahora la carta lo dice en
   el lugar de la bolsa y lo manda sola al volver la señal, con la
   misma clave (nunca se duplica).

   Pasada media hora se pregunta, pero solo después de consultarlo
   con el servidor: el pedido pudo entrar y perderse la respuesta.
   ============================================================ */

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/components/icons-carta';
import { createOrder } from '@/lib/actions/orders';
import { numeroCorto, type OrderType, type PendingSnapshot } from '@/components/checkout/checkout-model';
import { useCart } from '@/lib/cart-context';
import { isKioskMode } from '@/lib/kiosk';
import { useLocale } from '@/lib/locale/context';
import { contarPaso } from '@/lib/menu/embudo';
import {
  conEspera, getQueuedOrders, pasoLaEspera, pedidoParaRetomar, removeQueuedOrder, saveQueuedOrder, sinLoPedido,
  type QueuedOrder,
} from '@/lib/order-queue';
import { anotarPedidoEnviado } from '@/lib/pedido-enviado';
import { useThemeConfig, useThemeContent } from '@/lib/theme/context';
import { formatPrice } from '@/lib/theme/resolve';
import styles from './pedido-en-espera.module.css';

const REINTENTO_MS = 15_000;
/** «Pedido enviado» se quita solo: lo que sigue ya se ve en «Pedidos». */
const ENVIADO_MS = 12_000;

type Paso =
  | { paso: 'sin'; vencido: boolean }
  | { paso: 'enviando'; vencido: boolean }
  | { paso: 'tarde' }
  | { paso: 'enviado'; numero: string }
  | { paso: 'rechazado'; causa: string };

export interface PedidoEnEspera {
  estado: Paso;
  total: number;
  tipo: OrderType | null;
  /** Lo que hay en el carrito ya va en ese pedido: la bolsa no se enseña. */
  ocupaLaBolsa: boolean;
  enviar: () => void;
  descartar: () => void;
  cerrar: () => void;
}

export function usePedidoEnEspera({ restaurantId, activo, onEnviado }: {
  restaurantId?: string;
  /** Apagado con el carrito abierto: ahí lo atiende el propio pago. */
  activo: boolean;
  onEnviado: () => void;
}): PedidoEnEspera | null {
  const { items, ponerTodo, clearCart } = useCart();
  const router = useRouter();
  const [actual, setActual] = useState<{ pedido: QueuedOrder; estado: Paso } | null>(null);
  const enCamino = useRef(false);
  const itemsRef = useRef(items);
  const onEnviadoRef = useRef(onEnviado);
  useEffect(() => { itemsRef.current = items; onEnviadoRef.current = onEnviado; });

  /** Intenta mandarlo. `callado`: el reintento de fondo no hace parpadear. */
  const intentar = useCallback(async (callado = false) => {
    // En el kiosko el aparato es de todos: sería el pedido de otra persona.
    if (!restaurantId || enCamino.current || isKioskMode()) return;
    const pedido = pedidoParaRetomar(getQueuedOrders(restaurantId));
    if (!pedido) {
      setActual((a) => (a && (a.estado.paso === 'enviado' || a.estado.paso === 'rechazado') ? a : null));
      return;
    }
    const vencido = pasoLaEspera(pedido);
    const poner = (estado: Paso) => setActual({ pedido, estado });
    if (!navigator.onLine) { poner({ paso: 'sin', vencido }); return; }

    enCamino.current = true;
    if (!callado) poner({ paso: 'enviando', vencido });
    try {
      const result = await createOrder(conEspera(pedido.payload, pedido.queuedAt));
      if (result.caducado) { poner({ paso: 'tarde' }); return; }
      if (result.error) {
        // El servidor no lo quiso (cerrado, agotado…): nadie lo vuelve a
        // mandar solo. El carrito sigue lleno para corregirlo.
        removeQueuedOrder(restaurantId, pedido.clientId);
        if (result.faltabaPropina) router.refresh();
        poner({ paso: 'rechazado', causa: result.error });
        return;
      }
      anotarPedidoEnviado(restaurantId, {
        clientId: pedido.clientId, snapshot: pedido.snapshot as PendingSnapshot, result,
      });
      const quedan = sinLoPedido(itemsRef.current, pedido.payload);
      if (quedan.length > 0) ponerTodo(quedan); else clearCart();
      contarPaso(restaurantId, 'pedido');
      poner({ paso: 'enviado', numero: numeroCorto(result.orderNumber ?? '') });
      onEnviadoRef.current();
    } catch {
      poner({ paso: 'sin', vencido });
    } finally {
      enCamino.current = false;
    }
  }, [restaurantId, ponerTodo, clearCart, router]);

  // Al abrir la carta, al cerrar el carrito y al volver a la pestaña.
  useEffect(() => {
    if (!activo) return;
    void intentar();
    const alVolver = () => { if (!document.hidden) void intentar(true); };
    const conSenal = () => void intentar();
    document.addEventListener('visibilitychange', alVolver);
    window.addEventListener('online', conSenal);
    return () => {
      document.removeEventListener('visibilitychange', alVolver);
      window.removeEventListener('online', conSenal);
    };
  }, [activo, intentar]);

  const paso = actual?.estado.paso;
  useEffect(() => {
    if (!activo) return;
    // De respaldo: el evento «online» no siempre llega (Safari en iPhone).
    if (paso === 'sin') {
      const t = setInterval(() => void intentar(true), REINTENTO_MS);
      return () => clearInterval(t);
    }
    if (paso === 'enviado') {
      const t = setTimeout(() => { setActual(null); void intentar(); }, ENVIADO_MS);
      return () => clearTimeout(t);
    }
  }, [activo, paso, intentar]);

  if (!activo || !actual || !restaurantId) return null;
  const { pedido, estado } = actual;
  const snapshot = pedido.snapshot as PendingSnapshot | undefined;
  return {
    estado,
    total: pedido.total ?? snapshot?.totalSnapshot ?? 0,
    tipo: snapshot?.orderTypeSnapshot ?? null,
    ocupaLaBolsa: estado.paso !== 'enviado' && sinLoPedido(items, pedido.payload).length === 0,
    /** «Enviar» lo confirma otra vez: la media hora empieza de nuevo. */
    enviar: () => {
      saveQueuedOrder(restaurantId, { ...pedido, queuedAt: new Date().toISOString() });
      void intentar();
    },
    descartar: () => {
      removeQueuedOrder(restaurantId, pedido.clientId);
      setActual(null);
      void intentar();
    },
    cerrar: () => setActual(null),
  };
}

export function AvisoPedidoEnEspera({ espera, onVer, onSeguir, columna = false }: {
  espera: PedidoEnEspera;
  /** Abre el pedido: en espera, o el carrito para corregirlo. */
  onVer: () => void;
  /** Abre «Pedidos». */
  onSeguir: () => void;
  /** En la columna «Tu pedido» de la PC. */
  columna?: boolean;
}) {
  const config = useThemeConfig();
  const content = useThemeContent();
  const { locale } = useLocale();
  const es = locale !== 'en';
  const { estado, total, tipo } = espera;
  const importe = formatPrice(total, config);
  const para = tipo === 'DELIVERY' ? content.checkout.delivery : tipo === 'PICKUP' ? content.checkout.pickup
    : tipo === 'DINE_IN' ? content.checkout.dineIn : null;

  const { titulo, detalle } = (() => {
    switch (estado.paso) {
      case 'sin': return {
        titulo: es ? 'Tu pedido aún no se envía' : 'Your order hasn’t been sent yet',
        detalle: estado.vencido
          ? (es ? 'Al volver la señal te preguntamos' : 'We’ll ask you when you’re back online')
          : (es ? 'Sale solo al volver la señal' : 'It sends itself when you’re back online'),
      };
      case 'enviando': return {
        titulo: estado.vencido ? (es ? 'Revisando tu pedido…' : 'Checking your order…') : (es ? 'Enviando tu pedido…' : 'Sending your order…'),
        detalle: [importe, para].filter(Boolean).join(' · '),
      };
      case 'tarde': return {
        titulo: es ? 'Tu pedido no se envió' : 'Your order wasn’t sent',
        detalle: `${importe} · ${es ? '¿Todavía lo quieres?' : 'Do you still want it?'}`,
      };
      case 'enviado': return {
        titulo: es ? 'Pedido enviado' : 'Order sent',
        detalle: estado.numero ? `${es ? 'Es el' : 'It’s'} ${estado.numero}` : importe,
      };
      case 'rechazado': return { titulo: es ? 'Tu pedido no se envió' : 'Your order wasn’t sent', detalle: estado.causa };
    }
  })();

  return (
    <div className={styles.aviso} role="status" data-pedido-en-espera={estado.paso} data-columna={columna || undefined}>
      {estado.paso === 'enviando' ? <span className={styles.gira} aria-hidden />
        : estado.paso === 'sin' ? <Icon name="clock" size={20} />
          : estado.paso === 'enviado' ? <Icon name="check" size={20} /> : null}
      <span className={styles.texto}>
        <span className={styles.titulo}>{titulo}</span>
        <span className={styles.detalle}>{detalle}</span>
      </span>
      {estado.paso === 'sin' && (
        <button type="button" className={styles.boton} onClick={onVer}>{es ? 'Ver' : 'View'}</button>
      )}
      {estado.paso === 'rechazado' && (
        <button type="button" className={styles.boton} onClick={() => { espera.cerrar(); onVer(); }}>{es ? 'Revisar' : 'Review'}</button>
      )}
      {estado.paso === 'enviado' && (
        <button type="button" className={styles.boton} onClick={() => { espera.cerrar(); onSeguir(); }}>{es ? 'Seguirlo' : 'Track it'}</button>
      )}
      {estado.paso === 'tarde' && (
        <>
          <button type="button" className={styles.boton} onClick={espera.descartar}>No</button>
          <button type="button" className={styles.boton} data-principal onClick={espera.enviar}>{es ? 'Enviar' : 'Send'}</button>
        </>
      )}
    </div>
  );
}
