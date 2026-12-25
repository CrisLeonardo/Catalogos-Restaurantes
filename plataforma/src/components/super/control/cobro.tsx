'use client';

/* Un cobro y lo que se hace con él: el recibo, recordarlo, registrar el pago
   o anularlo. Sirve igual en la ficha y en la pantalla de Cobros. */

import { useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { useToastManager } from '@/components/ui/toast';
import { createManualInvoice, generateMonthlyForRestaurant, generateProrate, generateSetupInvoice, markInvoicePaid, markInvoiceUnpaid, voidInvoice } from '@/lib/actions/billing';
import { hoyEnGuatemala } from '@/lib/cobro-fechas';
import { downloadReceipt } from '@/lib/receipt';
import type { CobroEnFila } from '@/lib/super/cobros';
import Formulario, { useAccion } from './formulario';
import { dinero, Vacio } from './piezas';
import Pregunta from './pregunta';
import s from './control.module.css';

export type LocalDelCobro = { id: string; nombre: string; whatsapp: string | null };

const METODOS = ['Transferencia', 'Efectivo', 'Depósito', 'Tarjeta', 'Otro'];

function recordatorio(c: CobroEnFila, local: LocalDelCobro): string {
  const que = `${c.titulo[0].toLowerCase()}${c.titulo.slice(1)}`;
  return c.estado === 'vencido'
    ? `Hola, te saluda Leogin. Tu ${que} de ${local.nombre}, por ${dinero(c.monto, c.moneda)}, ya venció. ¿Me confirmas cuándo puedes pagarla? Si ya la pagaste, mándame el comprobante y la reviso.`
    : `Hola, te saluda Leogin. Te recuerdo tu ${que} de ${local.nombre}, por ${dinero(c.monto, c.moneda)}. ${c.detalle}. Si ya la pagaste, mándame el comprobante y la reviso.`;
}

export function FilaDeCobro({ cobro: c, local, conNombre }: { cobro: CobroEnFila; local: LocalDelCobro; conNombre?: boolean }) {
  const toast = useToastManager();
  const [abierto, setAbierto] = useState<'pagar' | 'anular' | null>(null);

  async function recibo() {
    try {
      await downloadReceipt({
        folio: c.id.slice(0, 8).toUpperCase(), restaurantName: local.nombre, concept: c.titulo, period: c.periodo,
        amount: c.monto, currency: c.moneda, paidAt: c.pagadoEn ?? new Date().toISOString(), paymentMethod: c.metodo,
      });
    } catch { toast.add({ title: 'No se pudo generar el recibo.', type: 'error' }); }
  }

  return (
    <li className={s.lin}>
      <div>
        {conNombre ? <><b><Link className={s.limpio} href={`/super/restaurantes/${local.id}/cobro`}>{local.nombre}</Link></b><small>{c.titulo}</small></> : <b>{c.titulo}</b>}
        <small className={s.estado} data-tono={c.estado === 'vencido' ? 'ojo' : undefined}>{c.detalle}</small>
      </div>
      <span className={s.importe} data-anulado={c.estado === 'anulado' ? '' : undefined}>{dinero(c.monto, c.moneda)}</span>
      {c.estado === 'pagado' && (
        <>
          <button type="button" className={s.boton} onClick={() => void recibo()}>Recibo</button>
          <button type="button" className={`${s.boton} ${s.suave}`} onClick={() => setAbierto('anular')}>Deshacer</button>
        </>
      )}
      {c.estado === 'revisar' && <Link className={`${s.boton} ${s.principal}`} href="/super/cobros?ver=revisar">Revisar pago</Link>}
      {(c.estado === 'vencido' || c.estado === 'pendiente') && (
        <>
          {local.whatsapp && (
            <a className={s.boton} href={`https://wa.me/${local.whatsapp}?text=${encodeURIComponent(recordatorio(c, local))}`} target="_blank" rel="noopener noreferrer">
              <Icon name="whatsapp" size={18} strokeWidth={1.5} />Recordar
            </a>
          )}
          <button type="button" className={`${s.boton} ${c.estado === 'vencido' ? s.principal : ''}`} onClick={() => setAbierto('pagar')}>Registrar pago</button>
          {/* En la lista de todos no va en cada fila: se anula desde la ficha del local. */}
          {!conNombre && <button type="button" className={`${s.boton} ${s.suave}`} onClick={() => setAbierto('anular')}>Anular</button>}
        </>
      )}
      {abierto === 'pagar' && <HojaDePago cobro={c} local={local} alCerrar={() => setAbierto(null)} />}
      {abierto === 'anular' && <Anular cobro={c} local={local} alCerrar={() => setAbierto(null)} />}
    </li>
  );
}

function HojaDePago({ cobro: c, local, alCerrar }: { cobro: CobroEnFila; local: LocalDelCobro; alCerrar: () => void }) {
  const [metodo, setMetodo] = useState(METODOS[0]);
  const form = `pago-${c.id}`;
  return (
    <HojaOperativa
      className={s.hoja} label="Registrar pago" onClose={alCerrar} resumen={`${local.nombre}. ${c.titulo}`}
      footer={<button type="submit" form={form} className={`${s.boton} ${s.principal}`}>Registrar pago</button>}
    >
      <Formulario
        id={form} clase={s.pila} accion={markInvoicePaid} alTerminar={alCerrar} aviso="Pago registrado"
        campos={{ invoiceId: c.id, restaurantId: c.restaurantId, payment_method: metodo }}
      >
        {() => (
          <>
            <label className={s.campo}>Cuánto pagó<input name="paid_amount" type="number" inputMode="decimal" min="0" step="0.01" required defaultValue={c.monto} /></label>
            <div>
              <h3 className={s.sub}>Cómo pagó</h3>
              <div className={s.opciones} data-tres="">
                {METODOS.map((m) => <button key={m} type="button" aria-pressed={metodo === m} onClick={() => setMetodo(m)}>{m}</button>)}
              </div>
            </div>
          </>
        )}
      </Formulario>
    </HojaOperativa>
  );
}

function Anular({ cobro: c, local, alCerrar }: { cobro: CobroEnFila; local: LocalDelCobro; alCerrar: () => void }) {
  const pagado = c.estado === 'pagado';
  const form = `anular-${c.id}`;
  return (
    <Pregunta
      titulo={pagado ? '¿Deshacer este pago?' : '¿Anular este cobro?'} alCerrar={alCerrar}
      texto={pagado
        ? `${local.nombre} vuelve a deber ${dinero(c.monto, c.moneda)} de ${c.titulo.toLowerCase()}.`
        : `${local.nombre} deja de deber ${dinero(c.monto, c.moneda)} de ${c.titulo.toLowerCase()}. No se borra: queda anulado con tu motivo.`}
      si={<button type="submit" form={form} className={`${s.boton} ${s.peligro}`}>{pagado ? 'Deshacer el pago' : 'Anular el cobro'}</button>}
    >
      <Formulario
        id={form} clase={s.pila} delicado accion={pagado ? markInvoiceUnpaid : voidInvoice} alTerminar={alCerrar}
        campos={{ invoiceId: c.id, restaurantId: c.restaurantId }}
      >
        {() => <label className={s.campo}>Por qué<input name="motivo" required minLength={3} maxLength={200} autoComplete="off" placeholder={pagado ? 'Era de otro local' : 'Se cobró dos veces'} /></label>}
      </Formulario>
    </Pregunta>
  );
}

/** Los cobros de un cliente. Los anulados van aparte: no son plata. */
export function CobrosDelCliente({ cobros, local, vacio }: { cobros: CobroEnFila[]; local: LocalDelCobro; vacio?: string }) {
  const vivos = cobros.filter((c) => c.estado !== 'anulado');
  const anulados = cobros.filter((c) => c.estado === 'anulado');
  if (!cobros.length) return <Vacio titulo="Todavía no tiene cobros.">{vacio}</Vacio>;
  return (
    <section className={s.tarj}>
      <ul>{vivos.map((c) => <FilaDeCobro key={c.id} cobro={c} local={local} />)}</ul>
      {anulados.length > 0 && (
        <details className={s.mas}>
          <summary><Icon name="chevronRight" size={18} strokeWidth={1.5} />{anulados.length === 1 ? '1 cobro anulado' : `${anulados.length} cobros anulados`}</summary>
          <ul>{anulados.map((c) => <FilaDeCobro key={c.id} cobro={c} local={local} />)}</ul>
        </details>
      )}
    </section>
  );
}

export function NuevoCobro({ local, mensualidad, implementacion, moneda }: { local: LocalDelCobro; mensualidad: number; implementacion: number; moneda: string }) {
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <button type="button" className={s.boton} onClick={() => setAbierto(true)}><Icon name="plus" size={18} strokeWidth={1.5} />Nuevo cobro</button>
      {abierto && <HojaNueva local={local} mensualidad={mensualidad} implementacion={implementacion} moneda={moneda} alCerrar={() => setAbierto(false)} />}
    </>
  );
}

function HojaNueva({ local, mensualidad, implementacion, moneda, alCerrar }: { local: LocalDelCobro; mensualidad: number; implementacion: number; moneda: string; alCerrar: () => void }) {
  const { correr, pendiente, error } = useAccion();
  const directo = (accion: typeof generateProrate) => correr(() => { const f = new FormData(); f.set('restaurantId', local.id); return accion(null, f); }, { alTerminar: alCerrar });
  return (
    <HojaOperativa
      className={s.hoja} label="Nuevo cobro" onClose={alCerrar} resumen={local.nombre}
      footer={<button type="submit" form="nuevo-cobro" className={`${s.boton} ${s.principal}`}>Crear cobro</button>}
    >
      {(mensualidad > 0 || implementacion > 0) && (
        <div>
          <h3 className={s.sub}>De una vez</h3>
          <div className={s.opciones}>
            {mensualidad > 0 && <button type="button" disabled={pendiente} onClick={() => directo(generateMonthlyForRestaurant)}>La mensualidad de este mes, {dinero(mensualidad, moneda)}</button>}
            {mensualidad > 0 && <button type="button" disabled={pendiente} onClick={() => directo(generateProrate)}>Solo los días que faltan del mes</button>}
            {implementacion > 0 && <button type="button" disabled={pendiente} onClick={() => directo(generateSetupInvoice)}>La implementación, {dinero(implementacion, moneda)}</button>}
          </div>
          {error && <p className={s.error} role="alert">{error}</p>}
        </div>
      )}
      <Formulario id="nuevo-cobro" clase={s.pila} accion={createManualInvoice} alTerminar={alCerrar} campos={{ restaurantId: local.id }}>
        {() => (
          <>
            <h3 className={s.sub}>Otro cobro</h3>
            <label className={s.campo}>De qué<input name="description" required maxLength={120} placeholder="Cambio de diseño" autoComplete="off" /></label>
            <label className={s.campo}>Cuánto<input name="amount" type="number" inputMode="decimal" min="0.01" step="0.01" required /></label>
            <label className={s.campo}>Hasta cuándo puede pagarlo<input name="due_date" type="date" defaultValue={hoyEnGuatemala()} /></label>
          </>
        )}
      </Formulario>
    </HojaOperativa>
  );
}
