'use client';

/* LA COMANDA — qué se pidió, qué falta servir y cerrar.
   ------------------------------------------------------------------
   En el orden en que pasan las cosas:

     QR           lo que el cliente pidió desde la mesa y espera respuesta;
     SIN ENVIAR   lo que se acaba de apuntar: lo único con ± y nota;
     FALTA SERVIR ya salió a cocina y no está en la mesa;
     EN LA MESA   puesto delante del cliente.

   El rótulo de «Sin enviar» solo sale si hay algo más debajo: con la mesa
   recién abierta, la lista se explica sola.

   Anular (migración 079) no lleva botón en el renglón: tocar el platillo
   abre lo que se puede hacer con él. Un botón de anular a un dedo de
   «Servido» es un error esperando a pasar. */

import { Icon } from '@/components/icons';
import { importeLinea, type LineaServicio, type ResumenComanda } from '@/lib/servicio/comanda';
import type { AtencionServicio } from '@/lib/servicio/estado';
import css from './tomar.module.css';

export interface ComandaProps {
  resumen: ResumenComanda;
  money: (n: number) => string;
  /** Lo que el comensal pidió por QR y espera aceptación. */
  pendientes: { id: string; texto: string; unidades: number } | null;
  onAceptarQr: () => void;
  onRechazarQr: () => void;
  atencion: AtencionServicio;
  onAtender: () => void;
  /** ± de una línea sin enviar. */
  onStep: (l: LineaServicio, delta: number) => void;
  /** ✎ de una línea sin enviar: abre sus opciones. */
  onEditar: (l: LineaServicio) => void;
  /** «Servido» de una línea ya en cocina. */
  onServir: (l: LineaServicio) => void;
  /** «Servir todo»: todo lo que está en «Falta servir» y ya confirmó la nube. */
  onServirTodo?: () => void;
  /** El cuerpo de una línea ya enviada: anular, deshacer servido. */
  onLinea: (l: LineaServicio) => void;
  aprendiz: boolean;
  /** Mientras se envía o se sirve, para no dejar tocar dos veces. */
  ocupado: boolean;
  /** «Otra ronda»: copia la última ronda enviada al carrito. Sin rondas, no llega. */
  onOtraRonda?: () => void;
  /** Cuántas unidades tiene esa última ronda, para el botón. */
  unidadesRonda?: number;
  /** Alergias anotadas en la mesa: van arriba de todo, en rojo. */
  alergia?: string | null;
  /** Qué decir cuando no hay nada pedido. */
  sinNada?: string;
}

export default function Comanda({
  resumen, money, pendientes, onAceptarQr, onRechazarQr, atencion, onAtender,
  onStep, onEditar, onServir, onServirTodo, onLinea, aprendiz, ocupado, onOtraRonda, unidadesRonda = 0, alergia = null, sinNada = 'Toca un platillo y aparece aquí.',
}: ComandaProps) {
  const { nuevas, cocina, servidas, nCocina, nServidas } = resumen;
  const vacia = nuevas.length + cocina.length + servidas.length === 0 && !pendientes;
  const soloNuevas = cocina.length + servidas.length === 0;
  /* Lo que se está enviando todavía no tiene pedido al que marcarle nada. */
  const servibles = cocina.filter((l) => !l.enviando).reduce((s, l) => s + l.cantidad, 0);

  return (
    <div className={css.comanda}>
      {alergia && <Alergia texto={alergia} />}

      {atencion && (
        <div className={css.llama} role="status">
          <span>{atencion === 'cuenta' ? 'Pide la cuenta' : 'Te llama'}</span>
          <button type="button" className="pase-boton" onClick={onAtender}>
            {atencion === 'cuenta' ? 'Voy a cobrar' : 'Ya voy'}
          </button>
        </div>
      )}

      {pendientes && (
        <div className={css.qr}>
          <b>El cliente pidió {pendientes.unidades} {pendientes.unidades === 1 ? 'cosa' : 'cosas'} desde el QR</b>
          <span>{pendientes.texto}</span>
          <div>
            <button type="button" className="pase-boton" data-pri onClick={onAceptarQr} disabled={ocupado}>Aceptar y mandar</button>
            <button type="button" className="pase-boton" onClick={onRechazarQr} disabled={ocupado}>Rechazar</button>
          </div>
        </div>
      )}

      {nuevas.length > 0 && (
        <section>
          {!soloNuevas && <h3 className={css.titulo}>Sin enviar</h3>}
          {aprendiz && (
            <p className={css.ayuda}>
              Cocina todavía no ha visto esto. Toca «Revisar pedido» y confirma con «Enviar a cocina».
            </p>
          )}
          <ul className={css.lineas}>
            {nuevas.map((l) => <LineaNueva key={l.id} linea={l} money={money} onStep={onStep} onEditar={onEditar} />)}
          </ul>
        </section>
      )}

      {cocina.length > 0 && (
        <section>
          <h3 className={css.titulo}>
            Falta servir · {nCocina}
            {onServirTodo && servibles >= 2 && (
              <button type="button" className="pase-boton" onClick={onServirTodo} disabled={ocupado}>Servir todo</button>
            )}
          </h3>
          <ul className={css.lineas}>
            {cocina.map((l) => (
              <li key={l.id} data-pagada={l.pagada || undefined}>
                <Renglon linea={l} onLinea={onLinea} />
                {l.pagada && <span className={css.pagado}>Pagado</span>}
                {l.enviando
                  ? <span className={css.enviando} role="status">Enviando…</span>
                  : <button type="button" className="pase-boton" onClick={() => onServir(l)} disabled={ocupado}>Servido</button>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {servidas.length > 0 && (
        <section>
          <h3 className={css.titulo}>En la mesa · {nServidas}</h3>
          <ul className={css.lineas}>
            {servidas.map((l) => (
              <li key={l.id} data-pagada={l.pagada || undefined}>
                <Renglon linea={l} onLinea={onLinea} />
                {l.pagada && <span className={css.pagado}>Pagado</span>}
                <span className={css.importe}>{money(importeLinea(l))}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {vacia && <p className={css.calma}>{sinNada}</p>}

      {/* «Otra igual»: la mitad de los pedidos de una mesa de amigos. Va al
          pedido para revisarla, nunca directo a cocina. */}
      {onOtraRonda && unidadesRonda > 0 && (
        <button type="button" className="pase-boton" onClick={onOtraRonda} disabled={ocupado}>
          <Icon name="undo" size={16} />
          Repetir la última ronda · {unidadesRonda}
        </button>
      )}
    </div>
  );
}

export function Alergia({ texto }: { texto: string }) {
  return (
    <p className={css.alergia} role="note">
      <Icon name="alertCircle" size={18} />
      <span><b>Alergia:</b> {texto}<small>Sale en cada comanda de esta mesa.</small></span>
    </p>
  );
}

/** Un platillo ya enviado: tocarlo abre lo que se puede hacer con él. */
function Renglon({ linea: l, onLinea }: { linea: LineaServicio; onLinea: (l: LineaServicio) => void }) {
  return (
    <button type="button" className={css.renglon} onClick={() => onLinea(l)} disabled={l.enviando}
      title={l.enviando ? 'Enviándose a cocina' : 'Ver qué se puede hacer con este platillo'}>
      <b>{l.cantidad}</b>
      <span className={css.nombre}>
        {l.nombre}
        {l.detalle && <small>{l.detalle}</small>}
        {l.nota && <small data-nota>{l.nota}</small>}
      </span>
    </button>
  );
}

/* ── Un renglón SIN ENVIAR ─────────────────────────────────────
   El mismo en la comanda y al revisar: lo que se corrige en un lado se
   corrige igual en el otro. En cantidad 1 el «−» se dibuja como papelera
   (EH-06): ese toque ya no resta, borra el renglón. */
export function LineaNueva({ linea: l, money, onStep, onEditar }: {
  linea: LineaServicio;
  money: (n: number) => string;
  onStep: (l: LineaServicio, delta: number) => void;
  onEditar: (l: LineaServicio) => void;
}) {
  const ultimo = l.cantidad <= 1;
  return (
    <li data-nueva>
      <span className={css.pasos}>
        <button type="button" data-quitar={ultimo || undefined} onClick={() => onStep(l, -1)} data-noautofocus
          aria-label={ultimo ? `Quitar ${l.nombre} del pedido` : `Quitar uno de ${l.nombre}`}>
          <Icon name={ultimo ? 'trash' : 'minus'} size={ultimo ? 16 : 17} />
        </button>
        <b>{l.cantidad}</b>
        <button type="button" onClick={() => onStep(l, 1)} aria-label={`Agregar otro ${l.nombre}`} data-noautofocus>
          <Icon name="plus" size={17} />
        </button>
      </span>
      <span className={css.nombre}>
        {l.nombre}
        {l.libre && <small>No está en la carta</small>}
        {l.detalle && <small>{l.detalle}</small>}
        {l.nota && <small data-nota>{l.nota}</small>}
        {l.carrito?.errorEnvio && <small data-error role="status">{l.carrito.errorEnvio}</small>}
        {!l.libre && (
          <button type="button" className={css.nota} onClick={() => onEditar(l)} data-noautofocus
            aria-label={`${l.detalle || l.nota ? 'Cambiar las opciones' : 'Agregar nota u opciones'} de ${l.nombre}`}>
            {l.detalle || l.nota ? 'Cambiar' : 'Agregar nota'}
          </button>
        )}
      </span>
      <span className={css.importe}>{money(importeLinea(l))}</span>
    </li>
  );
}
