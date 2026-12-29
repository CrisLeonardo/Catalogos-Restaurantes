'use client';

import { useId, useRef, useState } from 'react';
import AssetImage from '@/components/asset-image';
import { Switch } from '@/components/ui/switch';
import {
  COLORES_EXTRA, estilosPosibles, NOMBRE_ESTILO,
  type DatosAtrae, type Edicion, type Estilo, type Pieza, type textosDePieza,
} from '@/lib/atrae-clientes';
import { sinGratis } from '@/lib/avisos-atrae';
import { disenoDeCarta, esDeCarta } from '@/lib/carta-atrae';
import { esConDato } from '@/lib/dato-atrae';
import { conColor, cuantosColores, elQueLeVa, muestraDe } from '@/lib/colores-atrae';
import { coloresEnLinea, EN_LINEA_ATRAE, esEnLinea, MAX_FRASE } from '@/lib/en-linea-atrae';
import type { FotosFormato } from '@/lib/documents/formatos-art';
import type { Marco } from '@/lib/documents/formatos-pincel';
import { tonoDe } from '@/lib/documents/foto-luz';
import { formatoPorId, type DatosFormato, type FormatoId } from '@/lib/formatos-atrae';
import { enUnRenglon } from '@/lib/frases-atrae';
import { AcomodarFoto } from './acomodar-foto';
import s from './redes.module.css';
import { ListRow } from '@/components/ui/list-row';
import { cn } from '@/lib/utils';

/** El mapa con esa clave puesta, o sin ella si el valor vuelve al de siempre; undefined si queda vacío. */
function conClave<T>(m: Partial<Record<FormatoId, T>> | undefined, k: FormatoId, v: T | undefined): Partial<Record<FormatoId, T>> | undefined {
  const sig = { ...m };
  if (v === undefined || v === '') delete sig[k]; else sig[k] = v;
  return Object.keys(sig).length ? sig : undefined;
}

/* ── Editar: lo justo para que sea suya, sin volverse Canva ─────────── */
export function Editor({ pieza, atrae, original, conNombre, edicion, setEdicion, cartel, deQuien, frase, frases, datos, fotos, estilo, hayFoto, accent, fotoTel, setFotoTel, papel }: {
  pieza: Pieza; atrae: DatosAtrae; original: ReturnType<typeof textosDePieza>; edicion: Edicion | undefined;
  /** El cartel dice el nombre del platillo o del premio: se puede cambiar. */
  conNombre: boolean;
  setEdicion: (e: Edicion | undefined) => void;
  /** El formato con que sale; null = el clásico, que tiene sus propios estilos y colores. */
  cartel: FormatoId | null;
  /** El platillo de la foto que lleva. */
  deQuien: string | null;
  /** La que lleva ahora y las que hay listas para ese platillo. */
  frase: string; frases: readonly string[];
  datos: DatosFormato | null; fotos: FotosFormato | null;
  estilo: Estilo; hayFoto: boolean; accent: string;
  fotoTel: string | null; setFotoTel: (url: string | null) => void;
  /** Lo que cambia si se imprime con su código: el lugar de la foto depende del tamaño, y cabe un renglón más. */
  papel?: { marco: Marco | null; sinFoto: boolean; maxNota: number };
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
  const puesta = cartel && !fotoTel && deQuien ? deQuien : e.fotoDe ?? (pieza.tipo === 'platillo' ? pieza.ref : undefined);
  // Los de «Pide en línea» comparten frase, foto y color: cambiar de diseño no los borra.
  const deCarta = cartel && esEnLinea(cartel) ? EN_LINEA_ATRAE.find((x) => x.id === cartel)! : null;
  const setEnLinea = (cambio: Edicion['enLinea']) => {
    const sig = Object.fromEntries(Object.entries({ ...e.enLinea, ...cambio }).filter(([, v]) => v !== undefined && v !== '' && v !== 0));
    set({ enLinea: Object.keys(sig).length ? sig : undefined });
  };
  // Los que nacen de su carta llevan sus colores, y algunos no llevan foto: si no hay ninguna, se deja ponerle una y le salen los demás.
  const naceDeCarta = cartel && esDeCarta(cartel) ? disenoDeCarta(cartel) : null;
  // Los que llevan un dato también salen con ella.
  const conDato = esConDato(cartel) && !!atrae.estilo;
  const suFrase = e.enLinea?.frase && !frases.includes(e.enLinea.frase) ? e.enLinea.frase : '';
  const tienePuntos = !!(original.insignia || original.tarjeta);
  // El diseño se escoge afuera: no cuenta como cambio.
  const dePideEnLinea = pieza.tipo === 'sin-llamar' && !!cartel;
  const editada = !!fotoTel || (dePideEnLinea
    ? !!(e.enLinea?.frase || e.enLinea?.color || e.enLinea?.nota) || Object.keys(e).some((k) => k !== 'formato' && k !== 'enLinea')
    : !!edicion);
  const formato = cartel ? formatoPorId(cartel) : null;
  const deColor = cartel && !conDato && conColor(cartel) ? cartel : null;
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
      {cartel && formato?.frase && frases.length > 0 && (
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
      {deCarta && (
        <div className={s.campo}>
          <label htmlFor={`${id}-frase`}>Frase</label>
          <ul className={s.frases} aria-label="Frases listas">
            {frases.map((f, i) => (
              <li key={f}><button type="button" aria-pressed={f === frase} onClick={() => setEnLinea({ frase: i ? f : undefined })}>{f}</button></li>
            ))}
          </ul>
          <input id={`${id}-frase`} className="adm-field" maxLength={MAX_FRASE} value={suFrase} placeholder="O escribe la tuya"
            onChange={(x) => setEnLinea({ frase: x.target.value.trimStart() })} />
        </div>
      )}
      {papel && (
        <label className={s.campo} htmlFor={`${id}-nota`}>Un renglón más, si quieres
          <input id={`${id}-nota`} className="adm-field" maxLength={papel.maxNota} value={e.enLinea?.nota ?? ''} placeholder="Wi-Fi: rincon · clave: provecho"
            onChange={(x) => setEnLinea({ nota: x.target.value.trimStart() })} />
        </label>
      )}
      {conNombre && (
        <label className={s.campo} htmlFor={`${id}-tit`}>{cartel ? 'Nombre en el cartel' : 'Título'}
          <input id={`${id}-tit`} className="adm-field" maxLength={90} value={e.titulo ?? ''} placeholder={cartel && pieza.tipo === 'premio' ? sinGratis(pieza.nombre) : original.titulo}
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

      {!papel?.sinFoto && (!deCarta || deCarta.foto) && !(naceDeCarta?.sinFoto && hayFoto) && <div className={s.campo}>
        <div className={s.filaFoto}>
          <span>Foto</span>
          <span className={s.dosEnlaces}>
            {cartel && fotos && !naceDeCarta?.sinFoto && (
              <button type="button" className={s.enlace} onClick={() => setAbre(abre === 'acomodar' ? null : 'acomodar')} aria-expanded={abre === 'acomodar'}>
                {abre === 'acomodar' ? 'Cerrar' : 'Mover y acercar'}
              </button>
            )}
            <button type="button" className={s.enlace} onClick={() => setAbre(abre === 'fotos' ? null : 'fotos')} aria-expanded={abre === 'fotos'}>
              {abre === 'fotos' ? 'Cerrar' : hayFoto || (cartel && !naceDeCarta?.sinFoto) ? 'Cambiar' : 'Ponerle una'}
            </button>
          </span>
        </div>
        {abre === 'acomodar' && cartel && datos && fotos && (
          <AcomodarFoto
            id={cartel} datos={datos} fotos={fotos} encuadre={e.encuadre} onCambio={(encuadre) => set({ encuadre, ...(deCarta && encuadre && !fotoTel && deQuien ? { fotoDe: deQuien } : {}) })}
            marco={papel?.marco ?? undefined}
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
            <small className={s.nota}>La foto del teléfono solo se usa {papel ? 'aquí' : 'en esta imagen'}: no se sube a ningún lado.</small>
          </>
        )}
      </div>}

      {(deCarta || naceDeCarta || conDato) && atrae.estilo && (
        <div className={s.campo}>
          Color
          <div className={s.colores} role="radiogroup" aria-label="Color">
            {coloresEnLinea(atrae.estilo).map((c, i) => (
              <button key={c} type="button" role="radio" aria-checked={(e.enLinea?.color ?? 0) === i} aria-label={i === 0 ? 'El de tu carta' : `Color ${i + 1}`}
                style={{ background: c }} onClick={() => setEnLinea({ color: i })} />
            ))}
          </div>
        </div>
      )}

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

      {(deCarta ? datos?.enLinea?.platos[0]?.precio : original.precio) && (!formato || formato.aSuGusto) && (
        <ListRow className={cn('min-h-0 p-0', s.interruptor)}>
          <span>Mostrar el precio</span>
          <Switch checked={e.verPrecio !== false} onCheckedChange={(v) => set({ verPrecio: v ? undefined : false })} aria-label="Mostrar el precio" />
        </ListRow>
      )}
      {tienePuntos && !cartel && (
        <ListRow className={cn('min-h-0 p-0', s.interruptor)}>
          <span>Mostrar los puntos</span>
          <Switch checked={e.verPuntos !== false} onCheckedChange={(v) => set({ verPuntos: v ? undefined : false })} aria-label="Mostrar los puntos" />
        </ListRow>
      )}

      {editada && (
        <button type="button" className={s.enlace} onClick={() => { setFotoTel(null); setEdicion(dePideEnLinea ? { formato: e.formato } : undefined); setAbre(null); }}>Volver a como estaba</button>
      )}
      <small className={s.nota}>{papel ? 'El código y «hecho con leogin» van siempre.' : conDato ? 'Tu nombre y «hecho con leogin» van siempre.' : deCarta || naceDeCarta ? 'Tu nombre, cómo pedir y «hecho con leogin» van siempre.' : 'El pie (cómo pedir y «hecho con leogin») va siempre.'} Los cambios se guardan en este aparato.</small>
    </div>
  );
}
