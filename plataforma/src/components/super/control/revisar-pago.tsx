'use client';

/* Un pago que alguien mandó y hay que mirar: el comprobante, lo que Leogin ya
   pudo comprobar y las dos salidas. Lo único que falta lo ve el dueño de
   Leogin: que el dinero esté en su cuenta. */

import { useState } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { resolverPagoEnLinea } from '@/lib/actions/pago-en-linea';
import { aprobarComprobante, rechazarComprobante } from '@/lib/actions/pago-plan';
import type { PorRevisar } from '@/lib/db/control-cobros';
import { fechaCorta } from '@/lib/dates';
import Formulario, { useAccion } from './formulario';
import { dinero } from './piezas';
import Pregunta from './pregunta';
import s from './control.module.css';

const MOTIVOS = ['El monto no coincide', 'No se lee la boleta', 'El dinero no ha entrado a la cuenta'];

export function FilaPorRevisar({ pago: p, nombre }: { pago: PorRevisar; nombre: string }) {
  const [abierta, setAbierta] = useState(false);
  const raro = p.clase === 'en-linea' || p.comprobado.some((c) => !c.bien);
  return (
    <li className={s.lin}>
      <div>
        <b><Link className={s.limpio} href={`/super/restaurantes/${p.restaurantId}/cobro`}>{nombre}</Link></b>
        <small>{p.clase === 'en-linea' ? 'Pago en línea que no cuadró' : p.cubre.join(' y ') || 'Comprobante'}</small>
        <small className={s.estado} data-tono={raro ? 'ojo' : undefined}>{p.clase === 'en-linea' ? 'Entró' : 'Lo mandó'} el {fechaCorta(p.enviado)}{raro && p.comprobado.length > 0 ? `. ${p.comprobado.find((c) => !c.bien)!.texto}` : ''}</small>
      </div>
      <span className={s.importe}>{dinero(p.importe, p.moneda)}</span>
      <button type="button" className={`${s.boton} ${s.principal}`} onClick={() => setAbierta(true)}>Revisar pago</button>
      {abierta && (p.clase === 'en-linea'
        ? <EnLinea pago={p} nombre={nombre} alCerrar={() => setAbierta(false)} />
        : <Comprobante pago={p} nombre={nombre} alCerrar={() => setAbierta(false)} />)}
    </li>
  );
}

function Comprobante({ pago: p, nombre, alCerrar }: { pago: PorRevisar; nombre: string; alCerrar: () => void }) {
  const [rechaza, setRechaza] = useState(false);
  const { correr, pendiente, error } = useAccion();
  const aprobar = () => correr(() => { const f = new FormData(); f.set('id', p.id); return aprobarComprobante(null, f); }, { alTerminar: alCerrar });
  return (
    <HojaOperativa
      className={s.hoja} label="Revisar pago" onClose={alCerrar} resumen={`${nombre}. ${p.cubre.join(' y ') || 'Comprobante'}`}
      footer={(
        <>
          <button type="button" className={`${s.boton} ${s.peligro}`} disabled={pendiente} onClick={() => setRechaza(true)}>Rechazar</button>
          <button type="button" className={`${s.boton} ${s.principal}`} disabled={pendiente} onClick={aprobar}>{pendiente ? 'Aprobando…' : `Aprobar ${dinero(p.importe, p.moneda)}`}</button>
        </>
      )}
    >
      {!p.archivo ? <p className={s.t2}>El archivo ya no está. Pídeselo de nuevo.</p> : (
        <a className={s.papel} href={p.archivo.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir el comprobante de ${nombre}`}>
          {p.archivo.esPdf
            ? <span><Icon name="receipt" size={26} strokeWidth={1.5} />Abrir el PDF</span>
            // eslint-disable-next-line @next/next/no-img-element -- enlace firmado de 10 min, no pasa por /img
            : <img src={p.archivo.url} alt="" />}
        </a>
      )}
      <dl className={s.datos}>
        <div><dt>Monto</dt><dd><b>{dinero(p.importe, p.moneda)}</b></dd></div>
        <div><dt>Boleta</dt><dd>{p.boleta ?? 'Sin número'}</dd></div>
        <div><dt>Su código</dt><dd>{p.codigo}<small>Debe venir en la nota de la transferencia</small></dd></div>
      </dl>
      <ul className={s.prueba}>
        {p.comprobado.map((c) => <li key={c.texto} data-bien={c.bien ? '' : undefined}><Icon name={c.bien ? 'check' : 'alertCircle'} size={18} strokeWidth={1.5} />{c.texto}</li>)}
      </ul>
      <p className={s.t2}>Falta lo que solo tú puedes ver: que el dinero ya esté en tu cuenta.</p>
      {error && <p className={s.error} role="alert">{error}</p>}
      {rechaza && <Rechazar pago={p} nombre={nombre} alCerrar={() => setRechaza(false)} alTerminar={alCerrar} />}
    </HojaOperativa>
  );
}

function Rechazar({ pago: p, nombre, alCerrar, alTerminar }: { pago: PorRevisar; nombre: string; alCerrar: () => void; alTerminar: () => void }) {
  return (
    <Pregunta titulo="¿Por qué lo rechazas?" texto={`${nombre} lee este motivo y puede mandar otro.`} alCerrar={alCerrar}>
      <Formulario clase={s.pila} accion={rechazarComprobante} campos={{ id: p.id }} alTerminar={alTerminar}>
        {(pendiente) => (
          <>
            <label className={s.campo}>Motivo
              <input name="motivo" required maxLength={200} autoComplete="off" placeholder={MOTIVOS[0]} />
            </label>
            <div className={s.opciones}>
              {MOTIVOS.map((m) => (
                <button
                  key={m} type="button" disabled={pendiente}
                  onClick={(e) => { const f = e.currentTarget.form!; (f.elements.namedItem('motivo') as HTMLInputElement).value = m; f.requestSubmit(); }}
                >{m}</button>
              ))}
            </div>
            <button type="submit" className={`${s.boton} ${s.peligro}`} disabled={pendiente}>{pendiente ? 'Rechazando…' : 'Rechazar con este motivo'}</button>
          </>
        )}
      </Formulario>
    </Pregunta>
  );
}

/** El dinero ya entró por tarjeta y no cuadró con lo que debía: aquí no se
 *  mueve nada, solo sale de la lista cuando ya lo acomodaste. */
function EnLinea({ pago: p, nombre, alCerrar }: { pago: PorRevisar; nombre: string; alCerrar: () => void }) {
  return (
    <HojaOperativa
      className={s.hoja} label="Pago en línea por revisar" onClose={alCerrar} resumen={nombre}
      footer={(
        <>
          <Link className={s.boton} href={`/super/restaurantes/${p.restaurantId}/cobro`}>Ver sus cobros</Link>
          <button type="submit" form={`resolver-${p.id}`} className={`${s.boton} ${s.principal}`}>Ya lo resolví</button>
        </>
      )}
    >
      <dl className={s.datos}>
        <div><dt>Entraron</dt><dd><b>{dinero(p.importe, p.moneda)}</b><small>el {fechaCorta(p.enviado)}</small></dd></div>
        {p.nota && <div><dt>Qué pasó</dt><dd>{p.nota}</dd></div>}
        {p.intento && <div><dt>En Recurrente</dt><dd>{p.intento}<small>Con este número lo buscas para devolverlo</small></dd></div>}
      </dl>
      <Formulario id={`resolver-${p.id}`} accion={resolverPagoEnLinea} campos={{ id: p.id }} aviso="Resuelto" alTerminar={alCerrar}>
        {() => <p className={s.t2}>Marca «Ya lo resolví» cuando lo hayas devuelto o registrado. Leogin no mueve el dinero.</p>}
      </Formulario>
    </HojaOperativa>
  );
}
