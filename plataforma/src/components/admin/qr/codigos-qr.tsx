'use client';

/* ============================================================
   CÓDIGOS QR: DE LAS MESAS, EL MOSTRADOR Y LA BOLSA
   (maqueta docs/diseno/MAQUETA_CODIGOS_QR_2026-12-28.html)
   ------------------------------------------------------------
   Todo lo que lleva un código y se imprime, en un solo lugar. Se dice dónde
   va, cómo se pone y de qué tamaño; el diseño se escoge mirando y se edita
   como una publicación. «Así queda» es una pieza; «La hoja», lo que sale de
   la impresora: los dos son el mismo dibujo que se descarga.
   En la computadora: a la izquierda dónde va, al centro cómo se ve y a la
   derecha cómo se quiere. En el teléfono, lo mismo hacia abajo, con cada
   ajuste en su fila. Lo editado se guarda en el aparato, aparte de Redes:
   lo que se dice en una mesa no es lo que se publica.
   Reglas en `lib/impresos.ts`.
   ============================================================ */

import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { useToastManager } from '@/components/ui/toast';
import { conOrigen, leerEdiciones, textosDePieza, type DatosAtrae, type Edicion } from '@/lib/atrae-clientes';
import {
  codigoDe, consejoDe, leeA, MAX_NOTA, medidaDeTamano, mesasEnPalabras, MONTAJES, repartir, tamanosDe,
  type DisenoImpreso, type Lugar, type Montaje, type Tamano,
} from '@/lib/impresos';
import { nombreDeArchivo } from '@/lib/qr-material';
import { stableMenuSlugUrl, stableTableUrl } from '@/lib/tenant';
import type { Imagen } from '@/lib/documents/formatos-art';
import type { Marco } from '@/lib/documents/formatos-pincel';
import type { PiezaImpresa } from '@/lib/documents/impreso-art';
import { moverConFlechas } from '../mover-con-flechas';
import { Editor } from './editor-pieza';
import { useLogo } from './use-cartel';
import { useEsPc } from './use-es-pc';
import { nombreDeDiseno, pedirCodigos, useCodigo, useImpreso } from './use-impreso';
import s from './codigos.module.css';
import r from './redes.module.css';

export interface CodigosQRProps {
  restaurantId: string;
  restaurantName: string;
  slug: string;
  accent: string;
  atrae: DatosAtrae;
  /** Cuántas mesas hay guardadas; 0 = no se atiende en mesa. */
  mesas: number;
  /** Desde la mesa se puede pedir, no solo ver la carta. */
  pideEnMesa: boolean;
  /** Las que llegan escogidas (recién agregadas, o la que se tocó en el plano). */
  mesasIniciales?: readonly number[] | null;
  /** Quien solo lleva el salón ve los de las mesas y nada más. */
  soloMesas?: boolean;
  /** Se descargó o se imprimió. */
  onListo?: () => void;
}

type EnPapel = Exclude<Lugar, 'codigo'>;
type Vista = 'pieza' | 'hoja';
type Fila = 'mesas' | 'montaje' | 'tamano';

const LUGARES: readonly { id: Lugar; nombre: string; detalle: string; trazo: string }[] = [
  { id: 'mesas', nombre: 'Mesas', detalle: 'Con su número', trazo: 'M3 8h18M5 8v11M19 8v11M5 13h14' },
  { id: 'mostrador', nombre: 'Mostrador', detalle: 'Caja, puerta o vitrina', trazo: 'M4 10v10h16V10M3 10l2-6h14l2 6H3zM9 20v-5h6v5' },
  { id: 'bolsa', nombre: 'Bolsa', detalle: 'Tarjetitas para llevar', trazo: 'M5 8h14l1 12H4L5 8zM9 8V6a3 3 0 0 1 6 0v2' },
  { id: 'codigo', nombre: 'Solo código', detalle: 'Para tu imprenta', trazo: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 14h2M14 18v2M18 18h2v2h-2z' },
];
const TRAZO_MONTAJE: Record<Montaje, string> = {
  pie: 'M12 4L6 19h9L12 4zM12 4l6 13-3 2',
  acrilico: 'M7 3h10v14H7zM4 20h16M9 17v3M15 17v3',
  pegado: 'M5 5h14v9l-5 5H5zM14 19v-5h5',
};
const NOMBRE_ARCHIVO: Record<EnPapel, string> = { mesas: 'codigos-mesas', mostrador: 'codigo-mostrador', bolsa: 'tarjetitas-bolsa' };
const SIN_CONEXION = 'Revisa tu conexión y vuelve a intentarlo.';

const Icono = ({ d }: { d: string }) => <svg className={s.icono} viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>;

const claveDe = (que: 'ediciones' | 'ajustes', id: string) => `leogin:qr-${que}:${id}`;
const leer = (clave: string): unknown => { try { return JSON.parse(localStorage.getItem(clave) ?? '{}'); } catch { return {}; } };
const guardar = (clave: string, v: unknown) => { try { localStorage.setItem(clave, JSON.stringify(v)); } catch { /* sin almacenamiento */ } };

interface Ajustes { montaje: Montaje; tamanos: Record<string, string> }
const AJUSTES: Ajustes = { montaje: 'pie', tamanos: {} };
function leerAjustes(x: unknown): Ajustes {
  const a = (x && typeof x === 'object' ? x : {}) as Partial<Ajustes>;
  return {
    montaje: MONTAJES.find((m) => m.id === a.montaje)?.id ?? 'pie',
    tamanos: Object.fromEntries(Object.entries(a.tamanos && typeof a.tamanos === 'object' ? a.tamanos : {}).filter(([, v]) => typeof v === 'string').slice(0, 8)),
  };
}

export function CodigosQR({ restaurantId, restaurantName, slug, accent, atrae, mesas, pideEnMesa, mesasIniciales = null, soloMesas = false, onListo }: CodigosQRProps) {
  const toast = useToastManager();
  const esPc = useEsPc();
  const [lugar, setLugar] = useState<Lugar>(mesas > 0 ? 'mesas' : 'mostrador');
  const [escogidas, setEscogidas] = useState<readonly number[] | null>(mesasIniciales?.length ? mesasIniciales : null);
  const [ajustes, setAjustes] = useState<Ajustes>(AJUSTES);
  const [ediciones, setEdiciones] = useState<Partial<Record<EnPapel, Edicion>>>({});
  const [fotosTel, setFotosTel] = useState<Partial<Record<EnPapel, string>>>({});
  const [vista, setVista] = useState<Vista>('pieza');
  const [paso, setPaso] = useState(0);
  const [abierta, setAbierta] = useState<Fila | null>(null);
  const [editando, setEditando] = useState(false);
  const [avance, setAvance] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const blobs = useRef(fotosTel);

  useEffect(() => {
    setAjustes(leerAjustes(leer(claveDe('ajustes', restaurantId))));
    setEdiciones(leerEdiciones(leer(claveDe('ediciones', restaurantId))));
  }, [restaurantId]);
  useEffect(() => { blobs.current = fotosTel; }, [fotosTel]);
  useEffect(() => () => { Object.values(blobs.current).forEach((u) => URL.revokeObjectURL(u)); }, []);

  const todas = useMemo(() => Array.from({ length: mesas }, (_, i) => i + 1), [mesas]);
  const van = lugar === 'mostrador' || lugar === 'bolsa' || !mesas ? null : escogidas ?? todas;
  const enPapel: EnPapel = lugar === 'codigo' ? (mesas ? 'mesas' : 'mostrador') : lugar;
  const llave = enPapel === 'mesas' ? ajustes.montaje : enPapel, tamanos = tamanosDe(enPapel, ajustes.montaje);
  const tamano = tamanos.find((t) => t.id === ajustes.tamanos[llave]) ?? tamanos[0];
  const edicion = ediciones[enPapel], fotoTel = fotosTel[enPapel] ?? null;
  const foto = fotoTel ?? (edicion?.fotoDe ? atrae.platillos.find((p) => p.id === edicion.fotoDe)?.foto ?? null : null);
  const pide = enPapel === 'mesas' ? pideEnMesa : atrae.enLinea;
  const impreso = useImpreso({ lugar: enPapel, tamano, atrae, edicion, foto, pide });
  const { diseno } = impreso;

  const urlDe = (mesa: number | null) => (mesa !== null ? stableTableUrl(slug, mesa) : lugar === 'bolsa' ? conOrigen(stableMenuSlugUrl(slug), 'bolsa') : stableMenuSlugUrl(slug));
  const hojas = repartir(lugar === 'mesas' ? van ?? [] : null, tamano);
  const nadie = van?.length === 0;
  // Pasa de mesa en mesa o de hoja en hoja, según lo que se mire.
  const enHoja = vista === 'hoja' && lugar !== 'codigo';
  const cuantos = enHoja ? hojas.length : van?.length ?? 1, i = Math.min(paso, Math.max(0, cuantos - 1));
  const mesa = nadie ? 1 : van ? van[enHoja ? 0 : i] : null;
  const px = Math.round(codigoDe(tamano, diseno ?? 'tinta') * 10);
  const logoDe = atrae.logoDe ?? null;
  const { qr, falla, reintentar } = useCodigo(lugar === 'codigo' ? null : urlDe(mesa), px, logoDe);

  const ajustar = (x: Partial<Ajustes>) => {
    const sig = { ...ajustes, ...x };
    setAjustes(sig); setPaso(0); setError(null);
    guardar(claveDe('ajustes', restaurantId), sig);
  };
  const setEdicion = (e: Edicion | undefined) => {
    const sig = { ...ediciones };
    if (e && Object.keys(e).length) sig[enPapel] = e; else delete sig[enPapel];
    setEdiciones(sig);
    // La foto del teléfono no se guarda; su encuadre tampoco, o mañana caería sobre otra.
    guardar(claveDe('ediciones', restaurantId), Object.fromEntries(Object.entries(sig).map(([k, x]) => [k, blobs.current[k as EnPapel] ? { ...x, encuadre: undefined } : x])));
  };
  const setFotoTel = (url: string | null) => {
    if (fotoTel) URL.revokeObjectURL(fotoTel);
    const sig = { ...fotosTel };
    if (url) sig[enPapel] = url; else delete sig[enPapel];
    blobs.current = sig;
    setFotosTel(sig);
  };
  const elegirDiseno = (d: DisenoImpreso) => setEdicion({ ...edicion, formato: d === 'tinta' ? 'clasico' : d });
  const irA = (l: Lugar) => { setLugar(l); setPaso(0); setEditando(false); setAbierta(null); setError(null); setVista('pieza'); };
  const escoger = (x: readonly number[] | null) => { setEscogidas(x); setPaso(0); setError(null); };

  /* ── Sacarlo ─────────────────────────────────────────────── */

  const base = nombreDeArchivo(restaurantName);
  async function armarPdf(alAbrir: boolean): Promise<Blob> {
    const sola = diseno && impreso.armar(diseno);
    if (!sola) throw new Error('pieza');
    const [art, hoja, listos] = await Promise.all([
      import('@/lib/documents/impreso-art'), import('@/lib/documents/hoja-impresa'), pedirCodigos(hojas.flat().map(urlDe), px, logoDe),
    ]);
    await art.prepararImpreso(sola.datos);
    return hoja.pdfDeHojas(hojas, tamano, (m) => ({ ...sola, mesa: m, qr: listos.get(urlDe(m)) ?? null }), {
      alAbrir, avance: (n) => { if (hojas.length > 1) setAvance(`Preparando ${n} de ${hojas.length}…`); },
    });
  }
  async function descargar() {
    setAvance('Preparando…'); setError(null);
    try {
      const art = await import('@/lib/documents/qr-art');
      let nombre: string;
      if (lugar === 'codigo') {
        const logo = atrae.logoDe ? await art.cargarLogo(atrae.logoDe) : null, lista: (number | null)[] = van ? [...van] : [null];
        const archivo = (m: number | null) => (m === null ? `qr-${base}.png` : `mesa-${String(m).padStart(String(mesas).length, '0')}-${base}.png`);
        if (lista.length === 1) {
          nombre = archivo(lista[0]);
          await art.descargarPng(await art.dibujarCodigo({ url: urlDe(lista[0]), logo }), nombre);
        } else {
          const zip = new (await import('jszip')).default();
          for (const [n, m] of lista.entries()) {
            setAvance(`Preparando ${n + 1} de ${lista.length}…`);
            zip.file(archivo(m), await art.blobDe(await art.dibujarCodigo({ url: urlDe(m), logo })));
          }
          nombre = `codigos-mesas-${base}.zip`;
          art.descargarBlob(await zip.generateAsync({ type: 'blob' }), nombre);
        }
      } else {
        nombre = `${NOMBRE_ARCHIVO[lugar]}-${base}.pdf`;
        art.descargarBlob(await armarPdf(false), nombre);
      }
      toast.add({ title: 'Archivo listo', description: nombre, type: 'success' });
      onListo?.();
    } catch {
      setError(`No se pudo armar el archivo. ${SIN_CONEXION}`);
    } finally {
      setAvance(null);
    }
  }
  async function imprimir() {
    // La ventana se abre con el clic: si se espera al archivo, el navegador la bloquea.
    const ventana = window.open('', '_blank');
    if (!ventana) { setError('Tu navegador no dejó abrir la impresión. Descarga el PDF e imprímelo desde ahí.'); return; }
    setAvance('Preparando…'); setError(null);
    try {
      ventana.document.title = 'Preparando la impresión…';
      const href = URL.createObjectURL(await armarPdf(true));
      ventana.location.href = href;
      // La pestaña puede quedar abierta un buen rato antes de imprimir.
      setTimeout(() => URL.revokeObjectURL(href), 600_000);
      onListo?.();
    } catch {
      ventana.close();
      setError(`No se pudo armar la hoja. ${SIN_CONEXION}`);
    } finally {
      setAvance(null);
    }
  }
  async function copiarEnlace() {
    try {
      await navigator.clipboard.writeText(urlDe(mesa));
      setError(null); setCopiado(true);
      setTimeout(() => setCopiado(false), 2200);
    } catch {
      setError(`No se pudo copiar. El enlace es ${urlDe(mesa)}`);
    }
  }

  if (esPc === null) return <div className={s.codigos} aria-busy="true"><span className={s.armando} /></div>;

  /* ── Lo que se ve ────────────────────────────────────────── */

  const sola = lugar !== 'codigo' && diseno ? impreso.armar(diseno) : null;
  const pieza: PiezaImpresa | null = sola && { ...sola, qr, mesa };
  const razon = { '--razon': tamano.w / tamano.h } as CSSProperties;
  const dice = mesa !== null ? `, mesa ${mesa}` : '';
  const alt = diseno ? `Vista previa: ${nombreDeDiseno(diseno)}, «${impreso.frase}»${dice}` : '';
  const hueco = <span className={s.hueco} style={razon} role="status" aria-label="Armando la vista previa" />;

  const visor = (
    <div className={s.visor} data-tour-step="qr-enlace">
      {lugar !== 'codigo' && (
        <div className={s.seg} role="radiogroup" aria-label="Qué se ve" onKeyDown={moverConFlechas}>
          {([['pieza', 'Así queda'], ['hoja', 'La hoja']] as const).map(([id, n]) => (
            <button key={id} type="button" role="radio" aria-checked={vista === id} onClick={() => { setVista(id); setPaso(0); }}>{n}</button>
          ))}
        </div>
      )}
      {lugar === 'codigo'
        ? <SoloCodigo url={urlDe(mesa)} logoDe={logoDe} alt={`Código QR${dice || ' de tu carta'}`} />
        : falla ? <p className={r.aviso} role="alert">No se pudo armar el código. <button type="button" className={r.enlace} onClick={reintentar}>Volver a intentar</button></p>
        : enHoja ? (sola ? <Hoja mesas={hojas[i] ?? []} tamano={tamano} sola={sola} urlDe={urlDe} px={px} logoDe={logoDe} alt={`Hoja ${i + 1} de ${hojas.length}`} /> : hueco)
        : pieza ? <Pieza pieza={pieza} ancho={900} alt={alt} className={s.papel} style={razon} /> : hueco}
      <div className={s.pie}>
        {cuantos > 1 && (
          <div className={s.pasos}>
            <button type="button" aria-label={enHoja ? 'Hoja anterior' : 'Mesa anterior'} disabled={i === 0} onClick={() => setPaso(i - 1)}><Icono d="M15 18l-6-6 6-6" /></button>
            <span aria-live="polite">{enHoja ? `Hoja ${i + 1} de ${cuantos}` : `Mesa ${mesa}`}</span>
            <button type="button" aria-label={enHoja ? 'Hoja siguiente' : 'Mesa siguiente'} disabled={i >= cuantos - 1} onClick={() => setPaso(i + 1)}><Icono d="M9 6l6 6-6 6" /></button>
          </div>
        )}
        <small>{lugar === 'codigo' ? 'Imagen de 1200 × 1200 px' : enHoja ? 'Hoja carta' : `${medidaDeTamano(tamano)} · se lee a ${leeA(codigoDe(tamano, diseno ?? 'tinta'))} cm`}</small>
      </div>
    </div>
  );

  /* ── Los ajustes ─────────────────────────────────────────── */

  const cuales = van && mesas > 1 && (
    <>
      <div className={s.dos} role="radiogroup" aria-label="Cuáles mesas" onKeyDown={moverConFlechas}>
        <button type="button" role="radio" aria-checked={!escogidas} onClick={() => escoger(null)}><b>Todas</b><small>{mesas} {mesas === 1 ? 'mesa' : 'mesas'}</small></button>
        <button type="button" role="radio" aria-checked={!!escogidas} onClick={() => { if (!escogidas) escoger([]); }}><b>Escoger</b><small>una o varias</small></button>
      </div>
      {escogidas && (
        <div className={s.numeros} role="group" aria-label="Escoge las mesas">
          {todas.map((n) => (
            <button key={n} type="button" aria-pressed={escogidas.includes(n)} aria-label={`Mesa ${n}`}
              onClick={() => escoger(escogidas.includes(n) ? escogidas.filter((x) => x !== n) : [...escogidas, n].sort((a, b) => a - b))}>{n}</button>
          ))}
        </div>
      )}
    </>
  );
  const montajes = lugar === 'mesas' && (
    <div className={s.tres} role="radiogroup" aria-label="Cómo lo pones" onKeyDown={moverConFlechas}>
      {MONTAJES.map((m) => (
        <button key={m.id} type="button" role="radio" aria-checked={ajustes.montaje === m.id} onClick={() => ajustar({ montaje: m.id })}><Icono d={TRAZO_MONTAJE[m.id]} /><b>{m.nombre}</b></button>
      ))}
    </div>
  );
  const medidas = lugar !== 'codigo' && tamanos.length > 1 && (
    <div className={tamanos.length === 3 ? s.tres : s.dos} role="radiogroup" aria-label="Tamaño" onKeyDown={moverConFlechas}>
      {tamanos.map((t) => (
        <button key={t.id} type="button" role="radio" aria-checked={t.id === tamano.id} onClick={() => ajustar({ tamanos: { ...ajustes.tamanos, [llave]: t.id } })}><b>{t.nombre}</b><small>{medidaDeTamano(t)}</small></button>
      ))}
    </div>
  );
  const disenos = sola && (
    <div className={s.disenos} role="radiogroup" aria-label="Diseño" onKeyDown={moverConFlechas}>
      {impreso.disenos.map((d) => {
        const una = impreso.armar(d);
        return (
          <button key={d} type="button" role="radio" aria-checked={d === diseno} onClick={() => elegirDiseno(d)}>
            {una ? <Pieza pieza={{ ...una, qr, mesa }} ancho={240} style={razon} /> : <span className={s.hueco} style={razon} />}
            <span>{nombreDeDiseno(d)}</span>
          </button>
        );
      })}
    </div>
  );

  const editor = sola && diseno && impreso.pieza && (
    <EditorImpreso diseno={diseno} sola={sola} mesa={mesa}>
      {(marco) => (
        <Editor
          pieza={impreso.pieza!} atrae={atrae} original={textosDePieza(impreso.pieza!, atrae)} conNombre={false}
          edicion={edicion} setEdicion={setEdicion} cartel={diseno === 'tinta' ? 'todafoto' : diseno} deQuien={impreso.deQuien}
          frase={impreso.frase} frases={impreso.frases} datos={sola.datos} fotos={sola.fotos} estilo="foto" hayFoto accent={accent}
          fotoTel={fotoTel} setFotoTel={setFotoTel} papel={{ marco, sinFoto: diseno === 'tinta', maxNota: MAX_NOTA }}
        />
      )}
    </EditorImpreso>
  );

  const n = hojas.length, ocupado = avance !== null;
  const queBaja = lugar === 'codigo' ? (van && van.length > 1 ? `Descargar los ${van.length} códigos` : 'Descargar el código') : `Descargar PDF · ${n} ${n === 1 ? 'hoja' : 'hojas'}`;
  const listo = !ocupado && !nadie && (lugar === 'codigo' || (!!sola && !falla));
  const consejo = <p className={s.consejo}>{lugar === 'codigo'
    ? 'Deja un margen blanco alrededor. El enlace sirve para una etiqueta NFC.'
    : <>{consejoDe(lugar, tamano)}</>}</p>;
  const botones = (
    <div className={s.botones}>
      {error && <p className={r.aviso} role="alert">{error}</p>}
      {nadie && <p className={r.falta}>Escoge al menos una mesa.</p>}
      <Button type="button" size={esPc ? 'action' : 'touch'} className="w-full" disabled={!listo} onClick={() => void descargar()}>{avance ?? queBaja}</Button>
      {lugar === 'codigo'
        ? <Button type="button" size="touch" variant="outline" className="w-full" disabled={nadie} onClick={() => void copiarEnlace()}>{copiado ? 'Enlace copiado' : mesa !== null ? `Copiar el enlace de la mesa ${mesa}` : 'Copiar el enlace'}</Button>
        : esPc && <Button type="button" size="touch" variant="outline" className="w-full" disabled={!listo} onClick={() => void imprimir()}>Imprimir</Button>}
    </div>
  );

  const lugares = !soloMesas && (
    <div className={s.lugares} role="radiogroup" aria-label="Dónde va" onKeyDown={moverConFlechas}>
      {LUGARES.filter((l) => l.id !== 'mesas' || mesas > 0).map((l) => (
        <button key={l.id} type="button" role="radio" aria-checked={lugar === l.id} onClick={() => irA(l.id)}>
          <Icono d={l.trazo} /><span><b>{l.nombre}</b>{esPc && <small>{l.detalle}</small>}</span>
        </button>
      ))}
    </div>
  );

  if (esPc) {
    return (
      <div className={s.codigos} data-solo={soloMesas || undefined}>
        {lugares}
        {visor}
        <div className={s.controles} key={editando ? 'editar' : 'ajustes'}>
          {editando && editor ? (
            <>
              <div className={r.quien}>
                <div><b>Editar</b><small>{diseno && nombreDeDiseno(diseno)}</small></div>
                <button type="button" className={r.enlace} autoFocus onClick={() => setEditando(false)}>Listo</button>
              </div>
              {editor}
            </>
          ) : (
            <>
              {cuales && <Grupo nombre="Cuáles mesas">{cuales}</Grupo>}
              {montajes && <Grupo nombre="Cómo lo pones">{montajes}</Grupo>}
              {medidas && <Grupo nombre="Tamaño">{medidas}</Grupo>}
              {disenos && <Grupo nombre="Diseño" junto={<button type="button" className={r.enlace} onClick={() => setEditando(true)}>Editar</button>}>{disenos}</Grupo>}
              {botones}
              {consejo}
            </>
          )}
        </div>
      </div>
    );
  }

  const fila = (id: Fila, nombre: string, valor: string, contenido: ReactNode) => contenido && (
    <div className={s.fila}>
      <button type="button" aria-expanded={abierta === id} onClick={() => setAbierta(abierta === id ? null : id)}><span>{nombre}</span><b>{valor}</b><Icono d="M6 9l6 6 6-6" /></button>
      {abierta === id && <div>{contenido}</div>}
    </div>
  );
  return (
    <div className={s.codigos}>
      {lugares}
      {visor}
      {disenos}
      {lugar !== 'mostrador' && lugar !== 'bolsa' && !van ? null : (
        <div className={s.filas}>
          {fila('mesas', 'Mesas', !escogidas ? `Todas, ${mesas}` : escogidas.length ? mesasEnPalabras(escogidas) : 'Ninguna', cuales)}
          {fila('montaje', 'Cómo lo pones', MONTAJES.find((m) => m.id === ajustes.montaje)!.nombre, montajes)}
          {fila('tamano', 'Tamaño', medidaDeTamano(tamano), medidas)}
          {sola && <div className={s.fila}><button type="button" onClick={() => setEditando(true)}><span>Editar</span><b>{impreso.frase}</b><Icono d="M9 6l6 6-6 6" /></button></div>}
        </div>
      )}
      {consejo}
      {botones}
      {editando && editor && pieza && (
        <HojaOperativa label="Editar" title="Editar" onClose={() => setEditando(false)} footer={<Button type="button" size="touch" className="w-full" onClick={() => setEditando(false)}>Listo</Button>}>
          <div className={r.hojaPrevia}><Pieza pieza={pieza} ancho={480} alt={alt} className={s.previaChica} style={razon} /></div>
          {editor}
        </HojaOperativa>
      )}
    </div>
  );
}

/* ── Piezas ───────────────────────────────────────────────── */

function Grupo({ nombre, junto, children }: { nombre: string; junto?: ReactNode; children: ReactNode }) {
  return <div className={s.grupo}><div className={s.titulo}><span>{nombre}</span>{junto}</div>{children}</div>;
}

/** Le dice al editor qué parte del papel ocupa la foto en ese tamaño. */
function EditorImpreso({ diseno, sola, mesa, children }: { diseno: DisenoImpreso; sola: Omit<PiezaImpresa, 'qr' | 'mesa'>; mesa: number | null; children: (marco: Marco | null) => ReactNode }) {
  const [art, setArt] = useState<typeof import('@/lib/documents/impreso-art') | null>(null);
  useEffect(() => {
    let vivo = true;
    void import('@/lib/documents/impreso-art').then((x) => { if (vivo) setArt(x); }).catch(() => undefined);
    return () => { vivo = false; };
  }, []);
  const { tamano, nota } = sola;
  const marco = useMemo(() => art?.marcoImpreso({ diseno, tamano, mesa, nota }) ?? null, [art, diseno, mesa, nota, tamano]);
  return children(marco);
}

/** La pieza, dibujada como se va a imprimir. */
function Pieza({ pieza, ancho, alt = '', className, style }: { pieza: PiezaImpresa; ancho: number; alt?: string; className?: string; style?: CSSProperties }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const { fotos, qr, ...resto } = pieza, firma = JSON.stringify(resto);
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const p = { ...(JSON.parse(firma) as typeof resto), fotos, qr }, art = await import('@/lib/documents/impreso-art');
        await art.prepararImpreso(p.datos);
        const c = ref.current;
        if (!vivo || !c) return;
        c.width = ancho;
        c.height = Math.round((ancho * p.tamano.h) / p.tamano.w);
        art.pintarImpreso(c, p);
      } catch { /* queda el hueco */ }
    })();
    return () => { vivo = false; };
  }, [ancho, firma, fotos, qr]);
  return <canvas ref={ref} width={ancho} height={Math.round((ancho * resto.tamano.h) / resto.tamano.w)} className={className} style={style} {...(alt ? { role: 'img', 'aria-label': alt } : { 'aria-hidden': true })} />;
}

/** La hoja tal como sale de la impresora. */
function Hoja({ mesas, tamano, sola, urlDe, px, logoDe, alt }: {
  mesas: readonly (number | null)[]; tamano: Tamano; sola: Omit<PiezaImpresa, 'qr' | 'mesa'>; urlDe: (m: number | null) => string; px: number; logoDe: string | null; alt: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const { fotos, ...resto } = sola, firma = JSON.stringify([resto, mesas, mesas.map(urlDe)]);
  const [falla, setFalla] = useState(false);
  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const [datos, van, urls] = JSON.parse(firma) as [typeof resto, (number | null)[], string[]];
        const [art, hoja, qrs] = await Promise.all([import('@/lib/documents/impreso-art'), import('@/lib/documents/hoja-impresa'), pedirCodigos(urls, px, logoDe)]);
        await art.prepararImpreso(datos.datos);
        if (!vivo || !ref.current) return;
        const im = hoja.dibujarHoja(van, datos.tamano as Tamano, (m) => ({ ...datos, fotos, mesa: m, qr: (qrs.get(urls[van.indexOf(m)]) as Imagen | undefined) ?? null }), 5), c = ref.current;
        c.width = im.width;
        c.height = im.height;
        c.getContext('2d')?.drawImage(im, 0, 0);
        setFalla(false);
      } catch { if (vivo) setFalla(true); }
    })();
    return () => { vivo = false; };
  }, [firma, fotos, logoDe, px]);
  const razon = { '--razon': tamano.apaisada ? 279.4 / 215.9 : 215.9 / 279.4 } as CSSProperties;
  return falla ? <p className={r.aviso} role="alert">No se pudo armar la hoja. {SIN_CONEXION}</p> : <canvas ref={ref} className={s.papel} style={razon} role="img" aria-label={alt} />;
}

function SoloCodigo({ url, logoDe, alt }: { url: string; logoDe: string | null; alt: string }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const logo = useLogo(logoDe);
  const [falla, setFalla] = useState(false);
  useEffect(() => {
    if (logo === undefined) return;
    let vivo = true;
    void import('@/lib/documents/qr-art').then((art) => art.dibujarCodigo({ url, logo })).then((im) => {
      if (!vivo || !ref.current) return;
      ref.current.getContext('2d')?.drawImage(im, 0, 0, 720, 720);
      setFalla(false);
    }).catch(() => { if (vivo) setFalla(true); });
    return () => { vivo = false; };
  }, [logo, url]);
  return (
    <>
      <canvas ref={ref} width={720} height={720} className={s.papel} style={{ '--razon': 1 } as CSSProperties} role="img" aria-label={alt} />
      {falla && <p className={r.aviso} role="alert">No se pudo armar el código. {SIN_CONEXION}</p>}
    </>
  );
}
