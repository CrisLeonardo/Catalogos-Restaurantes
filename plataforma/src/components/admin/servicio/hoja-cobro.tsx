'use client';

/* COBRAR LA CUENTA — de una mesa o de un pedido para llevar.
   ------------------------------------------------------------------
   Lo de siempre en tres toques: cómo paga, con cuánto y «Cobrar». Repartir
   la cuenta (partes iguales, por platillos, otro monto) vive detrás de
   «Dividir cuenta»: hace falta de vez en cuando y no tiene que estorbar al
   que cobra completo. */

import { useEffect, useState, useTransition } from 'react';
import { abrirTurno, hayTurnoAbierto } from '@/lib/actions/finanzas';
import { Tabs } from '@base-ui/react/tabs';
import { Icon } from '@/components/icons';
import {
  CampoImporte, Efectivo, HojaDeCobro, Metodos, Vuelto, centavos, conQue, leerCentavos,
} from '@/components/admin/servicio/cobro';
import { importeLinea, type LineaServicio, type ResumenComanda } from '@/lib/servicio/comanda';
import { PAYMENT_LABEL, PAYMENT_METHODS, type PaymentMethod } from '@/lib/payment-method';
import type { BillBreakdown } from '@/lib/bill-split';
import { leerMonto } from '@/lib/money';
import type { ContextoCobroMesa, PagoCobro, RepartoCobro } from '@/lib/cobro-intento';
import css from './cobro.module.css';

type ModoCobro = 'todo' | 'iguales' | 'libre' | 'platillos';
const LABEL_APLICADO = { CASH: 'Efectivo aplicado', CARD: 'Tarjeta aplicada', TRANSFER: 'Transferencia aplicada' };

interface HojaCobroProps {
  titulo: string;
  resumen: ResumenComanda;
  desglose: BillBreakdown | null;
  porCobrar: number;
  yaCobrado: number;
  saldosPlatos: Record<string, number> | null;
  contexto: ContextoCobroMesa | null;
  money: (n: number) => string;
  redondear: (n: number) => string;
  busy: boolean;
  onClose: () => void;
  onCobrarTodo: (pagos: PagoCobro[]) => void;
  onCobrarParte: (lineas: LineaServicio[], pagos: PagoCobro[]) => void;
  onAbonar: (pagos: PagoCobro[], reparto: string | null, partes: string[]) => void;
  onGuardarPartes: (cantidad: number) => void;
  mantieneMesa: boolean;
  /** Una nota junto al botón: el turno de práctica dice que no entra dinero. */
  nota?: string;
  /** Para avisar si no hay turno de caja abierto (CAJA-01). */
  restaurantId?: string;
  /** Abre «Descuento». Sin esto (para llevar, práctica, todo con cupón) no hay botón. */
  onDescuento?: () => void;
  /** Por qué se rebajó, para decirlo junto al importe. */
  motivoDescuento?: string | null;
  /** Abre ya en «Dividir cuenta». */
  dividirAlAbrir?: boolean;
}

export default function HojaCobro({
  titulo, resumen, desglose, porCobrar, yaCobrado, saldosPlatos, contexto, money, redondear,
  busy, onClose, onCobrarTodo, onCobrarParte, onAbonar, onGuardarPartes, mantieneMesa, nota, restaurantId, onDescuento, motivoDescuento, dividirAlAbrir = false,
}: HojaCobroProps) {
  /* Sin turno abierto, el cobro queda «fuera de turno» y el arqueo no lo
     encuentra (auditoría 28-nov, CAJA-01): se ofrece abrirlo aquí mismo. */
  const [turno, setTurno] = useState<boolean | null>(null);
  const [fondo, setFondo] = useState('');
  const [abriendo, startAbrir] = useTransition();
  const [errorTurno, setErrorTurno] = useState<string | null>(null);
  useEffect(() => {
    if (!restaurantId || nota) return;
    let vivo = true;
    hayTurnoAbierto(restaurantId).then((t) => { if (vivo) setTurno(t); }).catch(() => {});
    return () => { vivo = false; };
  }, [restaurantId, nota]);
  function abrirAhora() {
    if (!restaurantId) return;
    const n = leerMonto(fondo) || 0;
    setErrorTurno(null);
    startAbrir(async () => {
      const r = await abrirTurno({ restaurantId, openingFloat: n });
      if (r.error && r.error !== 'Ya hay un turno abierto.') { setErrorTurno(r.error); return; }
      setTurno(true);
    });
  }
  const reparto = contexto?.reparto;
  /* Una cuenta que ya se está pagando por partes abre ahí mismo. */
  const enPartes = !!reparto && !reparto.desactualizado && reparto.partes.some((p) => p.recibo) && reparto.partes.some((p) => !p.recibo);
  const puedeDividir = !!contexto || !!saldosPlatos;
  const primerModo: ModoCobro = contexto && !contexto.avisoCuotas ? 'iguales' : 'platillos';
  const [modo, setModo] = useState<ModoCobro>(puedeDividir && (enPartes || dividirAlAbrir) ? primerModo : 'todo');
  const elegirModo = (m: ModoCobro) => { setModo(m); setRecibido(''); };
  const [personas, setPersonas] = useState(2);
  const [redividir, setRedividir] = useState(false);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [seleccion, setSeleccion] = useState<string[]>([]);
  const [importe, setImporte] = useState('');
  const [metodo, setMetodo] = useState<PaymentMethod | 'mixto'>('CASH');
  const [mixto, setMixto] = useState<Record<PaymentMethod, string>>({ CASH: '', CARD: '', TRANSFER: '' });
  const [recibido, setRecibido] = useState('');

  const saldada = contexto?.saldada ?? false;
  /* Cortesía completa: no se debe nada y nadie ha pagado. Se puede corregir. */
  const invita = saldada && yaCobrado === 0 && !!desglose && desglose.discount > 0;
  const puedeAbonar = !!contexto && !contexto.avisoCuotas;
  const cobrables = [...resumen.cocina, ...resumen.servidas].filter((l) =>
    !l.pagada && !l.enviando && (!saldosPlatos || (saldosPlatos[l.id] ?? 0) > 0));
  const platos = cobrables.filter((l) => marcadas.includes(l.id));
  const partes = reparto && !reparto.desactualizado
    ? reparto.partes.filter((p) => !p.recibo && seleccion.includes(p.id))
    : [];
  const saldo = centavos(porCobrar);
  const basePorModo = {
    todo: saldo,
    platillos: platos.reduce((s, l) => s + centavos(saldosPlatos?.[l.id] ?? importeLinea(l)), 0),
    iguales: partes.reduce((s, p) => s + centavos(p.importe), 0),
    libre: leerCentavos(importe) ?? 0,
  };
  const base = basePorModo[modo];
  const abono = modo === 'libre' || modo === 'iguales';
  const parcialPlatos = modo === 'platillos' && base < saldo;
  const quedaAbierta = mantieneMesa || abono || parcialPlatos;
  const montos = PAYMENT_METHODS.map((m) => metodo === 'mixto'
    ? leerCentavos(mixto[m] || '0')
    : (metodo === m ? base : 0));
  const efectivo = montos[PAYMENT_METHODS.indexOf('CASH')] ?? 0;
  const recibidoCent = leerCentavos(recibido);
  const faltante = efectivo - (recibidoCent ?? 0);
  const efectivoInvalido = efectivo > 0 && recibido !== '' && (recibidoCent == null || faltante > 0);
  const aplicado = montos.reduce<number>((s, m) => s + (m ?? 0), 0);
  const mixtoValido = montos.every((m) => m != null)
    && montos.filter((m) => (m ?? 0) > 0).length >= 2
    && aplicado === base;
  const puede = !busy && base > 0 && base <= saldo && (!(abono || (mantieneMesa && !parcialPlatos)) || puedeAbonar)
    && (metodo !== 'mixto' || mixtoValido) && !efectivoInvalido;
  const mostrarEditor = !reparto || reparto.desactualizado || redividir;
  const mostrarPago = !saldada && (modo !== 'iguales' || (!mostrarEditor && partes.length > 0));

  function cobrar() {
    if (!puede) return;
    const pagos = PAYMENT_METHODS.flatMap((m, i) => {
      const cantidad = montos[i] ?? 0;
      return cantidad > 0 ? [{
        method: m, amount: cantidad / 100,
        ...(m === 'CASH' && recibidoCent != null ? { cashReceived: recibidoCent / 100 } : {}),
      }] : [];
    });
    if (abono) onAbonar(pagos, modo === 'iguales' ? reparto?.id ?? null : null, partes.map((p) => p.id));
    else if (parcialPlatos) onCobrarParte(platos, pagos);
    else onCobrarTodo(pagos);
  }

  const cta = modo === 'platillos' && platos.length === 0
    ? 'Marca lo que paga esta persona'
    : abono ? `Registrar ${money(base / 100)} ${conQue(metodo)}`
      : parcialPlatos ? `Cobrar ${money(base / 100)} de esta parte ${conQue(metodo)}`
        : `Cobrar ${money(base / 100)} ${conQue(metodo)}`;

  const debajo = [
    desglose && desglose.delivery > 0 ? `Envío ${money(desglose.delivery)}` : null,
    desglose && desglose.tip > 0 ? `Incluye ${money(desglose.tip)} de propina` : null,
    yaCobrado > 0 ? `Ya pagaron ${money(yaCobrado)}` : null,
    desglose && desglose.discount > 0 ? `Descuento ${money(desglose.discount)}` : null,
    desglose && desglose.discount > 0 ? motivoDescuento : null,
  ].filter(Boolean).join(' · ');

  return (
    <HojaDeCobro
      label={`Cobrar ${titulo}`}
      total={money(porCobrar)}
      debajo={debajo}
      onClose={onClose}
      footer={(
        <>
          {saldada ? (
            <>
              <p className={css.nota}>{invita
                ? 'La casa invita: no queda nada por cobrar. La mesa sigue ocupada hasta que la liberes.'
                : 'Cuenta pagada. La mesa sigue ocupada hasta que la liberes.'}</p>
              {invita && onDescuento && <button type="button" className="pase-boton" data-alto onClick={onDescuento}>Cambiar descuento</button>}
            </>
          ) : (
            <>
              {mostrarPago && (
                <>
                  {efectivo > 0 && <Vuelto total={efectivo} recibido={recibido} money={money} />}
                  {quedaAbierta && base > 0 && base < saldo && (
                    <p className={css.nota}>{`La mesa sigue abierta con ${money((saldo - base) / 100)} pendientes.`}</p>
                  )}
                  {nota && <p className={css.nota}>{nota}</p>}
                  <button type="button" className="pase-boton" data-pri data-alto onClick={cobrar} disabled={!puede} aria-busy={busy}>
                    {busy ? 'Cobrando…' : cta}
                  </button>
                </>
              )}
              {puedeDividir && (
                <div className={modo === 'todo' && onDescuento ? css.par : css.pie}>
                  <button type="button" className="pase-boton" data-alto disabled={busy} onClick={() => elegirModo(modo === 'todo' ? primerModo : 'todo')}>
                    {modo === 'todo' ? 'Dividir cuenta' : 'Cobrar la cuenta completa'}
                  </button>
                  {modo === 'todo' && onDescuento && (
                    <button type="button" className="pase-boton" data-alto disabled={busy} onClick={onDescuento}>
                      {desglose && desglose.discount > 0 ? 'Cambiar descuento' : 'Descuento'}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </>
      )}
    >
      {turno === false && !saldada && (
        <div className={css.aviso}>
          <strong>No hay turno de caja abierto</strong>
          <span>Puedes cobrar igual, pero quedará fuera de un turno. Ábrelo con el efectivo que hay en caja.</span>
          <div>
            <CampoImporte label="Fondo de caja" value={fondo} onChange={setFondo} disabled={abriendo} />
            <button type="button" className="pase-boton" style={{ minHeight: 48 }} onClick={abrirAhora} disabled={abriendo}>
              {abriendo ? 'Abriendo…' : 'Abrir turno'}
            </button>
          </div>
          {errorTurno && <p role="alert" className={css.mal}>{errorTurno}</p>}
        </div>
      )}
      {saldada && reparto?.partes.filter((p) => p.recibo).map((p) => <PartePagada key={p.id} parte={p} money={money} />)}
      {!saldada && modo !== 'todo' && (
        <Tabs.Root
          value={modo}
          onValueChange={(value) => {
            if (busy || (value !== 'iguales' && value !== 'platillos' && value !== 'libre')) return;
            elegirModo(value);
          }}
        >
          <Tabs.List className={`pase-seg ${css.seg}`} aria-label="Cómo se divide la cuenta">
            {contexto && <Tabs.Tab value="iguales" disabled={busy || !puedeAbonar}>Partes iguales</Tabs.Tab>}
            {saldosPlatos && <Tabs.Tab value="platillos" disabled={busy}>Por platillos</Tabs.Tab>}
            {contexto && <Tabs.Tab value="libre" disabled={busy || !puedeAbonar}>Otro monto</Tabs.Tab>}
          </Tabs.List>
          <Tabs.Panel value="libre" className={css.modo}>
            <CampoImporte label="¿Cuánto va a pagar?" value={importe} onChange={setImporte} disabled={busy} />
            {importe !== '' && leerCentavos(importe) == null && (
              <p role="alert" className={css.mal}>Escribe una cantidad con hasta dos decimales.</p>
            )}
            {base > saldo && <p role="alert" className={css.mal}>Es más de lo que falta por pagar.</p>}
          </Tabs.Panel>
          <Tabs.Panel value="iguales" className={css.modo}>
            {reparto?.desactualizado && (
              <p role="status" className={css.nota}>La cuenta cambió. Vuelve a repartir lo que falta; lo ya pagado se conserva.</p>
            )}
            {mostrarEditor && (
              <>
                <div className={css.partes}>
                  <button type="button" className="pase-boton" disabled={busy || personas <= 1} aria-label="Una parte menos" onClick={() => setPersonas(personas - 1)}><Icon name="minus" size={18} /></button>
                  <span>{personas} {personas === 1 ? 'parte' : 'partes'}</span>
                  <button type="button" className="pase-boton" disabled={busy || personas >= 20} aria-label="Una parte más" onClick={() => setPersonas(personas + 1)}><Icon name="plus" size={18} /></button>
                </div>
                {/* Cuánto paga cada parte ANTES de guardar (auditoría 28-nov, MES-02). */}
                {personas >= 1 && saldo >= personas && (
                  <p role="status" className={css.nota}>
                    {saldo % personas === 0
                      ? `${personas} ${personas === 1 ? 'parte' : 'partes'} de ${money(saldo / personas / 100)}`
                      : `${personas} partes de ${money(Math.ceil(saldo / personas) / 100)} o ${money(Math.floor(saldo / personas) / 100)} (los centavos que sobran van a las primeras)`}
                  </p>
                )}
                <button type="button" className="pase-boton" data-pri data-alto disabled={busy || saldo < personas} onClick={() => {
                  onGuardarPartes(personas);
                  setRedividir(false);
                  setSeleccion([]);
                  setRecibido('');
                }}>Dividir en {personas}</button>
              </>
            )}
            {reparto?.partes.filter((p) => p.recibo || !mostrarEditor).map((p) => p.recibo ? (
              <PartePagada key={p.id} parte={p} money={money} />
            ) : (
              <Marcar key={p.id} on={seleccion.includes(p.id)} disabled={busy} onClick={() => setSeleccion((prev) => alternar(prev, p.id))}
                texto={`Parte ${p.numero}`} importe={money(p.importe)} />
            ))}
            {!mostrarEditor && (
              <button type="button" className="pase-boton" disabled={busy} onClick={() => setRedividir(true)}>Volver a repartir</button>
            )}
          </Tabs.Panel>
          <Tabs.Panel value="platillos" className={css.modo}>
            {cobrables.map((l) => (
              <Marcar key={l.id} on={marcadas.includes(l.id)} disabled={busy} onClick={() => setMarcadas((prev) => alternar(prev, l.id))}
                texto={`${l.cantidad}× ${l.nombre}`} importe={money(saldosPlatos?.[l.id] ?? importeLinea(l))} />
            ))}
            {cobrables.length === 0 && <p className={css.nota}>No quedan platillos por cobrar.</p>}
          </Tabs.Panel>
        </Tabs.Root>
      )}
      {mostrarPago && (
        <>
          <Metodos valor={metodo} conMixto={!!contexto} disabled={busy} onElegir={(m) => { setMetodo(m); setRecibido(''); }} />
          {metodo === 'mixto' && (
            <div className={css.modo} style={{ paddingTop: 0 }}>
              {PAYMENT_METHODS.map((m) => (
                <CampoImporte key={m} label={LABEL_APLICADO[m]} value={mixto[m]} disabled={busy}
                  onChange={(v) => setMixto((prev) => ({ ...prev, [m]: v }))} />
              ))}
              <p className={css.nota} role="status">
                Van {money(aplicado / 100)} de {money(base / 100)}. Usa al menos dos formas de pago.
              </p>
            </div>
          )}
          {efectivo > 0 && (
            <Efectivo total={efectivo} recibido={recibido} setRecibido={setRecibido} disabled={busy} redondear={redondear} money={money} />
          )}
          {(metodo === 'CARD' || (metodo === 'mixto' && (leerCentavos(mixto.CARD) ?? 0) > 0))
            && <p className={css.nota}>Pásala primero en tu terminal; aquí solo queda anotado.</p>}
        </>
      )}
      {!!contexto?.recibos.length && (
        <details className={css.mas}>
          <summary>Recibos de abonos</summary>
          <ul>
            {contexto.recibos.map((r) => (
              <li key={r.intentoId}>
                <Renglon label={`Recibo ${r.intentoId.slice(0, 8)}`} valor={money(r.cobrado)} />
                <p className={css.nota}><FechaCobro at={r.at} /></p>
                {r.pagos.map((p) => (
                  <div key={p.method}>
                    <Renglon label={PAYMENT_LABEL[p.method]} valor={money(p.amount)} />
                    {p.cashReceived != null && (
                      <p className={css.nota}>Recibido {money(p.cashReceived)} · vuelto {money(p.cashReceived - p.amount)}</p>
                    )}
                  </div>
                ))}
              </li>
            ))}
          </ul>
        </details>
      )}
      {!!contexto?.historial.length && (
        <details className={css.mas}>
          <summary>Historial de cobros</summary>
          <ul>
            {contexto.historial.map((p) => (
              <li key={p.id}>
                <Renglon label={`${p.kind === 'REFUND' ? 'Devolución · ' : ''}${PAYMENT_LABEL[p.method]}`} valor={money(p.amount)} />
                <p className={css.nota}>
                  <FechaCobro at={p.at} />
                  {p.cashReceived != null && ` · Recibido ${money(p.cashReceived)}`}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </HojaDeCobro>
  );
}

/** Un renglón que se marca: lo que paga esta persona. */
function Marcar({ on, disabled, onClick, texto, importe }: {
  on: boolean; disabled: boolean; onClick: () => void; texto: string; importe: string;
}) {
  return (
    <button type="button" className={css.fila} aria-pressed={on} disabled={disabled} onClick={onClick}>
      <span>{texto}</span><i>{importe}</i>
      <span className={css.casilla} aria-hidden>{on && <Icon name="check" size={16} />}</span>
    </button>
  );
}

function Renglon({ label, valor, ok = false }: { label: string; valor: string; ok?: boolean }) {
  return <div className={css.renglon} data-ok={ok || undefined}><span>{label}</span><span>{valor}</span></div>;
}

function alternar(valores: string[], id: string) {
  return valores.includes(id) ? valores.filter((v) => v !== id) : [...valores, id];
}

function FechaCobro({ at }: { at: string }) {
  return <time dateTime={at}>{new Date(at).toLocaleString('es-GT', { dateStyle: 'short', timeStyle: 'short' })}</time>;
}

function PartePagada({ parte, money }: { parte: RepartoCobro['partes'][number]; money: (n: number) => string }) {
  return (
    <div>
      <Renglon label={`Parte ${parte.numero} · Pagada`} valor={money(parte.importe)} ok />
      <p className={css.nota}>
        {parte.recibo?.pagos?.map((pago) => PAYMENT_LABEL[pago.method]).join(' + ')}
        {parte.recibo?.intentoId && ` · Recibo ${parte.recibo.intentoId.slice(0, 8)}`}
      </p>
    </div>
  );
}
