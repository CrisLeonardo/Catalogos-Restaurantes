'use client';

/* DESCUENTO DE UNA MESA
   ------------------------------------------------------------------
   Entra quien está cobrando y tiene que rebajar algo: una queja, un
   cumpleaños. Cuánto, por qué y «Descontar». Si no puede firmarlo, le pasa
   el aparato a un encargado, que pone su PIN aquí mismo. Vuelve al cobro
   con el total ya rebajado.
   Maqueta: docs/diseno/MAQUETA_DESCUENTO_PENDIENTE_PAUSA_2026-12-29.html */

import { useEffect, useState, useTransition } from 'react';
import { HojaDeCobro, centavos, leerCentavos } from '@/components/admin/servicio/cobro';
import { descontarMesa, quienAutorizaDescuento } from '@/lib/actions/servicio';
import {
  MOTIVOS, MOTIVO_MAX, MOTIVO_MIN, PORCENTAJES, montoDescuento, type CuentaConDescuento, type TipoDescuento,
} from '@/lib/servicio/descuento';
import { PIN_LENGTH } from '@/lib/staff-pin-constants';
import type { Aprobador } from '@/lib/void-approval';
import css from './cobro.module.css';

interface HojaDescuentoProps {
  restaurantId: string;
  mesa: number;
  /** «Mesa 4» o el nombre que lleva puesto. */
  titulo: string;
  /** La cuenta que se está viendo (`ContextoCobroMesa.cuenta`). */
  cuenta: string;
  /** Lo que falta cobrar hoy, con el descuento actual ya puesto. */
  porCobrar: number;
  descuento: CuentaConDescuento;
  money: (n: number) => string;
  onVolver: () => void;
  /** Se aplicó: vuelve a leer la mesa antes de enseñar el cobro. */
  onAplicado: () => Promise<void>;
  /** No se aplicó porque la cuenta cambió: se vuelve a leer y se queda aquí. */
  onReleer: () => Promise<void>;
}

export default function HojaDescuento({
  restaurantId, mesa, titulo, cuenta, porCobrar, descuento, money, onVolver, onAplicado, onReleer,
}: HojaDescuentoProps) {
  const [pct, setPct] = useState<number | null>(null);
  const [otro, setOtro] = useState('');
  const [motivo, setMotivo] = useState<string | null>(MOTIVOS.includes(descuento.motivo ?? '') ? descuento.motivo : null);
  const [otroMotivo, setOtroMotivo] = useState(motivo ? '' : descuento.motivo ?? '');
  const [firma, setFirma] = useState<{ firmaSolo: boolean; encargados: Aprobador[] } | null>(null);
  const [firmaFallo, setFirmaFallo] = useState<string | null>(null);
  const [encargado, setEncargado] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [quitando, setQuitando] = useState(false);
  const [enviando, startEnviar] = useTransition();

  useEffect(() => {
    let vivo = true;
    quienAutorizaDescuento(restaurantId)
      .then((r) => { if (!vivo) return; if ('error' in r) setFirmaFallo(r.error); else setFirma(r); })
      .catch(() => { if (vivo) setFirmaFallo('Sin conexión no se puede poner un descuento.'); });
    return () => { vivo = false; };
  }, [restaurantId]);

  const cent = leerCentavos(otro);
  const tipo: TipoDescuento = pct != null ? 'percent' : 'amount';
  const valor = pct ?? (cent != null ? cent / 100 : 0);
  const monto = montoDescuento(descuento.base, tipo, valor);
  const deMas = centavos(monto) > centavos(descuento.base);
  const cambia = monto > 0 && !deMas;
  const nuevo = (centavos(porCobrar) + centavos(descuento.actual) - centavos(monto)) / 100;
  const porque = (motivo ?? otroMotivo).trim();
  const pideFirma = firma?.firmaSolo === false;
  const sinEncargado = pideFirma && firma.encargados.length === 0;
  const firmado = !!firma && (!pideFirma || (!!encargado && pin.length === PIN_LENGTH));
  const falta = !cambia ? 'Elige cuánto se le quita'
    : porque.length < MOTIVO_MIN ? 'Elige el motivo'
      : !firmado ? (firma || firmaFallo ? 'Falta quién autoriza' : 'Un momento…') : null;

  function enviar(quitar: boolean) {
    if (enviando || !firmado || (!quitar && falta)) return;
    setError(null);
    setQuitando(quitar);
    startEnviar(async () => {
      try {
        const res = await descontarMesa(restaurantId, {
          mesa, cuenta, tipo: quitar ? 'amount' : tipo, valor: quitar ? 0 : valor,
          motivo: quitar ? 'Se quitó el descuento' : porque, encargado, pin,
        });
        if (!res.error) { await onAplicado(); return; }
        setError(res.error);
        await onReleer();
      } catch {
        // Pudo haberse aplicado: la cuenta releída lo dice.
        setError('Se perdió la conexión. Revisa el total antes de volver a intentarlo.');
        await onReleer();
      } finally { setPin(''); }
    });
  }

  return (
    <HojaDeCobro
      label={`Descuento · ${titulo}`}
      total={money(cambia ? nuevo : porCobrar)}
      antes={cambia && centavos(nuevo) !== centavos(porCobrar) ? money(porCobrar) : undefined}
      volver="Volver al cobro"
      onClose={() => { if (!enviando) onVolver(); }}
      footer={(
        <>
          {error && <p role="alert" className={css.mal}>{error}</p>}
          <button type="button" className="pase-boton" data-pri data-alto disabled={!!falta || enviando} aria-busy={enviando} onClick={() => enviar(false)}>
            {enviando && !quitando ? 'Descontando…' : falta ?? `Descontar ${money(monto)}`}
          </button>
          {descuento.actual > 0 && (
            <button type="button" className="pase-boton" data-alto disabled={!firmado || enviando} onClick={() => enviar(true)}>
              {enviando && quitando ? 'Quitando…' : `Quitar el descuento de ${money(descuento.actual)}`}
            </button>
          )}
        </>
      )}
    >
      <div role="group" aria-labelledby="descuento-cuanto">
        <p id="descuento-cuanto" className={css.etiqueta}>¿Cuánto se le quita?</p>
        <div className={css.billetes}>
          {PORCENTAJES.map((p) => (
            <button key={p} type="button" className="pase-boton" aria-pressed={pct === p} disabled={enviando}
              onClick={() => { setPct(p); setOtro(''); }}>{p}%</button>
          ))}
          <input className={css.campo} inputMode="decimal" autoComplete="off" maxLength={11} placeholder="Otro" aria-label="Otra cantidad, en quetzales"
            value={otro} disabled={enviando} onChange={(e) => { setOtro(e.target.value); setPct(null); }} />
        </div>
        {(deMas || (otro.trim() !== '' && cent == null)) && (
          <p role="alert" className={css.mal} style={{ marginTop: 8 }}>
            {deMas ? `No puede pasar de ${money(descuento.base)}: la propina no se descuenta.` : 'Escribe una cantidad con hasta dos decimales.'}
          </p>
        )}
      </div>

      <div role="group" aria-labelledby="descuento-motivo">
        <p id="descuento-motivo" className={css.etiqueta}>¿Por qué?</p>
        <div className={css.motivos}>
          {MOTIVOS.map((m) => (
            <button key={m} type="button" className="pase-boton" aria-pressed={motivo === m} disabled={enviando}
              onClick={() => { setMotivo(m); setOtroMotivo(''); }}>{m}</button>
          ))}
          <input className={css.campo} autoComplete="off" maxLength={MOTIVO_MAX} placeholder="Escribir otro motivo" aria-label="Otro motivo"
            value={otroMotivo} disabled={enviando} onChange={(e) => { setOtroMotivo(e.target.value); setMotivo(null); }} />
        </div>
      </div>

      {firmaFallo && <p role="alert" className={css.mal}>{firmaFallo}</p>}
      {sinEncargado && (
        <p className={css.aviso}>Lo autoriza un encargado y ninguno tiene PIN puesto. El dueño se lo pone en Personal.</p>
      )}
      {pideFirma && !sinEncargado && (
        <div role="group" aria-labelledby="descuento-firma">
          <p id="descuento-firma" className={css.etiqueta}>¿Quién autoriza?</p>
          <div className={css.motivos}>
            {firma.encargados.map((a) => (
              <button key={a.id} type="button" className="pase-boton" aria-pressed={encargado === a.id} disabled={enviando}
                onClick={() => { setEncargado(a.id); setPin(''); }}>{`${a.name} · ${a.role}`}</button>
            ))}
            {encargado && (
              <input key={encargado} className={`${css.campo} ${css.pin}`} type="password" inputMode="numeric" autoComplete="off" autoFocus
                placeholder="Su PIN" aria-label="PIN de quien autoriza" value={pin} disabled={enviando}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, PIN_LENGTH))} />
            )}
          </div>
        </div>
      )}
    </HojaDeCobro>
  );
}
