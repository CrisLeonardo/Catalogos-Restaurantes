'use client';

/* ============================================================
   ATRAE CLIENTES › REDES: GALERÍA Y EDITOR (plan 2026-12-08)
   ------------------------------------------------------------
   Maqueta aprobada: docs/diseno/MAQUETA_ATRAE_Y_PUNTOS_2026-12-08.html
     · Galería: todas las piezas a la vista (una por platillo, una por
       premio y los avisos), con filtros. Leogin marca una con «Hoy», pero
       el dueño elige.
     · Pieza abierta: grande, en estado (9:16) o publicación (4:5), con
       «Compartir», «Editar» y «Descargar».
     · Editar: frase, título, estilo, color, foto (de la carta o del
       teléfono) y si se ven el precio y los puntos. El pie no se toca.
   En el teléfono, galería o pieza (y el editor en una hoja); en la PC,
   las dos columnas a la vez. Lo editado se guarda en el aparato (D1); la
   foto del teléfono no sale de él (D2).
   ============================================================ */

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import AssetImage from '@/components/asset-image';
import { Button } from '@/components/ui/button';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { Switch } from '@/components/ui/switch';
import { useToastManager } from '@/components/ui/toast';
import { nombreDeArchivo } from '@/lib/qr-material';
import {
  aplicarEdicion,
  catalogoDePiezas,
  claveEdiciones,
  colorDe,
  COLORES_EXTRA,
  estiloInicial,
  estilosPosibles,
  leerEdiciones,
  listaDePlatillos,
  NOMBRE_ESTILO,
  piezaSugerida,
  textoParaAcompanar,
  textosDePieza,
  tiposDePublicacion,
  type DatosAtrae,
  type Edicion,
  type Estilo,
  type Pieza,
  type PlatilloAtrae,
} from '@/lib/atrae-clientes';
import type { Formato } from '@/lib/documents/estado-art';
import s from './redes.module.css';

const PC = '(min-width: 1024px)';
/** Cuántas piezas se enseñan antes de «Ver más». */
const TANDA = 24;

interface Props {
  restaurantId: string;
  restaurantName: string;
  accent: string;
  hasLogo: boolean;
  atrae: DatosAtrae;
  /** La que llega abierta desde Hoy («Más ideas»). */
  piezaInicial?: string | null;
  /** Se compartió o se descargó: la tarjeta de Hoy se va por hoy. */
  onListo: () => void;
}

function useEsPc(): boolean | null {
  const [es, setEs] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia(PC);
    const cambio = () => setEs(mq.matches);
    cambio();
    mq.addEventListener('change', cambio);
    return () => mq.removeEventListener('change', cambio);
  }, []);
  return es;
}

type Paso = 'tipos' | 'platillo' | 'premio';

export function AtraeRedes({ restaurantId, restaurantName, accent, hasLogo, atrae, piezaInicial, onListo }: Props) {
  const toast = useToastManager();
  const esPc = useEsPc();
  // La fecha es la del aparato (el horario y la sugerida dependen del día).
  const [hoy, setHoy] = useState<Date | null>(null);
  useEffect(() => { setHoy(new Date()); }, []);

  const piezas = useMemo(() => (hoy ? catalogoDePiezas(atrae, hoy) : []), [atrae, hoy]);
  const sugerida = useMemo(() => (hoy ? piezaSugerida(piezas, hoy) : null), [piezas, hoy]);
  const tipos = useMemo(() => (hoy ? tiposDePublicacion(piezas, sugerida, hoy) : []), [piezas, sugerida, hoy]);
  // El platillo de hoy para «Sugerido hoy»: el mismo del mosaico.
  const platilloDeHoy = tipos.find((x) => x.tipo === 'platillo')?.muestra.ref ?? null;

  const [paso, setPaso] = useState<Paso>('tipos');
  const [busqueda, setBusqueda] = useState('');
  const [cuantas, setCuantas] = useState(TANDA);
  const [abierta, setAbierta] = useState<string | null>(piezaInicial ?? null);
  const [formato, setFormato] = useState<Formato>('publicacion');
  const [editando, setEditando] = useState(false);
  const [ediciones, setEdiciones] = useState<Record<string, Edicion>>({});
  const [fotosTel, setFotosTel] = useState<Record<string, string>>({});
  const [puedeCompartir, setPuedeCompartir] = useState(false);

  // Lo editado vive en este aparato (D1).
  useEffect(() => {
    try { setEdiciones(leerEdiciones(JSON.parse(localStorage.getItem(claveEdiciones(restaurantId)) ?? '{}'))); } catch { /* sin almacenamiento */ }
  }, [restaurantId]);
  const guardarEdiciones = useCallback((sig: Record<string, Edicion>) => {
    setEdiciones(sig);
    try { localStorage.setItem(claveEdiciones(restaurantId), JSON.stringify(sig)); } catch { /* sin almacenamiento */ }
  }, [restaurantId]);

  useEffect(() => {
    try {
      const f = new File([new Blob()], 'pieza.png', { type: 'image/png' });
      setPuedeCompartir(typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [f] }));
    } catch {
      setPuedeCompartir(false);
    }
  }, []);

  // Las fotos del teléfono se sueltan al salir.
  const fotosRef = useRef<Record<string, string>>({});
  useEffect(() => { fotosRef.current = fotosTel; }, [fotosTel]);
  useEffect(() => () => { Object.values(fotosRef.current).forEach((u) => URL.revokeObjectURL(u)); }, []);

  // En la PC siempre hay una abierta: la que llegó, o la de hoy.
  const clave = abierta ?? (esPc ? sugerida?.clave ?? null : null);
  const pieza = piezas.find((p) => p.clave === clave) ?? null;

  const fotoDe = useCallback((p: Pieza): string | null => {
    const e = ediciones[p.clave];
    if (fotosTel[p.clave]) return fotosTel[p.clave];
    if (e?.fotoDe) return atrae.platillos.find((x) => x.id === e.fotoDe)?.foto ?? p.foto;
    return p.foto;
  }, [atrae.platillos, ediciones, fotosTel]);

  const abrir = (p: Pieza) => { setAbierta(p.clave); setEditando(false); };
  const irA = (sig: Paso) => { setPaso(sig); setBusqueda(''); setCuantas(TANDA); };

  if (!hoy || esPc === null) return <div className={s.tipos} aria-busy="true"><span className={s.esqueleto} /><span className={s.esqueleto} /><span className={s.esqueleto} /><span className={s.esqueleto} /></div>;

  const tipoAbierto = pieza ? tipos.find((t) => t.tipo === pieza.tipo) : undefined;
  const sePuedeCambiar = !!tipoAbierto && tipoAbierto.piezas.length > 1 && (pieza?.tipo === 'platillo' || pieza?.tipo === 'premio');

  /* Paso 1: qué publicar. */
  const pasoTipos = (
    <div className={s.lado}>
      <h3 className={s.pregunta}>¿Qué quieres publicar?</h3>
      <ul className={s.tipos}>
        {tipos.map((t) => {
          const m = t.muestra;
          const textos = aplicarEdicion(textosDePieza(m, atrae), ediciones[m.clave]);
          const foto = fotoDe(m);
          return (
            <li key={t.tipo}>
              <button
                type="button"
                className={s.tipo}
                aria-pressed={pieza?.tipo === t.tipo && esPc}
                onClick={() => {
                  if (t.piezas.length > 1 && (t.tipo === 'platillo' || t.tipo === 'premio')) irA(t.tipo);
                  else abrir(t.piezas[0]);
                }}
              >
                <Muestra
                  antetitulo={textos.antetitulo}
                  titulo={textos.titulo}
                  foto={foto}
                  estilo={ediciones[m.clave]?.estilo ?? estiloInicial(m, !!foto)}
                  color={colorDe(ediciones[m.clave], accent)}
                  hoy={sugerida?.tipo === t.tipo}
                />
                <span className={s.tipoNombre}>{t.nombre}<small>{t.detalle}</small></span>
              </button>
            </li>
          );
        })}
      </ul>
      {!esPc && <p className={s.ayuda}>Leogin marca con «Hoy» lo que conviene publicar hoy. Tú eliges.</p>}
    </div>
  );

  /* Paso 2: cuál platillo o cuál premio. */
  const elegir = paso !== 'tipos' && (() => {
    const t = tipos.find((x) => x.tipo === paso);
    if (!t) return null;
    const fila = (p: Pieza, detalle: string) => (
      <li key={p.clave}>
        <button type="button" className={s.opcion} aria-pressed={p.clave === clave} onClick={() => abrir(p)}>
          <span className={s.opcionFoto} data-vacia={!fotoDe(p) || undefined}>
            {fotoDe(p) ? <AssetImage src={fotoDe(p)!} alt="" fill sizes="48px" style={{ objectFit: 'cover' }} /> : <span aria-hidden>{p.nombre.charAt(0)}</span>}
          </span>
          <span className={s.opcionTexto}><b>{p.nombre}</b><small>{detalle}</small></span>
        </button>
      </li>
    );
    let cuerpo: React.ReactNode;
    if (paso === 'premio') {
      cuerpo = (
        <ul className={s.opciones}>
          {t.piezas.map((p) => fila(p, `${atrae.premios.find((x) => x.id === p.ref)?.puntos ?? ''} puntos`))}
        </ul>
      );
    } else {
      const porId = new Map(t.piezas.map((p) => [p.ref, p]));
      const lista = listaDePlatillos(atrae.platillos, platilloDeHoy, busqueda);
      const filaPlatillo = (pl: PlatilloAtrae, extra?: string) => {
        const p = porId.get(pl.id);
        if (!p) return null;
        const detalle = [extra ?? pl.precioTexto, pl.nuevo && 'Nuevo', !pl.foto && 'Sin foto'].filter(Boolean).join(' · ');
        return fila(p, detalle);
      };
      cuerpo = (
        <>
          <label className={s.buscar}>
            <span className="sr-only">Busca en tu carta</span>
            <input
              type="search"
              className="adm-field"
              placeholder="Busca en tu carta"
              value={busqueda}
              onChange={(e) => { setBusqueda(e.target.value); setCuantas(TANDA); }}
            />
          </label>
          {lista.sugerido && (
            <section className={s.bloqueLista} aria-label="Sugerido hoy">
              <h4>Sugerido hoy</h4>
              <ul className={s.opciones}>{filaPlatillo(lista.sugerido, lista.sugerido.masPedido ? 'El más pedido' : undefined)}</ul>
            </section>
          )}
          {lista.masPedidos.length > 0 && (
            <section className={s.bloqueLista} aria-label="Los más pedidos">
              <h4>Los más pedidos</h4>
              <ul className={s.opciones}>{lista.masPedidos.map((pl) => filaPlatillo(pl))}</ul>
            </section>
          )}
          <section className={s.bloqueLista} aria-label={busqueda ? 'Resultados' : 'Toda la carta'}>
            {(!busqueda && (lista.sugerido || lista.masPedidos.length > 0)) && <h4>Toda la carta</h4>}
            {lista.resto.length > 0
              ? <ul className={s.opciones}>{lista.resto.slice(0, cuantas).map((pl) => filaPlatillo(pl))}</ul>
              : <p className={s.ayuda}>{busqueda ? `No hay platillos con «${busqueda.trim()}».` : 'No hay más platillos.'}</p>}
            {lista.resto.length > cuantas && (
              <button type="button" className={s.verMas} onClick={() => setCuantas((n) => n + TANDA)}>
                Ver {Math.min(TANDA, lista.resto.length - cuantas)} más
              </button>
            )}
          </section>
        </>
      );
    }
    return (
      <div className={s.lado}>
        <button type="button" className={s.volver} onClick={() => irA('tipos')}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          Qué publicar
        </button>
        <h3 className={s.pregunta}>{paso === 'premio' ? '¿Cuál premio?' : '¿Cuál platillo?'}</h3>
        {cuerpo}
      </div>
    );
  })();

  const izquierda = elegir || pasoTipos;

  if (!esPc && !pieza) return izquierda;

  return (
    <div className={s.redes}>
      {esPc && izquierda}
      {pieza && (
        <PiezaAbierta
          key={pieza.clave}
          pieza={pieza}
          atrae={atrae}
          restaurantId={restaurantId}
          restaurantName={restaurantName}
          accent={accent}
          hasLogo={hasLogo}
          formato={formato}
          setFormato={setFormato}
          edicion={ediciones[pieza.clave]}
          setEdicion={(e) => {
            const sig = { ...ediciones };
            if (e && Object.keys(e).length) sig[pieza.clave] = e; else delete sig[pieza.clave];
            guardarEdiciones(sig);
          }}
          foto={fotoDe(pieza)}
          fotoTel={fotosTel[pieza.clave] ?? null}
          setFotoTel={(url) => setFotosTel((f) => {
            const sig = { ...f };
            if (f[pieza.clave]) URL.revokeObjectURL(f[pieza.clave]);
            if (url) sig[pieza.clave] = url; else delete sig[pieza.clave];
            return sig;
          })}
          esPc={esPc}
          editando={editando}
          setEditando={setEditando}
          puedeCompartir={puedeCompartir}
          elegido={sePuedeCambiar ? {
            detalle: pieza.tipo === 'premio'
              ? `Premio · ${atrae.premios.find((x) => x.id === pieza.ref)?.puntos ?? ''} puntos`
              : `Platillo · ${atrae.platillos.find((x) => x.id === pieza.ref)?.precioTexto ?? ''}`,
            onCambiar: () => {
              if (pieza.tipo === 'platillo' || pieza.tipo === 'premio') irA(pieza.tipo);
              if (!esPc) { setAbierta(null); setEditando(false); }
            },
          } : null}
          onVolver={esPc || sePuedeCambiar ? undefined : () => { setAbierta(null); setEditando(false); setPaso('tipos'); }}
          onListo={(nombre, compartida) => {
            if (!compartida) toast.add({ title: 'Imagen lista', description: nombre, type: 'success' });
            onListo();
          }}
        />
      )}
    </div>
  );
}

/* ── La muestra de cada tipo: HTML, no canvas ─────────────────────── */
function Muestra({ antetitulo, titulo, foto, estilo, color, hoy }: {
  antetitulo: string; titulo: string; foto: string | null; estilo: Estilo; color: string; hoy: boolean;
}) {
  const conFoto = !!foto && estilo !== 'color';
  return (
    <span className={s.muestra} data-foto={conFoto || undefined} style={conFoto ? undefined : { background: color }}>
      {conFoto && <AssetImage src={foto!} alt="" fill sizes="200px" style={{ objectFit: 'cover' }} />}
      {hoy && <span className={s.hoy}>Hoy</span>}
      <span className={s.muestraTexto}><small>{antetitulo}</small>{titulo}</span>
    </span>
  );
}

/* ── La pieza abierta: vista previa, acciones y editor ─────────────── */
function PiezaAbierta({
  pieza, atrae, restaurantId, restaurantName, accent, hasLogo, formato, setFormato, edicion, setEdicion, foto, fotoTel, setFotoTel,
  esPc, editando, setEditando, puedeCompartir, elegido, onVolver, onListo,
}: {
  pieza: Pieza; atrae: DatosAtrae; restaurantId: string; restaurantName: string; accent: string; hasLogo: boolean;
  formato: Formato; setFormato: (f: Formato) => void;
  edicion: Edicion | undefined; setEdicion: (e: Edicion | undefined) => void;
  foto: string | null; fotoTel: string | null; setFotoTel: (url: string | null) => void;
  esPc: boolean; editando: boolean; setEditando: (v: boolean) => void; puedeCompartir: boolean;
  /** Platillo o premio elegido: su fila con «Cambiar» (maqueta 2026-12-08 §3). */
  elegido: { detalle: string; onCambiar: () => void } | null;
  onVolver?: () => void; onListo: (nombre: string, compartida: boolean) => void;
}) {
  const [previa, setPrevia] = useState<string | null>(null);
  const [armando, setArmando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const lienzo = useRef<HTMLCanvasElement | null>(null);
  const logo = useRef<Promise<HTMLImageElement | null> | null>(null);
  const turno = useRef(0);

  const original = useMemo(() => textosDePieza(pieza, atrae), [pieza, atrae]);
  const textos = aplicarEdicion(original, edicion);
  const estilo = edicion?.estilo && estilosPosibles(!!foto).includes(edicion.estilo) ? edicion.estilo : estiloInicial(pieza, !!foto);
  const color = colorDe(edicion, accent);
  const acompana = textoParaAcompanar(pieza, atrae);
  const archivo = `${formato}-${nombreDeArchivo(pieza.nombre)}-${nombreDeArchivo(restaurantName)}.png`;

  // La vista previa es el archivo: el mismo canvas que se comparte. Al
  // escribir se espera un momento para no redibujar en cada letra.
  const firma = JSON.stringify([textos, estilo, color, foto, formato]);
  useEffect(() => {
    const yo = ++turno.current;
    let url: string | null = null;
    setArmando(true);
    const t = setTimeout(async () => {
      try {
        const [art, est] = await Promise.all([import('@/lib/documents/qr-art'), import('@/lib/documents/estado-art')]);
        if (!logo.current) logo.current = hasLogo ? art.cargarLogo(restaurantId) : Promise.resolve(null);
        const [imgLogo, imgFoto] = await Promise.all([logo.current, est.cargarFoto(foto)]);
        const canvas = await est.dibujarPieza(pieza.tipo, textos, { restaurantName, direccion: atrae.direccion, accent: color, logo: imgLogo, foto: imgFoto }, { estilo, formato });
        const href = await art.vistaPrevia(canvas);
        if (yo !== turno.current) { URL.revokeObjectURL(href); return; }
        url = href;
        lienzo.current = canvas;
        setPrevia(href);
        setError(null);
      } catch {
        if (yo === turno.current) setError('No se pudo armar la imagen. Revisa tu conexión y vuelve a intentarlo.');
      } finally {
        if (yo === turno.current) setArmando(false);
      }
    }, 180);
    return () => { clearTimeout(t); if (url) URL.revokeObjectURL(url); };
    // `firma` resume textos, estilo, color, foto y formato.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma, pieza.tipo, restaurantId, restaurantName, hasLogo, atrae.direccion]);

  async function compartir() {
    const canvas = lienzo.current;
    if (!canvas) return;
    setOcupado(true);
    setError(null);
    try {
      const blob = await new Promise<Blob>((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error('blob'))), 'image/png'));
      await navigator.share({ files: [new File([blob], archivo, { type: 'image/png' })], text: acompana });
      onListo(archivo, true);
    } catch (e) {
      // Cerrar la hoja de compartir no es un error.
      if (!(e instanceof DOMException && e.name === 'AbortError')) setError('No se pudo compartir. Descárgala y súbela desde WhatsApp.');
    } finally {
      setOcupado(false);
    }
  }

  async function descargar() {
    const canvas = lienzo.current;
    if (!canvas) return;
    setOcupado(true);
    setError(null);
    try {
      const art = await import('@/lib/documents/qr-art');
      await art.descargarPng(canvas, archivo);
      onListo(archivo, false);
    } catch {
      setError('No se pudo guardar la imagen. Vuelve a intentarlo.');
    } finally {
      setOcupado(false);
    }
  }

  async function copiar() {
    try {
      await navigator.clipboard.writeText(acompana);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2200);
    } catch {
      setError('No se pudo copiar. Mantén presionado el texto y elige «Copiar».');
    }
  }

  const listo = !!previa && !armando && !ocupado;
  const imagen = (
    <div className={s.previa} data-formato={formato} aria-busy={armando}>
      {previa
        // eslint-disable-next-line @next/next/no-img-element -- es un blob local, no una imagen optimizable
        ? <img src={previa} alt={`Vista previa: ${textos.titulo}`} style={armando ? { opacity: 0.6 } : undefined} />
        : <span className={s.cargando} data-formato={formato} aria-label="Armando la vista previa" />}
    </div>
  );

  const editor = (
    <Editor
      pieza={pieza} atrae={atrae} original={original} edicion={edicion} setEdicion={setEdicion}
      estilo={estilo} hayFoto={!!foto} accent={accent} fotoTel={fotoTel} setFotoTel={setFotoTel}
    />
  );

  return (
    <div className={s.abierta}>
      {onVolver && (
        <button type="button" className={s.volver} onClick={onVolver}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 18l-6-6 6-6" /></svg>
          Qué publicar
        </button>
      )}
      {elegido && (
        <div className={s.elegido}>
          <span className={s.opcionFoto} data-vacia={!foto || undefined}>
            {foto ? <AssetImage src={foto} alt="" fill sizes="48px" style={{ objectFit: 'cover' }} /> : <span aria-hidden>{pieza.nombre.charAt(0)}</span>}
          </span>
          <span className={s.opcionTexto}><b>{pieza.nombre}</b><small>{elegido.detalle}</small></span>
          <button type="button" className={s.enlace} onClick={elegido.onCambiar}>Cambiar</button>
        </div>
      )}
      {imagen}
      <div className={s.seg} role="radiogroup" aria-label="Formato">
        <button type="button" role="radio" aria-checked={formato === 'publicacion'} onClick={() => setFormato('publicacion')}>Publicación</button>
        <button type="button" role="radio" aria-checked={formato === 'estado'} onClick={() => setFormato('estado')}>Estado</button>
      </div>

      {error && <p className={s.aviso} role="alert">{error}</p>}

      {puedeCompartir ? (
        <>
          <Button type="button" size="action" className="w-full" disabled={!listo} onClick={compartir} data-tour-step="qr-descargar">
            {ocupado ? 'Preparando…' : 'Compartir'}
          </Button>
          <div className={s.dos}>
            <Button type="button" variant="secondary" size="touch" onClick={() => setEditando(!editando)} aria-expanded={editando}>
              {editando && esPc ? 'Cerrar edición' : 'Editar'}
            </Button>
            <Button type="button" variant="secondary" size="touch" disabled={!listo} onClick={descargar}>Descargar</Button>
          </div>
        </>
      ) : (
        <>
          <div className={s.dos}>
            <Button type="button" size="touch" disabled={!listo} onClick={descargar} data-tour-step="qr-descargar">
              {ocupado ? 'Preparando…' : 'Descargar'}
            </Button>
            <Button type="button" variant="secondary" size="touch" onClick={() => setEditando(!editando)} aria-expanded={editando}>
              {editando && esPc ? 'Cerrar edición' : 'Editar'}
            </Button>
          </div>
          <div className={s.texto}>
            <span>Texto para acompañarla</span>
            <p>{acompana}</p>
            <button type="button" className={s.enlace} onClick={copiar}>{copiado ? 'Copiado' : 'Copiar el texto'}</button>
          </div>
        </>
      )}

      {esPc && editando && <div className={s.editorPc}>{editor}</div>}

      <p className={s.ayuda}>
        {formato === 'estado'
          ? <>1080 × 1920 px, para tu estado de WhatsApp o tus historias. {puedeCompartir ? 'Compartir abre WhatsApp: elige «Mi estado».' : 'Desde el teléfono la compartes directo.'}</>
          : '1080 × 1350 px, para publicar en Instagram o Facebook.'}
      </p>

      {!esPc && editando && (
        <HojaOperativa
          label={`Editar ${pieza.nombre}`}
          title="Editar"
          onClose={() => setEditando(false)}
          footer={<Button type="button" size="action" className="w-full" onClick={() => setEditando(false)}>Listo</Button>}
        >
          <div className={s.hojaPrevia}>{imagen}</div>
          {editor}
        </HojaOperativa>
      )}
    </div>
  );
}

/* ── Editar: lo justo para que sea suya, sin volverse Canva ─────────── */
function Editor({ pieza, atrae, original, edicion, setEdicion, estilo, hayFoto, accent, fotoTel, setFotoTel }: {
  pieza: Pieza; atrae: DatosAtrae; original: ReturnType<typeof textosDePieza>; edicion: Edicion | undefined;
  setEdicion: (e: Edicion | undefined) => void; estilo: Estilo; hayFoto: boolean; accent: string;
  fotoTel: string | null; setFotoTel: (url: string | null) => void;
}) {
  const id = useId();
  const archivo = useRef<HTMLInputElement | null>(null);
  const [verFotos, setVerFotos] = useState(false);
  const e = edicion ?? {};
  const set = (cambio: Partial<Edicion>) => {
    const sig: Edicion = { ...e, ...cambio };
    (Object.keys(sig) as (keyof Edicion)[]).forEach((k) => { if (sig[k] === undefined || sig[k] === '') delete sig[k]; });
    setEdicion(sig);
  };
  const colores = [accent, ...COLORES_EXTRA];
  const fotosCarta = atrae.platillos.filter((p) => p.foto).slice(0, 18);
  const tienePuntos = !!(original.insignia || original.tarjeta);
  const editada = !!edicion || !!fotoTel;

  function delTelefono(ev: React.ChangeEvent<HTMLInputElement>) {
    const f = ev.target.files?.[0];
    ev.target.value = '';
    if (!f || !f.type.startsWith('image/')) return;
    setFotoTel(URL.createObjectURL(f));
    // Con foto nueva, que se vea: si estaba en color liso, pasa a foto completa.
    if (estilo === 'color') set({ estilo: 'foto' });
    setVerFotos(false);
  }

  return (
    <div className={s.editor}>
      <label className={s.campo} htmlFor={`${id}-ante`}>Frase de arriba
        <input id={`${id}-ante`} className="adm-field" maxLength={60} value={e.antetitulo ?? ''} placeholder={original.antetitulo}
          onChange={(x) => set({ antetitulo: x.target.value })} />
      </label>
      <label className={s.campo} htmlFor={`${id}-tit`}>Título
        <input id={`${id}-tit`} className="adm-field" maxLength={90} value={e.titulo ?? ''} placeholder={original.titulo}
          onChange={(x) => set({ titulo: x.target.value })} />
      </label>

      {hayFoto && (
        <div className={s.campo} role="radiogroup" aria-label="Estilo">
          Estilo
          <div className={s.seg}>
            {estilosPosibles(true).map((st) => (
              <button key={st} type="button" role="radio" aria-checked={estilo === st} onClick={() => set({ estilo: st })}>{NOMBRE_ESTILO[st]}</button>
            ))}
          </div>
        </div>
      )}

      <div className={s.campo}>
        Color
        <div className={s.colores} role="radiogroup" aria-label="Color">
          {colores.map((c, i) => (
            <button key={c} type="button" role="radio" aria-checked={(e.color ?? 0) === i} aria-label={i === 0 ? 'El de tu marca' : `Color ${i + 1}`}
              style={{ background: c }} onClick={() => set({ color: i === 0 ? undefined : i })} />
          ))}
        </div>
      </div>

      <div className={s.campo}>
        <div className={s.filaFoto}>
          <span>Foto</span>
          <button type="button" className={s.enlace} onClick={() => setVerFotos(!verFotos)} aria-expanded={verFotos}>
            {verFotos ? 'Cerrar' : hayFoto ? 'Cambiar' : 'Ponerle una'}
          </button>
        </div>
        {verFotos && (
          <>
            <button type="button" className={s.delTel} onClick={() => archivo.current?.click()}>Del teléfono o la computadora</button>
            <input ref={archivo} type="file" accept="image/*" hidden onChange={delTelefono} />
            {fotosCarta.length > 0 && (
              <ul className={s.fotos} aria-label="Fotos de tu carta">
                {fotosCarta.map((p) => (
                  <li key={p.id}>
                    <button type="button" aria-pressed={!fotoTel && (e.fotoDe ?? (pieza.tipo === 'platillo' ? pieza.ref : undefined)) === p.id}
                      aria-label={p.nombre} onClick={() => { setFotoTel(null); set({ fotoDe: p.id, estilo: estilo === 'color' ? 'foto' : e.estilo }); setVerFotos(false); }}>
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

      {original.precio && (
        <div className={s.interruptor}>
          <span>Mostrar el precio</span>
          <Switch checked={e.verPrecio !== false} onCheckedChange={(v) => set({ verPrecio: v ? undefined : false })} aria-label="Mostrar el precio" />
        </div>
      )}
      {tienePuntos && (
        <div className={s.interruptor}>
          <span>Mostrar los puntos</span>
          <Switch checked={e.verPuntos !== false} onCheckedChange={(v) => set({ verPuntos: v ? undefined : false })} aria-label="Mostrar los puntos" />
        </div>
      )}

      {editada && (
        <button type="button" className={s.enlace} onClick={() => { setFotoTel(null); setEdicion(undefined); }}>Volver a como estaba</button>
      )}
      <small className={s.nota}>El pie (cómo pedir, tu dirección y «hecho con leogin») va siempre. Los cambios se guardan en este aparato.</small>
    </div>
  );
}
