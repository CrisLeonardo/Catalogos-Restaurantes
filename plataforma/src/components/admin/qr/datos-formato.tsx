'use client';

import { useId, useState } from 'react';
import PanelLink from '@/components/admin/panel-link';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { faltaEnCombo, paraElCombo, type ComboDelCartel } from '@/lib/combo-atrae';
import { fechaElegida, nombreYDia, proximasFechas, type FechaId } from '@/lib/fechas-atrae';
import { numeroDelPrecio, type DatoExtra, type RespuestasFormato } from '@/lib/formatos-atrae';
import type { DatosAtrae, PlatilloAtrae } from '@/lib/atrae-clientes';
import { hora12 } from '@/lib/atrae-clientes';
import s from './redes.module.css';
import { ListRow } from '@/components/ui/list-row';
import { cn } from '@/lib/utils';

const HORAS = Array.from({ length: 24 }, (_, h) => h);

/** Los que llevan otros platillos: cómo se llama cada uno en el cartel. */
const OTROS: Partial<Record<DatoExtra, readonly string[]>> = { rival: ['La otra mitad'], menu: ['También hay', 'Y también'], cuatro: ['Segundo', 'Tercero', 'Cuarto'] };

/** La oferta que se cobra sola (migración 221): en qué va y qué se puede hacer. */
export interface OfertaSola {
  estado: 'por-activar' | 'puesta' | 'a-mano';
  ocupada: boolean;
  error: string | null;
  /** Falta el precio o las horas no cuadran. */
  incompleta: boolean;
  activar: () => void;
  quitar: () => void;
  /** «Prefiero cobrarla yo» y su regreso. */
  aMano: (v: boolean) => void;
}

/** «El combo» de un platillo que todavía no es uno: con qué va y ponerlo en la carta. */
export interface ComboEnCarta {
  combo: ComboDelCartel;
  /** Los platillos que lo acompañan, ya resueltos. */
  van: readonly PlatilloAtrae[];
  ocupado: boolean;
  error: string | null;
  poner: () => void;
}

/* El dato que algunos formatos necesitan para decir la verdad. Va a la vista, debajo de la tira, y no dentro de «Editar»: sin él no se puede
   compartir. */
export function DatosDelFormato({ pide, platillo, atrae, hoy, otros, setOtros, respuestas, setRespuestas, oferta, combo }: {
  pide: DatoExtra;
  platillo: PlatilloAtrae | undefined;
  atrae: DatosAtrae;
  hoy: Date;
  /** Los otros platillos del cartel, ya resueltos. */
  otros: readonly PlatilloAtrae[];
  setOtros: (ids: string[]) => void;
  respuestas: RespuestasFormato;
  setRespuestas: (r: RespuestasFormato) => void;
  /** null = en este restaurante la oferta solo la cobra el dueño. */
  oferta: OfertaSola | null;
  /** null = el platillo ya es un combo de la carta: no hay nada que preguntar. */
  combo: ComboEnCarta | null;
}) {
  const id = useId();
  const [otroCombo, setOtroCombo] = useState(false);
  const set = (c: Partial<RespuestasFormato>) => setRespuestas({ ...respuestas, ...c });
  const numero = (t: string) => { const n = numeroDelPrecio(t); return n === null ? undefined : n; };

  const nombres = OTROS[pide];
  if (nombres) {
    const cuantos = nombres.length;
    const lista = atrae.platillos.filter((p) => p.id !== platillo?.id && (pide === 'menu' || p.foto));
    return (
      <div className={cuantos > 1 ? s.datosDos : s.datos}>
        {nombres.map((nombre, i) => (
          <label key={i} className={s.campo} htmlFor={`${id}-${i}`}>
            {nombre}
            <select id={`${id}-${i}`} className="adm-field" value={otros[i]?.id ?? ''}
              onChange={(e) => { const sig = otros.map((o) => o.id); sig[i] = e.target.value; setOtros(sig.filter(Boolean)); }}>
              {lista.filter((p) => p.id === otros[i]?.id || !otros.some((o, j) => j < cuantos && o.id === p.id)).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
        ))}
      </div>
    );
  }

  if (pide === 'combo') {
    if (!combo || !platillo) return null;
    const { van, ocupado } = combo, { enCarta, precio, suman } = combo.combo;
    const puesto = enCarta && (
      <>
        <p className={s.lista} role="status">Ya está en tu carta a {precio}. Quien lo pida paga eso, sin que cobres nada a mano.</p>
        <span className={s.dosEnlaces}>
          <PanelLink href={`/admin/menu/productos/${enCarta.id}`} className={s.enlace}>Cambiarlo en Menú</PanelLink>
          {!otroCombo && <button type="button" className={s.enlace} onClick={() => setOtroCombo(true)}>Juntarlo con otra cosa</button>}
        </span>
      </>
    );
    if (puesto && !otroCombo) return <div className={s.datos}>{puesto}</div>;
    const opciones = paraElCombo(atrae.platillos, platillo);
    const elegir = (i: number, ref: string) => { const sig = van.map((p) => p.id); sig[i] = ref; set({ con: sig.filter(Boolean) }); };
    return (
      <div className={s.datos}>
        <div className={s.datosDos} role="group" aria-label="Lo que trae el combo">
          {['¿Con qué va?', 'Y con'].slice(0, opciones.length).map((nombre, i) => (
            <label key={nombre} className={s.campo} htmlFor={`${id}-c${i}`}>{nombre}
              <select id={`${id}-c${i}`} className="adm-field" disabled={ocupado} value={van[i]?.id ?? ''} onChange={(e) => elegir(i, e.target.value)}>
                {i > 0 && <option value="">Nada más</option>}
                {opciones.filter((p) => p.id === van[i]?.id || !van.includes(p)).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
              </select>
            </label>
          ))}
          {!enCarta && (
            <label className={s.campo} htmlFor={`${id}-cp`}>Precio del combo
              <input id={`${id}-cp`} className="adm-field" disabled={ocupado} inputMode="decimal" maxLength={8} defaultValue={respuestas.precioCombo ?? ''} placeholder={suman ? `Menos de ${suman}` : ''}
                onChange={(e) => set({ precioCombo: numero(e.target.value) })} />
            </label>
          )}
        </div>
        {puesto || (
          <>
            {suman && <small className={s.nota}>Por separado suman {suman}.</small>}
            <Button type="button" size="action" className="w-full" disabled={!!faltaEnCombo(combo.combo) || ocupado} onClick={combo.poner}>{ocupado ? 'Poniéndolo…' : 'Poner en mi carta'}</Button>
          </>
        )}
        {combo.error && <p className={s.aviso} role="alert">{combo.error}</p>}
      </div>
    );
  }

  if (pide === 'hornada') {
    return (
      <div className={s.datos}>
        <label className={s.campo} htmlFor={`${id}-s`}>¿A qué hora sale?
          <select id={`${id}-s`} className="adm-field" value={respuestas.sale ?? ''} onChange={(e) => set({ sale: e.target.value ? Number(e.target.value) : undefined })}>
            <option value="">Elige la hora</option>
            {HORAS.map((h) => <option key={h} value={h}>{hora12(`${h}:00`)}</option>)}
          </select>
        </label>
      </div>
    );
  }

  if (pide === 'fecha') {
    return (
      <div className={s.datos}>
        <label className={s.campo} htmlFor={`${id}-f`}>¿Para qué fecha?
          <select id={`${id}-f`} className="adm-field" value={fechaElegida(hoy, respuestas.fecha).id} onChange={(e) => set({ fecha: e.target.value as FechaId })}>
            {proximasFechas(hoy).map((f) => <option key={f.id} value={f.id}>{nombreYDia(f)}</option>)}
          </select>
        </label>
      </div>
    );
  }

  if (pide === 'quedan') {
    return (
      <div className={s.datos}>
        <label className={s.campo} htmlFor={`${id}-q`}>¿Cuántas porciones te quedan?
          <input id={`${id}-q`} className="adm-field" inputMode="numeric" maxLength={3} value={respuestas.quedan ?? ''} placeholder="8"
            onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '')); set({ quedan: n > 0 ? n : undefined }); }} />
        </label>
        {platillo?.quedan ? <small className={s.nota}>Tu inventario marca {platillo.quedan}.</small> : null}
      </div>
    );
  }

  if (pide === 'oferta') {
    return (
      <div className={s.datos}>
        <fieldset className={s.datosTres} disabled={oferta?.estado === 'puesta' || oferta?.ocupada}>
          <legend className="sr-only">La oferta</legend>
          <label className={s.campo} htmlFor={`${id}-d`}>Desde
            <select id={`${id}-d`} className="adm-field" value={respuestas.desde ?? 15} onChange={(e) => set({ desde: Number(e.target.value) })}>
              {HORAS.map((h) => <option key={h} value={h}>{hora12(`${h}:00`)}</option>)}
            </select>
          </label>
          <label className={s.campo} htmlFor={`${id}-h`}>Hasta
            <select id={`${id}-h`} className="adm-field" value={respuestas.hasta ?? 17} onChange={(e) => set({ hasta: Number(e.target.value) })}>
              {HORAS.map((h) => <option key={h} value={h}>{hora12(`${h}:00`)}</option>)}
            </select>
          </label>
          <label className={s.campo} htmlFor={`${id}-p`}>Precio de oferta
            <input id={`${id}-p`} className="adm-field" inputMode="decimal" maxLength={8} defaultValue={respuestas.precioOferta ?? ''} placeholder={platillo ? `Menos de ${platillo.precioTexto}` : ''}
              onChange={(e) => set({ precioOferta: numero(e.target.value) })} />
          </label>
        </fieldset>
        {oferta?.estado === 'puesta' ? (
          <>
            <p className={s.lista} role="status">Ya está puesta: de {hora12(`${respuestas.desde ?? 15}:00`)} a {hora12(`${respuestas.hasta ?? 17}:00`)}, quien entre por tu enlace la ve a ese precio. Ahora compártela.</p>
            <button type="button" className={s.enlace} disabled={oferta.ocupada} onClick={oferta.quitar}>{oferta.ocupada ? 'Quitando…' : 'Quitar la oferta'}</button>
          </>
        ) : oferta?.estado === 'por-activar' ? (
          <>
            <small className={s.nota}>Quien entre por tu enlace la verá puesta a esas horas, y se quita sola. Por teléfono o en el local la cobras tú.</small>
            <Button type="button" size="touch" className="w-full" disabled={oferta.incompleta || oferta.ocupada} onClick={oferta.activar}>{oferta.ocupada ? 'Activando…' : 'Activar la oferta'}</Button>
            <button type="button" className={s.enlace} onClick={() => oferta.aMano(true)}>Prefiero cobrarla yo</button>
          </>
        ) : (
          <>
            <small className={s.nota}>Esta oferta la cobras tú: en tu carta en línea el precio sigue igual.</small>
            {oferta && <button type="button" className={s.enlace} onClick={() => oferta.aMano(false)}>Que se cobre sola</button>}
          </>
        )}
        {oferta?.error && <p className={s.aviso} role="alert">{oferta.error}</p>}
      </div>
    );
  }

  const elegida = atrae.resenas?.find((r) => r.texto === respuestas.resena);
  return (
    <div className={s.datos}>
      <label className={s.campo} htmlFor={`${id}-r`}>Lo que te escribió un cliente
        <textarea id={`${id}-r`} className="adm-field" rows={2} maxLength={110} value={respuestas.resena ?? ''}
          onChange={(e) => set({ resena: e.target.value, quien: undefined })} />
      </label>
      {atrae.resenas?.some((r) => r.texto !== respuestas.resena) && (
        <button type="button" className={s.enlace} onClick={() => {
          const r = atrae.resenas!, i = r.findIndex((x) => x.texto === respuestas.resena);
          set({ resena: r[(i + 1) % r.length].texto, quien: undefined });
        }}>{respuestas.resena ? 'Ver otro comentario' : 'Usar uno de tus clientes'}</button>
      )}
      {elegida?.quien && (
        <ListRow className={cn('min-h-0 p-0', s.interruptor)}>
          <span>Firmar como {elegida.quien}, con su permiso</span>
          <Switch checked={respuestas.quien === elegida.quien} onCheckedChange={(v) => set({ quien: v ? elegida.quien! : undefined })} aria-label={`Firmar como ${elegida.quien}`} />
        </ListRow>
      )}
    </div>
  );
}
