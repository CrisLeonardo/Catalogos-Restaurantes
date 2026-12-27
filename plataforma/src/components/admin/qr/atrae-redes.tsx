'use client';

/* ============================================================
   ATRAE CLIENTES › REDES: GALERÍA Y EDITOR (planes 2026-12-08 y 12-23)
   ------------------------------------------------------------
   Un platillo con foto sale en uno de los formatos (el que toca hoy o el
   que elija el dueño), en imagen o en video; el premio y cada aviso, en el
   suyo, y lo que no tiene foto, en el diseño clásico. «Pide en línea» tiene
   ocho diseños hechos con su carta (`lib/en-linea-atrae.ts`) y pregunta
   dónde se publica en lugar de si es imagen o video. Reglas de los
   formatos en `lib/formatos-atrae.ts` y dibujo en
   `lib/documents/formatos-art.ts`. «El combo» se crea en la carta desde
   aquí (`lib/actions/combo-atrae.ts`) antes de poder compartirlo.
   Maqueta aprobada: docs/diseno/MAQUETA_ATRAE_Y_PUNTOS_2026-12-08.html
     · Galería: todas las piezas a la vista (una por platillo, una por
       premio y los avisos), con filtros. Leogin marca una con «Hoy», pero
       el dueño elige.
     · Pieza abierta: grande, en publicación o en video, los dos en 4:5
       (el dueño quitó el tamaño de estado el 2026-12-26: la publicación
       sirve para todo), con «Compartir», «Editar» y «Descargar».
     · Editar (`editor-pieza.tsx`): frase, título, color, foto (de la carta
       o del teléfono, movida y acercada) y si se ve el precio.
   En el teléfono, galería o pieza (y el editor en una hoja); en la PC,
   las dos columnas a la vez. Lo editado se guarda en el aparato (D1); la
   foto del teléfono no sale de él (D2).
   ============================================================ */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AssetImage from '@/components/asset-image';
import { Button } from '@/components/ui/button';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { useToastManager } from '@/components/ui/toast';
import { nombreDeArchivo } from '@/lib/qr-material';
import {
  aplicarEdicion,
  catalogoDePiezas,
  claveEdiciones,
  colorDe,
  conOrigen,
  estiloInicial,
  estilosPosibles,
  leerEdiciones,
  listaDePlatillos,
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
import { conMoneda, CUANTOS_CARTELES, DE_MUESTRA, formatoPorId, resenaPara, type FormatoId, type RespuestasFormato } from '@/lib/formatos-atrae';
import { edicionDeIdea, semanaDeIdeas, type Idea, type SenalesAtrae } from '@/lib/ideas-atrae';
import { ayudaEnLinea, comoSePide, esEnLinea, REDES } from '@/lib/en-linea-atrae';
import type { Red } from '@/lib/formato-ids';
import { conCodigo, mejorFormato, type ResultadoCartel } from '@/lib/cartel';
import { activarOferta, quitarOferta } from '@/lib/actions/carteles';
import { crearCombo } from '@/lib/actions/combo-atrae';
import { losQueVan } from '@/lib/combo-atrae';
import { MiniFormato } from '@/components/formatos/mini-formato';
import { DatosDelFormato, type ComboEnCarta, type OfertaSola } from './datos-formato';
import { Editor } from './editor-pieza';
import { QueVendio } from './que-vendio';
import { TuSemana } from './tu-semana';
import { usePublicar } from './use-publicar';
import { TiraFormatos } from './tira-formatos';
import { useCartel } from './use-cartel';
import { VideoFormato } from './video-formato';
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
  /** La que llega abierta desde Hoy, con el formato que pedía su motivo. */
  piezaInicial?: string | null;
  ideaInicial?: IdeaAbierta | null;
  /** Sus ventas de cuatro semanas, para decir por qué conviene cada cartel; null si no se leyeron. */
  senales: SenalesAtrae | null;
  /** Los carteles de los últimos días y lo que trajeron. */
  resultados: ResultadoCartel[];
  /** Se compartió o se descargó: la tarjeta de Hoy se va por hoy. */
  onListo: () => void;
}

/** Lo que una idea le pide al cartel que abre. */
export type IdeaAbierta = Pick<Idea, 'formato' | 'fijo' | 'respuestas'>;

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
/** En qué sale la pieza. El video solo existe para los formatos. */
type Salida = 'publicacion' | 'video';
const SALIDAS: readonly [Salida, string][] = [['publicacion', 'Publicación'], ['video', 'Video']];

export function AtraeRedes({ restaurantId, restaurantName, accent, hasLogo, atrae, piezaInicial, ideaInicial = null, senales, resultados, onListo }: Props) {
  const toast = useToastManager();
  const esPc = useEsPc();
  // La fecha es la del aparato (el horario y la sugerida dependen del día).
  const [hoy, setHoy] = useState<Date | null>(null);
  useEffect(() => { setHoy(new Date()); }, []);

  const piezas = useMemo(() => (hoy ? catalogoDePiezas(atrae, hoy) : []), [atrae, hoy]);
  const semana = useMemo(() => (hoy ? semanaDeIdeas({ datos: atrae, senales, mejor: mejorFormato(resultados) }, hoy) : []), [atrae, hoy, resultados, senales]);
  const ideaDeHoy = semana[0]?.idea ?? null;
  const sugerida = useMemo(() => ideaDeHoy?.pieza ?? (hoy ? piezaSugerida(piezas, hoy) : null), [ideaDeHoy, piezas, hoy]);
  const tipos = useMemo(() => (hoy ? tiposDePublicacion(piezas, sugerida, hoy) : []), [piezas, sugerida, hoy]);
  // El platillo de hoy para «Sugerido hoy»: el mismo del mosaico.
  const platilloDeHoy = tipos.find((x) => x.tipo === 'platillo')?.muestra.ref ?? null;

  const [paso, setPaso] = useState<Paso>('tipos');
  const [busqueda, setBusqueda] = useState('');
  const [cuantas, setCuantas] = useState(TANDA);
  const [abierta, setAbierta] = useState<string | null>(piezaInicial ?? null);
  // La idea con que se abrió: manda en el formato hasta que el dueño toca algo.
  const [elegida, setElegida] = useState<IdeaAbierta | null>(ideaInicial);
  const [tocada, setTocada] = useState(false);
  const [salida, setSalida] = useState<Salida>('publicacion');
  const [haceVideo, setHaceVideo] = useState(false);
  const [editando, setEditando] = useState(false);
  const [ediciones, setEdiciones] = useState<Record<string, Edicion>>({});
  const [fotosTel, setFotosTel] = useState<Record<string, string>>({});
  const fotosRef = useRef<Record<string, string>>({});
  const [puedeCompartir, setPuedeCompartir] = useState(false);

  // Lo editado vive en este aparato (D1).
  useEffect(() => {
    try { setEdiciones(leerEdiciones(JSON.parse(localStorage.getItem(claveEdiciones(restaurantId)) ?? '{}'))); } catch { /* sin almacenamiento */ }
  }, [restaurantId]);
  const guardarEdiciones = useCallback((sig: Record<string, Edicion>) => {
    setEdiciones(sig);
    // La foto del teléfono no se guarda: su encuadre tampoco, o mañana caería sobre la de la carta.
    const sinPrestados = Object.fromEntries(Object.entries(sig).map(([k, e]) => [k, fotosRef.current[k] ? { ...e, encuadre: undefined } : e]));
    try { localStorage.setItem(claveEdiciones(restaurantId), JSON.stringify(sinPrestados)); } catch { /* sin almacenamiento */ }
  }, [restaurantId]);

  useEffect(() => {
    try {
      const f = new File([new Blob()], 'pieza.png', { type: 'image/png' });
      setPuedeCompartir(typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [f] }));
    } catch {
      setPuedeCompartir(false);
    }
  }, []);

  useEffect(() => {
    let vivo = true;
    void import('@/lib/documents/formatos-video').then((v) => { if (vivo) setHaceVideo(v.puedeHacerVideo()); }).catch(() => undefined);
    return () => { vivo = false; };
  }, []);

  // Las fotos del teléfono se sueltan al salir.
  useEffect(() => { fotosRef.current = fotosTel; }, [fotosTel]);
  useEffect(() => () => { Object.values(fotosRef.current).forEach((u) => URL.revokeObjectURL(u)); }, []);

  // En la PC siempre hay una abierta: la que llegó, o la de hoy.
  const clave = abierta ?? (esPc ? sugerida?.clave ?? null : null);
  const pieza = piezas.find((p) => p.clave === clave) ?? null;
  const idea = abierta ? elegida : ideaDeHoy;
  const edicionAbierta = pieza && idea && !tocada ? edicionDeIdea({ ...idea, pieza, motivo: '' }, ediciones[pieza.clave]) : pieza ? ediciones[pieza.clave] : undefined;

  const fotoDe = useCallback((p: Pieza): string | null => {
    const e = ediciones[p.clave];
    if (fotosTel[p.clave]) return fotosTel[p.clave];
    if (e?.fotoDe) return atrae.platillos.find((x) => x.id === e.fotoDe)?.foto ?? p.foto;
    return p.foto;
  }, [atrae.platillos, ediciones, fotosTel]);

  const abrir = (p: Pieza, i: IdeaAbierta | null = null) => { setAbierta(p.clave); setElegida(i); setTocada(false); setEditando(false); };
  const irA = (sig: Paso) => { setPaso(sig); setBusqueda(''); setCuantas(TANDA); };

  if (!hoy || esPc === null) return <div className={s.tipos} aria-busy="true"><span className={s.esqueleto} /><span className={s.esqueleto} /><span className={s.esqueleto} /><span className={s.esqueleto} /></div>;

  const tipoAbierto = pieza ? tipos.find((t) => t.tipo === pieza.tipo) : undefined;
  const sePuedeCambiar = !!tipoAbierto && tipoAbierto.piezas.length > 1 && (pieza?.tipo === 'platillo' || pieza?.tipo === 'premio');

  /* Paso 1: qué publicar. */
  const pasoTipos = (
    <div className={s.lado}>
      <TuSemana semana={semana} atrae={atrae} ediciones={ediciones} accent={accent} onElegir={(i) => abrir(i.pieza, i)} />
      <h3 className={s.pregunta}>O elige qué publicar</h3>
      <ul className={s.tipos}>
        {tipos.map((t) => (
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
              <Muestra pieza={t.muestra} atrae={atrae} edicion={ediciones[t.muestra.clave]} foto={fotoDe(t.muestra)} hoy={hoy} accent={accent} />
              <span className={s.tipoNombre}><span>{t.nombre}</span><small>{t.detalle}</small></span>
            </button>
          </li>
        ))}
      </ul>
      <QueVendio restaurantId={restaurantId} resultados={resultados} atrae={atrae} zona={atrae.horario?.zona ?? 'America/Guatemala'} ahora={hoy.getTime()} />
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
          key={`${pieza.clave}:${idea?.formato ?? ''}`}
          pieza={pieza}
          iniciales={idea?.respuestas}
          atrae={atrae}
          restaurantId={restaurantId}
          restaurantName={restaurantName}
          accent={accent}
          hasLogo={hasLogo}
          hoy={hoy}
          salida={salida}
          setSalida={setSalida}
          haceVideo={haceVideo}
          edicion={edicionAbierta}
          setEdicion={(e) => {
            setTocada(true);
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
          onFijar={() => { if (!abierta) { setAbierta(pieza.clave); setElegida(idea); } }}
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

/* ── La muestra de cada tipo: su cartel de hoy; sin foto, el clásico en HTML ── */
function Muestra({ pieza, atrae, edicion, foto, hoy, accent }: {
  pieza: Pieza; atrae: DatosAtrae; edicion: Edicion | undefined; foto: string | null; hoy: Date; accent: string;
}) {
  const cartel = useCartel({ pieza, atrae, hoy, edicion, foto, chico: true });
  const { antetitulo, titulo } = aplicarEdicion(textosDePieza(pieza, atrae), edicion);
  const estilo: Estilo = edicion?.estilo ?? estiloInicial(pieza, !!foto), color = colorDe(edicion, accent);
  if (cartel.id) {
    return (
      <span className={s.muestra} data-cartel="">
        <MiniFormato id={cartel.id} datos={cartel.datosDe(cartel.id)} fotos={cartel.fotos} ancho={432} />
      </span>
    );
  }
  const conFoto = !!foto && estilo !== 'color';
  return (
    <span className={s.muestra} data-foto={conFoto || undefined} style={conFoto ? undefined : { background: color }}>
      {conFoto && <AssetImage src={foto!} alt="" fill sizes="200px" style={{ objectFit: 'cover' }} />}
      <span className={s.muestraTexto}><small>{antetitulo}</small>{titulo}</span>
    </span>
  );
}

/* ── La pieza abierta: vista previa, acciones y editor ─────────────── */
function PiezaAbierta({
  pieza, iniciales, atrae: deLaCarta, restaurantId, restaurantName, accent, hasLogo, hoy, salida, setSalida, haceVideo, edicion, setEdicion, foto, fotoTel, setFotoTel,
  esPc, editando, setEditando, puedeCompartir, elegido, onFijar, onVolver, onListo,
}: {
  pieza: Pieza;
  /** Lo que ya sabe la idea con que se abrió (cuántas quedan, las horas flojas…). */
  iniciales?: RespuestasFormato;
  atrae: DatosAtrae; restaurantId: string; restaurantName: string; accent: string; hasLogo: boolean;
  hoy: Date; salida: Salida; setSalida: (x: Salida) => void; haceVideo: boolean;
  edicion: Edicion | undefined; setEdicion: (e: Edicion | undefined) => void;
  foto: string | null; fotoTel: string | null; setFotoTel: (url: string | null) => void;
  esPc: boolean; editando: boolean; setEditando: (v: boolean) => void; puedeCompartir: boolean;
  /** Platillo o premio elegido: su fila con «Cambiar» (maqueta 2026-12-08 §3). */
  elegido: { detalle: string; onCambiar: () => void } | null;
  /** Que esta siga abierta aunque cambie la sugerencia de hoy. */
  onFijar: () => void;
  onVolver?: () => void; onListo: (nombre: string, compartida: boolean) => void;
}) {
  const [previa, setPrevia] = useState<string | null>(null);
  const [armando, setArmando] = useState(true);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<'texto' | 'enlace' | null>(null);
  const lienzo = useRef<HTMLCanvasElement | null>(null);
  const logo = useRef<Promise<HTMLImageElement | null> | null>(null);
  const turno = useRef(0);

  // El combo que se acaba de poner cuenta desde ya, sin esperar a que la carta se vuelva a leer.
  const [recien, setRecien] = useState<PlatilloAtrae | null>(null);
  const atrae = useMemo<DatosAtrae>(
    () => (recien && !deLaCarta.platillos.some((p) => p.id === recien.id) ? { ...deLaCarta, platillos: [...deLaCarta.platillos, recien] } : deLaCarta),
    [deLaCarta, recien],
  );
  const [comboOcupado, setComboOcupado] = useState(false);
  const [errorCombo, setErrorCombo] = useState<string | null>(null);

  const platillo = pieza.tipo === 'platillo' ? atrae.platillos.find((x) => x.id === pieza.ref) : undefined;
  // Lo que se contesta para hoy (cuántas quedan, la oferta…): no se guarda.
  const [respuestas, setRespuestas] = useState<RespuestasFormato>(() => ({ quedan: platillo?.quedan ?? undefined, resena: platillo && resenaPara(atrae.resenas, platillo)?.texto, ...iniciales }));
  // La oferta de «La hora del antojo» puesta en la carta (migración 221).
  const router = useRouter();
  const [ofertaPuesta, setOfertaPuesta] = useState(false);
  const [cobroYo, setCobroYo] = useState(false);
  const [ofertaOcupada, setOfertaOcupada] = useState(false);
  const [errorOferta, setErrorOferta] = useState<string | null>(null);
  const cartel = useCartel({ pieza, atrae, edicion, respuestas, foto, hoy, ofertaPuesta, tira: true });
  // Un combo que todavía no está en la carta no se puede compartir: antes, lo único que toca es ponerlo.
  const porPoner = !!cartel.combo && !cartel.combo.enCarta;
  // Los hechos con su carta no se mueven: ahí se escoge dónde se publica.
  const deCarta = cartel.id && esEnLinea(cartel.id) ? cartel.id : null, red: Red = edicion?.enLinea?.red ?? 'whatsapp';
  const conVideo = !!cartel.id && !deCarta && haceVideo && !porPoner, enVideo = salida === 'video' && conVideo;
  // El formato queda elegido junto con lo que se le cambia: mañana no salta a otro.
  const setDelCartel = (e: Edicion | undefined) => setEdicion(e && cartel.id ? { ...e, formato: e.formato ?? cartel.id } : e);

  // La frase habla de una fecha: con otra, vuelve la que le toca.
  const cambiarRespuestas = (r: RespuestasFormato) => {
    if (r.fecha !== respuestas.fecha && edicion?.frases?.fechas) setDelCartel({ ...edicion, frases: { ...edicion.frases, fechas: undefined } });
    setRespuestas(r);
  };

  const original = useMemo(() => textosDePieza(pieza, atrae), [pieza, atrae]);
  const textos = aplicarEdicion(original, edicion);
  const estilo = edicion?.estilo && estilosPosibles(!!foto).includes(edicion.estilo) ? edicion.estilo : estiloInicial(pieza, !!foto);
  const color = colorDe(edicion, accent);
  const publicar = usePublicar(restaurantId, pieza, cartel.id, textos.titulo, cartel.id ? cartel.texto : textoParaAcompanar(pieza, atrae), cartel.combo?.enCarta ?? null);
  const acompana = publicar.texto;
  const seCobraSola = cartel.id === 'hora' && !!atrae.cobraOferta && !!platillo && !platillo.precioSuma;
  // Con la oferta sin activar, el cartel todavía no se comparte.
  const porActivar = seCobraSola && !cobroYo && !ofertaPuesta;
  const falta = cartel.falta ?? (porActivar ? 'Activa la oferta o elige cobrarla tú.' : porPoner ? 'Ponlo en tu carta para compartirlo.' : null);
  const salio = (nombre: string, compartida: boolean) => { publicar.registrar(); onListo(nombre, compartida); };
  const base = `${cartel.id ? `${cartel.id}-` : ''}${nombreDeArchivo(pieza.nombre)}-${nombreDeArchivo(restaurantName)}`;
  const archivo = `publicacion-${base}.png`;

  // La vista previa es el archivo: el mismo canvas que se comparte. Al
  // escribir se espera un momento para no redibujar en cada letra.
  const datosCartel = cartel.id ? cartel.datosDe(cartel.id) : null;
  const firma = JSON.stringify([cartel.id, datosCartel ?? [textos, estilo, color], foto]);
  const fotosCartel = cartel.fotos;
  const esperando = !!cartel.id && !fotosCartel;
  useEffect(() => {
    // El video se dibuja en su propio lienzo, y sin las fotos todavía no hay nada que pintar.
    // La imagen de antes ya se soltó: al volver de «Video» se arma otra.
    if (enVideo) { setPrevia(null); return; }
    if (esperando) return;
    const yo = ++turno.current;
    let url: string | null = null;
    setArmando(true);
    const t = setTimeout(async () => {
      try {
        const [art, est] = await Promise.all([import('@/lib/documents/qr-art'), import('@/lib/documents/estado-art')]);
        if (!logo.current) logo.current = hasLogo ? art.cargarLogo(restaurantId) : Promise.resolve(null);
        let canvas: HTMLCanvasElement;
        if (cartel.id && datosCartel && fotosCartel) {
          const formatos = await import('@/lib/documents/formatos-art');
          canvas = await formatos.dibujarFormato(cartel.id, datosCartel, fotosCartel);
        } else {
          const [imgLogo, imgFoto] = await Promise.all([logo.current, est.cargarFoto(foto)]);
          canvas = await est.dibujarPieza(pieza.tipo, textos, { restaurantName, accent: color, logo: imgLogo, foto: imgFoto }, { estilo });
        }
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
    // `firma` resume el cartel o los textos, el estilo, el color y la foto.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firma, fotosCartel, enVideo, esperando, pieza.tipo, restaurantId, restaurantName, hasLogo]);

  async function compartir() {
    const canvas = lienzo.current;
    if (!canvas) return;
    setOcupado(true);
    setError(null);
    try {
      const blob = await new Promise<Blob>((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error('blob'))), 'image/png'));
      await navigator.share({ files: [new File([blob], archivo, { type: 'image/png' })], text: acompana });
      salio(archivo, true);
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
      salio(archivo, false);
    } catch {
      setError('No se pudo guardar la imagen. Vuelve a intentarlo.');
    } finally {
      setOcupado(false);
    }
  }

  async function copiar(que: 'texto' | 'enlace') {
    // El de responder mensajes cuenta para este cartel; el del perfil sirve para todos y va sin código.
    const suyo = conOrigen(atrae.enlace, 'estado'), deEste = !!deCarta && red !== 'instagram' && comoSePide(deCarta, red) === 'whatsapp';
    const enlace = deEste ? conCodigo(suyo, publicar.codigo) : suyo;
    try {
      await navigator.clipboard.writeText(que === 'texto' ? acompana : enlace);
      if (!falta && (que === 'texto' || deEste)) publicar.registrar();
      setCopiado(que);
      setTimeout(() => setCopiado(null), 2200);
    } catch {
      setError(que === 'texto' ? 'No se pudo copiar. Mantén presionado el texto y elige «Copiar».' : `No se pudo copiar. Tu enlace es ${atrae.enlace}`);
    }
  }

  async function activar() {
    if (!publicar.cartel || !respuestas.precioOferta) return;
    setOfertaOcupada(true);
    setErrorOferta(null);
    const f = new Date();
    const r = await activarOferta(restaurantId, publicar.cartel, {
      precio: respuestas.precioOferta, desde: respuestas.desde ?? DE_MUESTRA.desde, hasta: respuestas.hasta ?? DE_MUESTRA.hasta,
      fecha: `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}`,
    }).catch(() => ({ error: 'No se pudo activar. Revisa tu conexión y vuelve a intentarlo.' }));
    setOfertaOcupada(false);
    if ('error' in r) { setErrorOferta(r.error); return; }
    setOfertaPuesta(true);
    router.refresh();
  }

  async function quitar() {
    if (!publicar.codigo) return;
    setOfertaOcupada(true);
    setErrorOferta(null);
    const r = await quitarOferta(restaurantId, publicar.codigo).catch(() => ({ error: 'No se pudo quitar. Revisa tu conexión y vuelve a intentarlo.' }));
    setOfertaOcupada(false);
    if ('error' in r) { setErrorOferta(r.error); return; }
    setOfertaPuesta(false);
    router.refresh();
  }

  async function ponerCombo() {
    if (!platillo || !cartel.combo) return;
    const van = losQueVan(atrae.platillos, platillo, respuestas.con), partes = [platillo, ...van];
    setComboOcupado(true);
    setErrorCombo(null);
    const r = await crearCombo(restaurantId, { platilloId: platillo.id, con: van.map((p) => p.id), precio: respuestas.precioCombo ?? 0 })
      .catch(() => ({ error: 'No se pudo poner en tu carta. Revisa tu conexión y vuelve a intentarlo.' }));
    setComboOcupado(false);
    if ('error' in r) { setErrorCombo(r.error); return; }
    onFijar();
    setRespuestas((x) => ({ ...x, con: van.map((p) => p.id) }));
    setRecien({
      id: r.combo.id, nombre: r.combo.nombre, precioTexto: conMoneda(platillo.precioTexto, r.combo.precio), foto: platillo.foto, puntos: null,
      masPedido: false, nuevo: true, partes: partes.map((p) => ({ id: p.id, nombre: p.nombre })),
    });
    router.refresh();
  }

  const comboEnCarta: ComboEnCarta | null = cartel.combo && platillo && !platillo.partes ? {
    combo: cartel.combo, van: losQueVan(atrae.platillos, platillo, respuestas.con), ocupado: comboOcupado, error: errorCombo, poner: () => void ponerCombo(),
  } : null;

  const ofertaSola: OfertaSola | null = seCobraSola ? {
    estado: ofertaPuesta ? 'puesta' : cobroYo ? 'a-mano' : 'por-activar',
    ocupada: ofertaOcupada, error: errorOferta, incompleta: !!cartel.falta || !publicar.cartel,
    activar: () => void activar(), quitar: () => void quitar(),
    aMano: (v) => { setCobroYo(v); setErrorOferta(null); },
  } : null;

  const listo = !!previa && !armando && !ocupado && !falta;
  const imagen = (
    <div className={s.previa} aria-busy={armando}>
      {previa
        // eslint-disable-next-line @next/next/no-img-element -- es un blob local, no una imagen optimizable
        ? <img src={previa} alt={cartel.id ? `Vista previa: ${formatoPorId(cartel.id).nombre}, ${deCarta ? datosCartel?.frase : textos.titulo}` : `Vista previa: ${textos.titulo}`} style={armando ? { opacity: 0.6 } : undefined} />
        : <span className={s.cargando} aria-label="Armando la vista previa" />}
    </div>
  );

  const editor = (
    <Editor
      pieza={pieza} atrae={atrae} original={original} conNombre={!cartel.id || pieza.tipo === 'premio' || (pieza.tipo === 'platillo' && !(cartel.combo && platillo?.partes))} edicion={edicion} setEdicion={setDelCartel} cartel={cartel.id} deQuien={cartel.deQuien}
      frase={datosCartel?.frase ?? ''} frases={cartel.frases} datos={datosCartel} fotos={cartel.fotos}
      estilo={estilo} hayFoto={!!foto} accent={accent} fotoTel={fotoTel} setFotoTel={setFotoTel}
    />
  );

  // En la computadora se abre bajo los botones, y la vista previa se queda a la vista.
  const editorPc = esPc && editando && <div className={s.editorPc}>{editor}</div>;

  const botonEditar = (
    <Button type="button" variant="secondary" size="touch" onClick={() => setEditando(!editando)} aria-expanded={editando}>
      {editando && esPc ? 'Cerrar edición' : 'Editar'}
    </Button>
  );

  /* Entre la vista previa y los botones: cómo se ve y en qué sale. */
  const enMedio = (
    <>
      {cartel.formatos.length > 0 && (
        <TiraFormatos
          formatos={cartel.formatos} elegido={cartel.id} datosDe={cartel.datosDe} fotosDe={cartel.fotosDe}
          onElegir={(id: FormatoId | 'clasico') => setEdicion({ ...edicion, formato: id })} clasico={pieza.tipo !== 'sin-llamar'}
        />
      )}
      {cartel.id && formatoPorId(cartel.id).pide && (
        <DatosDelFormato
          pide={formatoPorId(cartel.id).pide!} platillo={platillo} atrae={atrae} hoy={hoy} otros={cartel.otros}
          setOtros={(ids) => setDelCartel({ ...edicion, otros: ids })} respuestas={respuestas} setRespuestas={(r) => { setErrorCombo(null); cambiarRespuestas(r); }} oferta={ofertaSola} combo={comboEnCarta}
        />
      )}
      {pieza.tipo === 'platillo' && !foto && <p className={s.ayuda}>Ponle una foto en «Editar» y te salen {CUANTOS_CARTELES} carteles.</p>}
      {pieza.tipo !== 'platillo' && !cartel.formatos.length && (
        <p className={s.ayuda}>{pieza.tipo === 'sin-llamar' ? 'Ponle una foto en «Editar» y te salen los carteles hechos con tu carta.' : 'Ponle una foto en «Editar» y sale con ella en grande, también en video.'}</p>
      )}
      {cartel.falta && <p className={s.falta} role="status">{cartel.falta}</p>}
      {deCarta && (
        <div className={s.seg} role="radiogroup" aria-label="Dónde la publicas">
          {REDES.map(([x, nombre]) => (
            <button key={x} type="button" role="radio" aria-checked={red === x} onClick={() => setDelCartel({ ...edicion, enLinea: { ...edicion?.enLinea, red: x } })}>{nombre}</button>
          ))}
        </div>
      )}
      {/* El clásico no se mueve: ahí no hay nada que escoger. */}
      {conVideo && (
        <div className={s.seg} role="radiogroup" aria-label="En qué la publicas">
          {SALIDAS.map(([x, nombre]) => (
            <button key={x} type="button" role="radio" aria-checked={enVideo === (x === 'video')} onClick={() => setSalida(x)}>{nombre}</button>
          ))}
        </div>
      )}
    </>
  );
  const textoAparte = !puedeCompartir && !porPoner && (
    <div className={s.texto}>
      <span>Texto para acompañarla</span>
      <p>{acompana}</p>
      <button type="button" className={s.enlace} onClick={() => void copiar('texto')}>{copiado === 'texto' ? 'Copiado' : 'Copiar el texto'}</button>
    </div>
  );
  // Lo que falta para que el cartel funcione en esa red. En la PC el texto ya tiene su botón arriba.
  const ayuda = deCarta ? ayudaEnLinea(deCarta, red) : null;
  const comoLlegan = ayuda && (
    <div className={s.comoLlegan}>
      <p className={s.ayuda}>{ayuda.dice}</p>
      {(ayuda.copia === 'enlace' || puedeCompartir) && (
        <button type="button" className={s.enlace} onClick={() => void copiar(ayuda.copia)}>{copiado === ayuda.copia ? 'Copiado' : ayuda.copia === 'enlace' ? 'Copiar mi enlace' : 'Copiar el texto'}</button>
      )}
    </div>
  );

  return (
    <div className={s.abierta} data-editando={(esPc && editando) || undefined}>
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
      {enVideo && cartel.id && datosCartel ? (
        <>
          <VideoFormato
            id={cartel.id} datos={datosCartel} fotos={cartel.fotos} esPc={esPc} falta={falta}
            archivo={`video-${base}.mp4`} texto={acompana} enMedio={enMedio} editar={botonEditar} onListo={salio}
          />
          {editorPc}
          {textoAparte}
        </>
      ) : (
      <>
      {imagen}
      {enMedio}

      {error && <p className={s.aviso} role="alert">{error}</p>}

      {porPoner ? null : puedeCompartir ? (
        <>
          <Button type="button" size="action" className="w-full" disabled={!listo} onClick={compartir} data-tour-step="qr-descargar">
            {ocupado ? 'Preparando…' : 'Compartir'}
          </Button>
          <div className={s.dos}>
            {botonEditar}
            <Button type="button" variant="secondary" size="touch" disabled={!listo} onClick={descargar}>Descargar</Button>
          </div>
        </>
      ) : (
        <>
          <div className={s.dos}>
            <Button type="button" size="touch" disabled={!listo} onClick={descargar} data-tour-step="qr-descargar">
              {ocupado ? 'Preparando…' : 'Descargar'}
            </Button>
            {botonEditar}
          </div>
        </>
      )}

      {editorPc}
      {textoAparte}

      {comoLlegan}
      {!porPoner && !deCarta && (
        <p className={s.ayuda}>
          Sirve para publicarla y para tu estado de WhatsApp, donde te queda lugar abajo para escribir.{!puedeCompartir && ' Desde el teléfono la compartes directo.'}
        </p>
      )}
      </>
      )}

      {!esPc && editando && (
        <HojaOperativa
          label={`Editar ${pieza.nombre}`}
          title="Editar"
          onClose={() => setEditando(false)}
          footer={<Button type="button" size="action" className="w-full" onClick={() => setEditando(false)}>Listo</Button>}
        >
          {!enVideo && <div className={s.hojaPrevia}>{imagen}</div>}
          {editor}
        </HojaOperativa>
      )}
    </div>
  );
}
