'use client';

import { useId, useRef, useState } from 'react';
import AssetImage from '@/components/asset-image';
import { Switch } from '@/components/ui/switch';
import {
  COLORES_EXTRA, estilosPosibles, NOMBRE_ESTILO,
  type DatosAtrae, type Edicion, type Estilo, type Pieza, type textosDePieza,
} from '@/lib/atrae-clientes';
import { platilloDelAviso } from '@/lib/avisos-atrae';
import { conColor, cuantosColores, elQueLeVa, muestraDe } from '@/lib/colores-atrae';
import type { FotosFormato } from '@/lib/documents/formatos-art';
import { tonoDe } from '@/lib/documents/foto-luz';
import { formatoPorId, type DatosFormato, type FormatoId } from '@/lib/formatos-atrae';
import { enUnRenglon } from '@/lib/frases-atrae';
import { AcomodarFoto } from './acomodar-foto';
import s from './redes.module.css';

/** El mapa con esa clave puesta, o sin ella si el valor vuelve al de siempre; undefined si queda vacío. */
function conClave<T>(m: Partial<Record<FormatoId, T>> | undefined, k: FormatoId, v: T | undefined): Partial<Record<FormatoId, T>> | undefined {
  const sig = { ...m };
  if (v === undefined || v === '') delete sig[k]; else sig[k] = v;
  return Object.keys(sig).length ? sig : undefined;
}

/* ── Editar: lo justo para que sea suya, sin volverse Canva ─────────── */
export function Editor({ pieza, atrae, original, conNombre, edicion, setEdicion, cartel, frase, frases, datos, fotos, estilo, hayFoto, accent, fotoTel, setFotoTel }: {
  pieza: Pieza; atrae: DatosAtrae; original: ReturnType<typeof textosDePieza>; edicion: Edicion | undefined;
  /** El cartel dice el nombre del platillo o del premio: se puede cambiar. */
  conNombre: boolean;
  setEdicion: (e: Edicion | undefined) => void;
  /** El formato con que sale; null = el clásico, que tiene sus propios estilos y colores. */
  cartel: FormatoId | null;
  /** La que lleva ahora y las que hay listas para ese platillo. */
  frase: string; frases: readonly string[];
  datos: DatosFormato | null; fotos: FotosFormato | null;
  estilo: Estilo; hayFoto: boolean; accent: string;
  fotoTel: string | null; setFotoTel: (url: string | null) => void;
}) {
  const id = useId();
  const archivo = useRef<HTMLInputElement | null>(null);
  const [abre, setAbre] = useState<'fotos' | 'acomodar' | null>(null);
  const e = edicion ?? {};
  const set = (cambio: Partial<Edicion>) => {
    const sig: Edicion = { ...e, ...cambio };
    (Object.keys(sig) as (keyof Edicion)[]).forEach((k) => { if (sig[k] === undefined || sig[k] === '') delete sig[k]; });
    setEdicion(sig);
  };
  const colores = [accent, ...COLORES_EXTRA];
  const fotosCarta = atrae.platillos.filter((p) => p.foto).slice(0, 18);
  // La que lleva: la elegida, la del platillo o la que tomó el aviso.
  const puesta = e.fotoDe ?? (pieza.tipo === 'platillo' ? pieza.ref : cartel ? platilloDelAviso(pieza.tipo, atrae)?.id : undefined);
  const tienePuntos = !!(original.insignia || original.tarjeta);
  const editada = !!edicion || !!fotoTel;
  const formato = cartel ? formatoPorId(cartel) : null;
  const deColor = cartel && conColor(cartel) ? cartel : null;
  // Sin escoger, el marcado es el que ya se ve: el que le va a su foto.
  const tono = deColor && datos && fotos ? e.tonos?.[deColor] ?? elQueLeVa(deColor, tonoDe(fotos.plato), datos.tipo, datos.comida === 'cena') : null;

  function delTelefono(ev: React.ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f || !f.type.startsWith('image/')) return;
    setFotoTel(URL.createObjectURL(f));
    // Con foto nueva, que se vea entera: ni en color liso ni con el encuadre de la otra.
    if (e.estilo === 'color' || e.encuadre) set({ encuadre: undefined, estilo: e.estilo === 'color' ? 'foto' : e.estilo });
    setAbre(null);
  }

  return (
    <div className={s.editor}>
      {!cartel && (
        <label className={s.campo} htmlFor={`${id}-ante`}>Frase de arriba
          <input id={`${id}-ante`} className="adm-field" maxLength={60} value={e.antetitulo ?? ''} placeholder={original.antetitulo}
            onChange={(x) => set({ antetitulo: x.target.value })} />
        </label>
      )}
      {cartel && formato?.frase && (
        <div className={s.campo}>
          <label htmlFor={`${id}-frase`}>Frase</label>
          {frases.length > 1 && (
            <ul className={s.frases} aria-label="Frases listas">
              {frases.map((f) => {
                const puesta = enUnRenglon(f) === enUnRenglon(frase);
                return (
                  <li key={f}>
                    <button type="button" aria-pressed={puesta} onClick={() => set({ frases: conClave(e.frases, cartel, f) })}>{enUnRenglon(f)}</button>
                  </li>
                );
              })}
            </ul>
          )}
          <input id={`${id}-frase`} className="adm-field" maxLength={formato.frase.max} value={enUnRenglon(e.frases?.[cartel] ?? '')} placeholder="O escribe la tuya"
            onChange={(x) => set({ frases: conClave(e.frases, cartel, x.target.value.trimStart()) })} />
        </div>
      )}
      {conNombre && (
        <label className={s.campo} htmlFor={`${id}-tit`}>{cartel ? 'Nombre en el cartel' : 'Título'}
          <input id={`${id}-tit`} className="adm-field" maxLength={90} value={e.titulo ?? ''} placeholder={cartel && pieza.tipo === 'premio' ? pieza.nombre : original.titulo}
            onChange={(x) => set({ titulo: x.target.value })} />
        </label>
      )}

      {hayFoto && !cartel && (
        <div className={s.campo} role="radiogroup" aria-label="Estilo">
          Estilo
          <div className={s.seg}>
            {estilosPosibles(true).map((st) => (
              <button key={st} type="button" role="radio" aria-checked={estilo === st} onClick={() => set({ estilo: st })}>{NOMBRE_ESTILO[st]}</button>
            ))}
          </div>
        </div>
      )}

      {!cartel && <div className={s.campo}>
        Color
        <div className={s.colores} role="radiogroup" aria-label="Color">
          {colores.map((c, i) => (
            <button key={c} type="button" role="radio" aria-checked={(e.color ?? 0) === i} aria-label={i === 0 ? 'El de tu marca' : `Color ${i + 1}`}
              style={{ background: c }} onClick={() => set({ color: i === 0 ? undefined : i })} />
          ))}
        </div>
      </div>}

      <div className={s.campo}>
        <div className={s.filaFoto}>
          <span>Foto</span>
          <span className={s.dosEnlaces}>
            {cartel && fotos && (
              <button type="button" className={s.enlace} onClick={() => setAbre(abre === 'acomodar' ? null : 'acomodar')} aria-expanded={abre === 'acomodar'}>
                {abre === 'acomodar' ? 'Cerrar' : 'Mover y acercar'}
              </button>
            )}
            <button type="button" className={s.enlace} onClick={() => setAbre(abre === 'fotos' ? null : 'fotos')} aria-expanded={abre === 'fotos'}>
              {abre === 'fotos' ? 'Cerrar' : hayFoto || cartel ? 'Cambiar' : 'Ponerle una'}
            </button>
          </span>
        </div>
        {abre === 'acomodar' && cartel && fotos && (
          <AcomodarFoto
            id={cartel} fotos={fotos} encuadre={e.encuadre} onCambio={(encuadre) => set({ encuadre })}
            luz={e.luz !== false} onLuz={(v) => set({ luz: v ? undefined : false })}
          />
        )}
        {abre === 'fotos' && (
          <>
            <button type="button" className={s.delTel} onClick={() => archivo.current?.click()}>Del teléfono o la computadora</button>
            <input ref={archivo} type="file" accept="image/*" hidden onChange={delTelefono} />
            {fotosCarta.length > 0 && (
              <ul className={s.fotos} aria-label="Fotos de tu carta">
                {fotosCarta.map((p) => (
                  <li key={p.id}>
                    <button type="button" aria-pressed={!fotoTel && puesta === p.id}
                      aria-label={p.nombre} onClick={() => { setFotoTel(null); set({ fotoDe: p.id, encuadre: undefined, estilo: e.estilo === 'color' ? 'foto' : e.estilo }); setAbre(null); }}>
                      <AssetImage src={p.foto!} alt="" fill sizes="80px" style={{ objectFit: 'cover' }} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
            <small className={s.nota}>La foto del teléfono solo se usa en esta imagen: no se sube a ningún lado.</small>
          </>
        )}
      </div>

      {deColor && tono !== null && (
        <div className={s.campo}>
          Color
          <div className={s.colores} role="radiogroup" aria-label="Color">
            {Array.from({ length: cuantosColores(deColor) + 1 }, (_, i) => (
              <button key={i} type="button" role="radio" aria-checked={tono === i} aria-label={i === 0 ? 'El de tu marca' : `Color ${i}`}
                style={{ background: muestraDe(deColor, i, accent) }} onClick={() => set({ tonos: conClave(e.tonos, deColor, i) })} />
            ))}
          </div>
        </div>
      )}

      {original.precio && (!formato || formato.aSuGusto) && (
        <div className={s.interruptor}>
          <span>Mostrar el precio</span>
          <Switch checked={e.verPrecio !== false} onCheckedChange={(v) => set({ verPrecio: v ? undefined : false })} aria-label="Mostrar el precio" />
        </div>
      )}
      {tienePuntos && !cartel && (
        <div className={s.interruptor}>
          <span>Mostrar los puntos</span>
          <Switch checked={e.verPuntos !== false} onCheckedChange={(v) => set({ verPuntos: v ? undefined : false })} aria-label="Mostrar los puntos" />
        </div>
      )}

      {editada && (
        <button type="button" className={s.enlace} onClick={() => { setFotoTel(null); setEdicion(undefined); setAbre(null); }}>Volver a como estaba</button>
      )}
      <small className={s.nota}>El pie (cómo pedir, tu dirección y «hecho con leogin») va siempre. Los cambios se guardan en este aparato.</small>
    </div>
  );
}
