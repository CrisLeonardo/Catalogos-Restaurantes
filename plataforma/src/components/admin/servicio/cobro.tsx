'use client';

/* LAS PIEZAS DE COBRAR
   ------------------------------------------------------------------
   Las mismas en la mesa, en «para llevar», en Ahora y en Caja: el total
   en grande, cómo pagan, con cuánto y el vuelto. Quien aprende a cobrar en
   una pantalla ya sabe cobrar en las demás. */

import type { ReactNode } from 'react';
import { Icon } from '@/components/icons';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { PAYMENT_LABEL, PAYMENT_METHODS, type PaymentMethod } from '@/lib/payment-method';
import { leerMonto } from '@/lib/money';
import type { PagoCobro } from '@/lib/cobro-intento';
import css from './cobro.module.css';

export const centavos = (n: number) => Math.round(n * 100);

export function leerCentavos(valor: string): number | null {
  const v = valor.trim();
  const conMiles = /^[1-9]\d{0,2}(?:,\d{3})+(?:\.\d{1,2})?$/.test(v);
  if (!conMiles && !/^\d{1,8}(?:[.,]\d{1,2})?$/.test(v)) return null;
  return centavos(leerMonto(v));
}

/** Los billetes con los que alguien pagaría ese total. */
export function billetes(total: number): number[] {
  const out = new Set<number>();
  for (const paso of [50, 100, 200, 500]) {
    const arriba = Math.ceil(total / paso) * paso;
    if (arriba > total) out.add(arriba);
  }
  return [...out].sort((a, b) => a - b).slice(0, 3);
}

/** «en efectivo»: el botón dice CON QUÉ se cobra (EH-07). */
export const conQue = (m: PaymentMethod | 'mixto') =>
  m === 'mixto' ? 'en pago mixto' : m === 'CASH' ? 'en efectivo' : m === 'CARD' ? 'con tarjeta' : 'por transferencia';

/** Con qué pagaron, para el aviso de «cobrado». */
export const conQuePagaron = (pagos: readonly PagoCobro[]) =>
  pagos.length === 1 ? conQue(pagos[0].method) : conQue('mixto');

/** El vuelto que hay que entregar, en quetzales. */
export const vueltoDe = (pagos: readonly PagoCobro[]) =>
  pagos.reduce((s, p) => s + (p.cashReceived != null ? Math.max(0, centavos(p.cashReceived) - centavos(p.amount)) : 0), 0) / 100;

export function HojaDeCobro({ label, total, antes, debajo, volver, onClose, footer, children }: {
  label: string;
  /** Lo que falta cobrar, ya escrito. */
  total: string;
  /** Lo que se debía antes del descuento que se está eligiendo. */
  antes?: string;
  debajo?: ReactNode;
  /** Viene de otra hoja: «Volver al cobro». */
  volver?: string;
  onClose: () => void;
  footer: ReactNode;
  children: ReactNode;
}) {
  return (
    <HojaOperativa
      label={label}
      className={css.hoja}
      onClose={onClose}
      volver={!!volver}
      closeLabel={volver}
      resumen={<>
        <p className={css.grande}>
          <span className="sr-only">Por cobrar </span>{total}
          {antes && <s><span className="sr-only">, antes </span>{antes}</s>}
        </p>
        {debajo && <p className={css.debajo}>{debajo}</p>}
      </>}
      footer={<div className={css.pie}>{footer}</div>}
    >
      <div className={css.cuerpo}>{children}</div>
    </HojaOperativa>
  );
}

export function Metodos<M extends PaymentMethod | 'mixto'>({ valor, conMixto = false, disabled, onElegir }: {
  valor: M; conMixto?: boolean; disabled: boolean; onElegir: (m: M) => void;
}) {
  const opciones = [...PAYMENT_METHODS, ...(conMixto ? ['mixto' as const] : [])] as M[];
  return (
    <div className={`pase-seg ${css.seg}`} role="group" aria-label="Forma de pago">
      {opciones.map((m) => (
        <button key={m} type="button" aria-pressed={valor === m} disabled={disabled} onClick={() => onElegir(m)}
          aria-label={m === 'mixto' ? 'Pago mixto' : undefined} title={m === 'mixto' ? 'Con dos formas de pago' : undefined}>
          {m === 'mixto' ? 'Mixto' : PAYMENT_LABEL[m as PaymentMethod]}
        </button>
      ))}
    </div>
  );
}

/** «¿Con cuánto paga?»: el total exacto, los billetes de siempre u otro. */
export function Efectivo({ total, recibido, setRecibido, disabled, redondear, money }: {
  /** Lo que se paga en efectivo, en centavos. */
  total: number;
  recibido: string;
  setRecibido: (v: string) => void;
  disabled: boolean;
  redondear: (n: number) => string;
  money: (n: number) => string;
}) {
  const cent = leerCentavos(recibido);
  const opciones = [total / 100, ...billetes(total / 100)];
  const deBoton = cent != null && opciones.some((v) => centavos(v) === cent);
  return (
    <div>
      <p className={css.etiqueta}>¿Con cuánto paga?</p>
      <div className={css.billetes}>
        {opciones.map((v, i) => (
          <button key={v} type="button" className="pase-boton" aria-pressed={cent === centavos(v)} disabled={disabled}
            title={i === 0 ? money(v) : undefined} onClick={() => setRecibido(String(v))}>
            {i === 0 ? 'Exacto' : redondear(v)}
          </button>
        ))}
        <input className={css.campo} inputMode="decimal" autoComplete="off" maxLength={11} placeholder="Otro" aria-label="Efectivo recibido"
          data-de-boton={deBoton || undefined} value={recibido} onChange={(e) => setRecibido(e.target.value)} disabled={disabled} />
      </div>
      {recibido.trim() !== '' && (cent == null || cent < total) && (
        <p className={css.mal} style={{ marginTop: 8 }} role="alert">{cent == null
          ? 'Escribe una cantidad con hasta dos decimales.'
          : `Faltan ${money((total - cent) / 100)} en efectivo.`}</p>
      )}
    </div>
  );
}

/** El vuelto, siempre en su lugar para que el botón no se mueva. */
export function Vuelto({ total, recibido, money }: { total: number; recibido: string; money: (n: number) => string }) {
  const cent = leerCentavos(recibido);
  const sin = cent == null || cent < total;
  return (
    <p className={css.vuelto} role="status" data-sin={sin || undefined} style={{ margin: 0 }}>
      <span>Vuelto</span><strong>{sin ? '—' : money((cent - total) / 100)}</strong>
    </p>
  );
}

export function CampoImporte({ label, value, onChange, disabled }: {
  label: string; value: string; onChange: (value: string) => void; disabled: boolean;
}) {
  return (
    <label className={css.rotulo}>
      {label}
      <input className={css.campo} inputMode="decimal" autoComplete="off" maxLength={11}
        value={value} onChange={(e) => onChange(e.target.value)} disabled={disabled} />
    </label>
  );
}

/** Ya entró el dinero: lo que hay que entregar, en grande. */
export function HojaCobrado({ titulo, vuelto, detalle, falta, onListo, onImprimir, onSeguir }: {
  /** «Mesa 7 cobrada» */
  titulo: string;
  /** «Q22.00», si hay que entregar vuelto. */
  vuelto: string | null;
  /** «Q178.00 con tarjeta» */
  detalle: string;
  /** Lo que la mesa todavía debe, si fue solo una parte. */
  falta?: string | null;
  onListo: () => void;
  onImprimir?: () => void;
  onSeguir?: () => void;
}) {
  return (
    <HojaOperativa
      label={titulo}
      className={`${css.hoja} ${css.final}`}
      onClose={onListo}
      footer={(
        <div className={css.pie}>
          {onSeguir && <button type="button" className="pase-boton" data-pri data-alto style={{ gridColumn: '1 / -1' }} onClick={onSeguir}>Cobrar lo que falta</button>}
          <button type="button" className="pase-boton" data-pri={!onSeguir || undefined} data-alto onClick={onListo}
            style={onImprimir ? undefined : { gridColumn: '1 / -1' }}>Listo</button>
          {onImprimir && <button type="button" className="pase-boton" data-alto onClick={onImprimir}>Imprimir recibo</button>}
        </div>
      )}
    >
      <div className={css.listo} role="status">
        <span aria-hidden><Icon name="check" size={26} /></span>
        <h3>{titulo}</h3>
        {vuelto ? <><p>Entrega de vuelto</p><strong className={css.grande}>{vuelto}</strong></> : <p>{detalle}</p>}
        {falta && <p>La mesa sigue abierta · faltan {falta}</p>}
      </div>
    </HojaOperativa>
  );
}
