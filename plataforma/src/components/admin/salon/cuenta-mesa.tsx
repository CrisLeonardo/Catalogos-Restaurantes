'use client';

/* LA MESA ELEGIDA — su cuenta y lo que toca hacer con ella.
   ------------------------------------------------------------------
   Maqueta aprobada: docs/diseno/pedidos-restaurante-vivo (22-dic-2026).

   Un botón principal según en qué va la mesa y, como mucho, dos más. En
   la PC ocupa el sitio de «Te necesitan», con el plano a la vista; en el
   teléfono sube como hoja.

   Aquí se lee la cuenta y se reparte el salón (sentar, cuántos son, quién
   atiende). Apuntar y cobrar viven en Tomar pedido: hacerlo en dos sitios
   sería tener dos verdades sobre la misma mesa. */

import { useState } from 'react';
import { Icon } from '@/components/icons';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { estadoDePlato } from '@/components/admin/salon/bill-line';
import type { BillBreakdown, BillLine } from '@/lib/bill-split';
import type { WaiterOption } from '@/lib/db/table-sessions';
import type { MesaServicio } from '@/lib/servicio/estado';
import { hayComidaLista, horaCorta, pideLaCuenta, type VistaEnPlano } from '@/lib/servicio/plano-estado';
import { fmtMin } from '@/lib/table-state';
import css from './cuenta-mesa.module.css';

export interface DatosCuenta {
  lines: BillLine[];
  breakdown: BillBreakdown;
  /** Los pedidos del QR que esperan a que alguien los mande a cocina. */
  porConfirmar: string[];
}

export interface AccionesDeMesa {
  atender: () => void;
  servir: () => void;
  liberar: () => void;
  /** Manda a cocina lo que el comensal pidió por el QR. */
  confirmar: () => void;
  cobrar: () => void;
  agregar: () => void;
  sentar: (personas: number | null, mesero: string | null) => void;
  /** Sienta con lo elegido y abre la carta para pedir. */
  sentarYPedir: (personas: number | null, mesero: string | null) => void;
  /** Llegó la reserva: la mesa queda ocupada con sus personas. */
  llegaron: () => void;
  asignar: (mesero: string | null) => void;
  personas: (n: number | null) => void;
  /** Se levantaron sin consumir. */
  soltar: () => void;
}

export default function CuentaMesa({
  m, vista, datos, cargando, error, money, meseros, ocupada, conPedir, conCobrar, enPlan, verCuenta, enHoja, acciones: a, onCerrar,
}: {
  m: MesaServicio;
  vista: VistaEnPlano;
  datos: DatosCuenta | null;
  cargando: boolean;
  error: string | null;
  money: (n: number) => string;
  meseros: WaiterOption[];
  /** Hay una acción de esta mesa en camino. */
  ocupada: boolean;
  conPedir: boolean;
  conCobrar: boolean;
  /** El plan incluye tomar pedidos desde el panel. */
  enPlan: boolean;
  /** Su puesto puede leer los platillos; si no, ve solo el total. */
  verCuenta: boolean;
  enHoja: boolean;
  acciones: AccionesDeMesa;
  onCerrar: () => void;
}) {
  // Quien pinta esto le pone `key` con el número: dos mesas no comparten borrador.
  const [personas, setPersonas] = useState<number | null>(null);
  const [mesero, setMesero] = useState('');
  const [quien, setQuien] = useState(false);

  const libre = m.estado === 'libre';
  const sentada = m.estado === 'sentada';
  const limpia = m.estado === 'limpieza';
  const reserva = libre ? m.reserva : null;
  const conCuenta = !libre && !sentada && !limpia;
  const listo = conCuenta && hayComidaLista(m);
  const llama = !!m.atencion && !pideLaCuenta(m);
  const lineas = (datos?.lines ?? []).filter((l) => l.quantity > 0);
  const nombre = m.nombre || m.alias;

  const estado = reserva ? `Reserva ${horaCorta(reserva.hora)}` : libre ? 'Libre'
    : m.estado === 'cocina' && m.pagada ? `${vista.dice} · Pagada` : vista.dice;
  const resumen = [
    estado,
    !libre && !limpia && m.personas ? `${m.personas} ${m.personas === 1 ? 'persona' : 'personas'}` : null,
    libre && m.sillas ? `${m.sillas} ${m.sillas === 1 ? 'silla' : 'sillas'}` : null,
    !libre && !limpia && m.minutos != null ? fmtMin(m.minutos) : null,
    !libre && !limpia ? m.mesero : null,
  ].filter(Boolean).join(' · ');
  const titulo = `Mesa ${m.n}${nombre ? ` · ${nombre}` : ''}`;

  const editarQuien = !libre && !limpia && (
    <button
      type="button" className="pase-boton" data-ico data-solo aria-expanded={quien}
      aria-label="Personas y mesero" title="Personas y mesero" onClick={() => setQuien((v) => !v)}
    >
      <Icon name="users" size={18} />
    </button>
  );

  const cuerpo = (
    <>
      {m.fuera && (
        <p className={css.fuera}>Esta mesa ya no está en tu salón. Cóbrala para cerrarla, o súbele el número de mesas en Ajustes › Salón.</p>
      )}
      {llama && (
        <div className={css.llama}>
          <span>Te está llamando</span>
          <button type="button" className="pase-boton" onClick={a.atender} disabled={ocupada}>Ya la atendí</button>
        </div>
      )}
      {m.alergia && <p className={css.alergia}>Alergia: {m.alergia}</p>}

      {reserva && <p className={css.reserva}>{reserva.nombre} · {reserva.personas} {reserva.personas === 1 ? 'persona' : 'personas'}</p>}
      {libre && (
        <div className={css.campos}>
          <Personas valor={personas} onCambio={setPersonas} apagado={ocupada} />
          <Mesero valor={mesero} meseros={meseros} onCambio={setMesero} apagado={ocupada} />
        </div>
      )}
      {!libre && !limpia && quien && (
        <div className={css.campos}>
          <Personas valor={m.personas} onCambio={a.personas} apagado={ocupada} />
          <Mesero
            valor={m.meseroId ?? ''} meseros={meseros} apagado={ocupada}
            onCambio={(id) => a.asignar(id || null)}
          />
        </div>
      )}

      {sentada && <p className={css.calma}>Todavía no hay nada en la cuenta.</p>}
      {limpia && <p className={css.calma}>La gente ya se fue. Falta dejarla lista para los siguientes.</p>}
      {conCuenta && !verCuenta && (
        <dl className={css.total}><div data-total><dt>{m.pagada ? 'Total' : 'Por cobrar'}</dt><dd>{money(m.pagada ? m.total : m.saldo)}</dd></div></dl>
      )}
      {conCuenta && verCuenta && (
        cargando && !datos ? <p className={css.calma} role="status">Cargando la cuenta…</p>
          : error ? <p className={css.error} role="alert">{error}</p>
            : (
              <>
                {lineas.length === 0
                  ? <p className={css.calma}>Todavía no hay nada en la cuenta.</p>
                  : (
                    <ul className={css.lineas}>
                      {lineas.map((l) => {
                        const detalle = [
                          l.options, l.note, l.seat != null ? `Asiento ${l.seat}` : null,
                          l.orderStatus !== 'SERVED' && l.orderStatus !== 'DELIVERED' ? estadoDePlato(l.orderStatus) : null,
                        ].filter(Boolean).join(' · ');
                        return (
                          <li key={l.itemId}>
                            <b>{l.quantity}</b>
                            <span>{l.name}{detalle && <small>{detalle}</small>}</span>
                            <i>{money(l.lineTotal)}</i>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                {datos && (
                  <dl className={css.total}>
                    {datos.breakdown.tip > 0 && <div><dt>Propina</dt><dd>{money(datos.breakdown.tip)}</dd></div>}
                    {datos.breakdown.discount > 0 && <div><dt>Descuento</dt><dd>−{money(datos.breakdown.discount)}</dd></div>}
                    {!m.pagada && m.total - m.saldo > 0.004 && <div><dt>Ya pagado</dt><dd>−{money(m.total - m.saldo)}</dd></div>}
                    <div data-total><dt>{!m.pagada && m.total - m.saldo > 0.004 ? 'Falta cobrar' : 'Total'}</dt><dd>{money(m.pagada ? m.total : m.saldo)}</dd></div>
                  </dl>
                )}
              </>
            )
      )}
    </>
  );

  /* ── Qué toca ───────────────────────────────────────────── */
  const pri = (texto: string, onClick: () => void, tono: 'pri' | 'ok' = 'pri', apagado = ocupada) => (
    <button
      key={texto} type="button" className={`pase-boton ${css.principal}`} data-alto onClick={onClick} disabled={apagado}
      {...(tono === 'ok' ? { 'data-ok': true } : { 'data-pri': true })}
    >
      {texto}
    </button>
  );
  const mas = (texto: string, onClick: () => void) => (
    <button key={texto} type="button" className="pase-boton" onClick={onClick} disabled={ocupada}>{texto}</button>
  );
  const cobrar = conCobrar && m.saldo > 0 ? `Cobrar ${money(m.saldo)}` : null;
  const agregar = conPedir ? 'Agregar algo' : null;

  let botones: React.ReactNode[] = [];
  if (reserva) {
    botones = [pri('Ya llegaron', a.llegaron), mas('Sentar a alguien más', () => a.sentar(personas, mesero || null))];
  } else if (libre) {
    botones = [
      pri(personas ? `Sentar a ${personas}` : 'Sentar aquí', () => a.sentar(personas, mesero || null)),
      conPedir ? mas('Sentar y pedir', () => a.sentarYPedir(personas, mesero || null)) : null,
    ];
  } else if (sentada) {
    botones = conPedir
      ? [pri('Tomar pedido', a.agregar), mas('Se fueron', a.soltar)]
      : [mas('Se fueron', a.soltar)];
  } else if (limpia) {
    botones = [pri('Ya está limpia', a.liberar)];
  } else if (m.qrPendiente > 0 && conPedir) {
    botones = [
      pri('Enviar a cocina', a.confirmar, 'pri', ocupada || !datos?.porConfirmar.length),
      listo ? mas('Servido en mesa', a.servir) : null, agregar && mas(agregar, a.agregar),
    ];
  } else if (listo) {
    botones = [pri('Servido en mesa', a.servir, 'ok'), agregar && mas(agregar, a.agregar), cobrar && mas(cobrar, a.cobrar)];
  } else if (m.estado === 'cocina') {
    botones = [agregar && pri(agregar, a.agregar), cobrar && mas(cobrar, a.cobrar)];
  } else if (m.pagada) {
    botones = [pri('Ya se fueron', a.liberar), agregar && mas(agregar, a.agregar)];
  } else {
    botones = [cobrar && pri(cobrar, a.cobrar), agregar && mas(agregar, a.agregar)];
  }
  const visibles = botones.filter(Boolean);
  const pie = (visibles.length > 0 || !enPlan) && (
    <div className={css.pie}>
      {visibles}
      {!enPlan && !limpia && <p className={css.nota}>Para apuntar y cobrar con tu acceso, el restaurante necesita el plan Estándar.</p>}
    </div>
  );

  if (enHoja) {
    return (
      <HojaOperativa
        label={titulo}
        title={titulo}
        resumen={<div className={css.resumenHoja}><span>{resumen}</span>{editarQuien}</div>}
        onClose={onCerrar}
        closeLabel="Cerrar"
        deslizarParaCerrar
        className={css.hoja}
        footer={pie || null}
      >
        {cuerpo}
      </HojaOperativa>
    );
  }
  return (
    <aside className={css.tarjeta} aria-label={`Cuenta de la mesa ${m.n}`}>
      <header className={css.cabeza}>
        <div>
          <h2>{titulo}</h2>
          <p>{resumen}</p>
        </div>
        {editarQuien}
        <button type="button" className="pase-boton" data-ico data-solo onClick={onCerrar} aria-label="Cerrar la mesa" title="Cerrar (Esc)">
          <Icon name="x" size={18} />
        </button>
      </header>
      <div className={css.cuerpo}>{cuerpo}</div>
      {pie}
    </aside>
  );
}

/* Con botones y no con un campo: se usa de pie y con una mano. Vacío es una
   respuesta válida («no pregunté») y por eso se puede volver a él. */
function Personas({ valor, onCambio, apagado }: { valor: number | null; onCambio: (n: number | null) => void; apagado: boolean }) {
  const paso = (d: number) => { const n = (valor ?? 0) + d; onCambio(n < 1 ? null : Math.min(n, 100)); };
  return (
    <div className={css.campo}>
      <span>Personas</span>
      <button type="button" className="pase-boton" data-ico aria-label="Una persona menos" onClick={() => paso(-1)} disabled={apagado || valor == null}><Icon name="minus" size={17} /></button>
      <b aria-live="polite">{valor ?? '—'}</b>
      <button type="button" className="pase-boton" data-ico aria-label="Una persona más" onClick={() => paso(1)} disabled={apagado}><Icon name="plus" size={17} /></button>
    </div>
  );
}

function Mesero({ valor, meseros, onCambio, apagado }: { valor: string; meseros: WaiterOption[]; onCambio: (id: string) => void; apagado: boolean }) {
  if (meseros.length === 0) return null;
  // Quien apuntó primero puede no estar en la lista (un dueño, alguien dado de baja).
  const conocido = !valor || meseros.some((w) => w.id === valor);
  return (
    <label className={css.campo}>
      <span>Atiende</span>
      <select value={conocido ? valor : ''} disabled={apagado} onChange={(e) => onCambio(e.target.value)}>
        <option value="">Sin asignar</option>
        {meseros.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
      </select>
    </label>
  );
}
