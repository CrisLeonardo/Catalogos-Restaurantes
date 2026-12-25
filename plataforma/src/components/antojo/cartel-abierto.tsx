'use client';

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { Icono } from './icono';
import { useVideoFormato } from '@/components/formatos/use-video-formato';
import { conEvento, EVENTOS } from '@/lib/analytics';
import { hora12 } from '@/lib/atrae-clientes';
import type { FotosFormato } from '@/lib/documents/formatos-art';
import { fechaElegida, nombreYDia, proximasFechas, type FechaId } from '@/lib/fechas-atrae';
import { faltaEnFormato, formatoPorId, frasesListas, numeroDelPrecio, textoDeFormato, type DatosFormato, type FormatoId } from '@/lib/formatos-atrae';
import { enUnRenglon, momentoDe } from '@/lib/frases-atrae';
import { nombreDeArchivo } from '@/lib/qr-material';
import type { MasDatos } from './antojo';
import s from './antojo.module.css';

type Salida = 'estado' | 'publicacion' | 'video';
const ALTOS = { estado: 1920, publicacion: 1350 } as const;
const HORAS = Array.from({ length: 24 }, (_, h) => h);

/** Lo que falta del formulario de la página, con el botón que lo resuelve. */
export interface Pendiente { campo: 'foto' | 'platillo' | 'precio' | 'negocio'; texto: string; boton: string }

/* Un cartel de /antojo abierto: grande, con el dato que le falte y sus
   salidas (estado, publicación o video). */
export function CartelAbierto({ id, datos, fotos, pendiente, onResolver, errorFoto, contacto, precioTexto, mas, setMas, onCerrar }: {
  id: FormatoId;
  datos: DatosFormato;
  fotos: FotosFormato;
  pendiente: Pendiente | null;
  onResolver: (campo: Pendiente['campo']) => void;
  errorFoto: string | null;
  contacto: string;
  precioTexto: string;
  mas: MasDatos;
  setMas: (m: MasDatos) => void;
  onCerrar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement | null>(null);
  const titulo = useId();
  const [salida, setSalida] = useState<Salida>('estado');
  const [hoy] = useState(() => new Date());
  const [haceVideo, setHaceVideo] = useState(false);
  const [entregado, setEntregado] = useState(false);
  const formato = formatoPorId(id);

  useEffect(() => {
    dialogo.current?.showModal();
    void import('@/lib/documents/formatos-video').then((v) => setHaceVideo(v.puedeHacerVideo())).catch(() => undefined);
  }, []);

  const { pide } = formato;
  const otros = pide === 'rival' ? (mas.rival.trim() && mas.rivalFoto ? 1 : 0) : mas.menu.filter((m) => m.nombre.trim() && numeroDelPrecio(m.precio)).length;
  const falla = pendiente?.texto ?? (pide === 'rival' && !otros ? 'Ponle nombre y foto al otro platillo.'
    : pide === 'menu' && otros < 2 ? 'Escribe los otros dos platillos y su precio.'
      : faltaEnFormato(id, mas, otros, precioTexto));
  const texto = textoDeFormato(id, datos, id === 'hora' ? '' : contacto);
  const base = `${id}-${nombreDeArchivo(datos.plato.nombre)}`;

  const controles = (
    <>
      <h2 id={titulo}>{formato.nombre}</h2>
      <p className={s.para}>{formato.para}</p>
      <MasCampos id={id} hoy={hoy} mas={mas} setMas={setMas} />
      {formato.frase && <Frase id={id} datos={datos} max={formato.frase.max} hoy={hoy} mas={mas} setMas={setMas} />}
      <div className={s.seg} role="radiogroup" aria-label="En qué lo quieres">
        {([['estado', 'Estado'], ...(formato.soloEstado ? [] : [['publicacion', 'Publicación']]), ...(haceVideo ? [['video', 'Video']] : [])] as [Salida, string][]).map(([x, n]) => (
          <button key={x} type="button" role="radio" aria-checked={salida === x} onClick={() => setSalida(x)}>{n}</button>
        ))}
      </div>
      {falla && <p className={s.falta} role="status">{falla}</p>}
      {pendiente && errorFoto && <p className={s.error} role="alert">{errorFoto}</p>}
      {pendiente && <button type="button" className="pr-btn pr-btn-coral pr-btn-lg" onClick={() => onResolver(pendiente.campo)}>{pendiente.boton}</button>}
    </>
  );
  const props: PropsDeSalida = { id, datos, fotos, falta: !!falla, propio: !pendiente, base, texto, controles, onListo: () => setEntregado(true) };

  return (
    <dialog
      ref={dialogo}
      className={s.hoja}
      aria-labelledby={titulo}
      onClose={onCerrar}
      onClick={(e) => { if (e.target === e.currentTarget) dialogo.current?.close(); }}
    >
      <div className={s.hojaIn}>
        <button type="button" className={s.cerrar} onClick={() => dialogo.current?.close()} aria-label="Cerrar"><Icono name="cerrar" size={20} /></button>
        {salida === 'video' ? <EnVideo {...props} /> : <EnImagen key={salida} salida={salida} {...props} />}
        {entregado && (
          <p className={s.invita}>
            Con Leogin, tu carta completa vive en un enlace y estos carteles salen de ella.{' '}
            <Link href="/registro" {...conEvento('', EVENTOS.clicCrear, 'antojo · descargado')}>Crear mi carta gratis</Link>
          </p>
        )}
      </div>
    </dialog>
  );
}

interface PropsDeSalida {
  id: FormatoId; datos: DatosFormato; fotos: FotosFormato; falta: boolean; propio: boolean; base: string; texto: string; controles: ReactNode; onListo: () => void;
}

function EnImagen({ salida, id, datos, fotos, falta, propio, base, texto, controles, onListo }: PropsDeSalida & { salida: 'estado' | 'publicacion' }) {
  const lienzo = useRef<HTMLCanvasElement | null>(null);
  const [comparte, setComparte] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const firma = JSON.stringify(datos), alto = ALTOS[salida], archivo = `${salida}-${base}.png`;

  useEffect(() => {
    try {
      setComparte(typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [new File([new Blob()], 'cartel.png', { type: 'image/png' })] }));
    } catch { setComparte(false); }
  }, []);

  useEffect(() => {
    let vivo = true;
    (async () => {
      const art = await import('@/lib/documents/formatos-art');
      await art.prepararFormato(id);
      if (vivo && lienzo.current) art.pintarFormato(lienzo.current, id, JSON.parse(firma) as DatosFormato, fotos, alto);
    })().catch(() => { if (vivo) setAviso('No se pudo dibujar. Revisa tu conexión y vuelve a abrirlo.'); });
    return () => { vivo = false; };
  }, [alto, firma, fotos, id]);

  async function entregar(comoCompartir: boolean) {
    const cv = lienzo.current;
    if (!cv) return;
    setAviso(null);
    try {
      if (comoCompartir) {
        const blob = await new Promise<Blob>((ok, mal) => cv.toBlob((b) => (b ? ok(b) : mal(new Error('blob'))), 'image/png'));
        await navigator.share({ files: [new File([blob], archivo, { type: 'image/png' })], text: texto });
      } else {
        const { descargarPng } = await import('@/lib/documents/qr-art');
        await descargarPng(cv, archivo);
      }
      onListo();
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) setAviso('No se pudo guardar. Vuelve a intentarlo.');
    }
  }

  return (
    <>
      <div className={s.previa} data-salida={salida}><canvas ref={lienzo} width={1080} height={alto} role="img" aria-label="Tu cartel" /></div>
      <div className={s.lado}>
        {controles}
        {aviso && <p className={s.error} role="alert">{aviso}</p>}
        {propio && <button type="button" className="pr-btn pr-btn-coral pr-btn-lg" disabled={falta} onClick={() => void entregar(comparte)}>{comparte ? 'Compartir' : 'Descargar imagen'}</button>}
        {propio && comparte && <button type="button" className="pr-btn pr-btn-linea" disabled={falta} onClick={() => void entregar(false)}>Descargar</button>}
      </div>
    </>
  );
}

function EnVideo({ id, datos, fotos, falta, propio, base, texto, controles, onListo }: PropsDeSalida) {
  const { lienzo, estado, faltan, error, comparte, grabar, compartir, descargar, verOtraVez } = useVideoFormato({ id, datos, fotos, archivo: `video-${base}.mp4`, texto, onListo });
  const grabando = estado === 'grabando', listo = estado === 'listo';
  const [tam] = useState(() => (typeof window !== 'undefined' && window.matchMedia('(min-width: 960px)').matches ? 1080 : 720));
  return (
    <>
      <div className={s.previa} data-salida="estado"><canvas ref={lienzo} width={tam} height={(tam * 16) / 9} role="img" aria-label="Tu cartel en movimiento" /></div>
      <div className={s.lado}>
        {controles}
        {error && <p className={s.error} role="alert">{error}</p>}
        {propio && <button type="button" className="pr-btn pr-btn-coral pr-btn-lg" disabled={falta || grabando} onClick={() => { if (!listo) void grabar(); else if (comparte) void compartir(); else descargar(); }}>
          {grabando ? `Grabando… ${faltan}` : listo ? (comparte ? 'Compartir video' : 'Descargar otra vez') : comparte ? 'Preparar video' : 'Descargar video'}
        </button>}
        {listo && comparte
          ? <button type="button" className="pr-btn pr-btn-linea" onClick={descargar}>Descargar</button>
          : <button type="button" className="pr-btn pr-btn-linea" disabled={grabando} onClick={verOtraVez}>Ver otra vez</button>}
        <p className={s.nota} role="status">{grabando ? 'No salgas de esta pantalla mientras se graba.' : 'Unos seis segundos, sin sonido.'}</p>
      </div>
    </>
  );
}

/** La frase del cartel: una de las listas para ese platillo o la suya. */
function Frase({ id, datos, max, hoy, mas, setMas }: { id: FormatoId; datos: DatosFormato; max: number; hoy: Date; mas: MasDatos; setMas: (m: MasDatos) => void }) {
  const campo = useId();
  const poner = (t: string) => { const frases = { ...mas.frases }; if (t) frases[id] = t; else delete frases[id]; setMas({ ...mas, frases }); };
  return (
    <div className={s.campo}>
      <label htmlFor={campo}>Frase</label>
      <ul className={s.frases} aria-label="Frases listas">
        {frasesListas(id, { tipo: datos.tipo, momento: momentoDe(hoy), uno: mas.quedan === 1, nombre: datos.plato.nombre, hoy, fecha: mas.fecha }).map((f) => (
          <li key={f}><button type="button" aria-pressed={enUnRenglon(f) === enUnRenglon(datos.frase)} onClick={() => poner(f)}>{enUnRenglon(f)}</button></li>
        ))}
      </ul>
      <input id={campo} value={enUnRenglon(mas.frases[id] ?? '')} maxLength={max} placeholder="O escribe la tuya" onChange={(e) => poner(e.target.value.trimStart())} autoComplete="off" />
    </div>
  );
}

/** El dato que piden algunos. */
function MasCampos({ id, hoy, mas, setMas }: { id: FormatoId; hoy: Date; mas: MasDatos; setMas: (m: MasDatos) => void }) {
  const archivo = useRef<HTMLInputElement | null>(null);
  const [error, setError] = useState(false);
  const set = (c: Partial<MasDatos>) => setMas({ ...mas, ...c });

  const { pide } = formatoPorId(id);

  if (pide === 'rival') {
    return (
      <div className={s.mas}>
        <div className={s.fila}>
          <label className={s.campo}>El otro platillo
            <input value={mas.rival} maxLength={48} onChange={(e) => set({ rival: e.target.value })} autoComplete="off" />
          </label>
          <label className={s.campo}>Precio
            <input value={mas.rivalPrecio} maxLength={9} inputMode="decimal" onChange={(e) => set({ rivalPrecio: e.target.value })} autoComplete="off" />
          </label>
        </div>
        <button type="button" className={s.subir} data-lista={mas.rivalFoto ? '' : undefined} onClick={() => archivo.current?.click()}>
          <Icono name="camara" size={20} /><span>{mas.rivalFoto ? 'Cambiar su foto' : 'Subir su foto'}</span>
        </button>
        <input ref={archivo} type="file" accept="image/*" hidden aria-label="Foto del otro platillo" onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          setError(false);
          try { const { fotoALienzo } = await import('@/lib/documents/foto-lienzo'); set({ rivalFoto: await fotoALienzo(f) }); } catch { setError(true); }
        }} />
        {error && <p className={s.error} role="alert">No pudimos abrir esa foto. Prueba con otra, en JPG o PNG.</p>}
      </div>
    );
  }
  if (pide === 'menu') {
    const cambiar = (i: number, c: Partial<MasDatos['menu'][number]>) => set({ menu: mas.menu.map((m, j) => (j === i ? { ...m, ...c } : m)) });
    return (
      <div className={s.mas}>
        {mas.menu.map((m, i) => (
          <div className={s.fila} key={i}>
            <label className={s.campo}>{i === 0 ? 'También hay' : 'Y también'}
              <input value={m.nombre} maxLength={40} onChange={(e) => cambiar(i, { nombre: e.target.value })} autoComplete="off" />
            </label>
            <label className={s.campo}>Precio
              <input value={m.precio} maxLength={9} inputMode="decimal" onChange={(e) => cambiar(i, { precio: e.target.value })} autoComplete="off" />
            </label>
          </div>
        ))}
      </div>
    );
  }
  if (pide === 'quedan') {
    return (
      <div className={s.mas}>
        <label className={s.campo}>¿Cuántas porciones te quedan?
          <input value={mas.quedan ?? ''} maxLength={3} inputMode="numeric" placeholder="8" autoComplete="off"
            onChange={(e) => { const n = Number(e.target.value.replace(/\D/g, '')); set({ quedan: n > 0 ? n : undefined }); }} />
        </label>
      </div>
    );
  }
  if (pide === 'hornada') {
    return (
      <div className={s.mas}>
        <label className={s.campo}>¿A qué hora sale?
          <select value={mas.sale ?? ''} onChange={(e) => set({ sale: e.target.value ? Number(e.target.value) : undefined })}>
            <option value="">Elige la hora</option>
            {HORAS.map((h) => <option key={h} value={h}>{hora12(`${h}:00`)}</option>)}
          </select>
        </label>
      </div>
    );
  }
  if (pide === 'fecha') {
    return (
      <div className={s.mas}>
        <label className={s.campo}>¿Para qué fecha?
          <select value={fechaElegida(hoy, mas.fecha).id} onChange={(e) => set({ fecha: e.target.value as FechaId, frases: { ...mas.frases, fechas: undefined } })}>
            {proximasFechas(hoy).map((f) => <option key={f.id} value={f.id}>{nombreYDia(f)}</option>)}
          </select>
        </label>
      </div>
    );
  }
  if (pide === 'oferta') {
    return (
      <div className={s.mas}>
        <div className={s.fila3}>
          <label className={s.campo}>Desde
            <select value={mas.desde ?? 15} onChange={(e) => set({ desde: Number(e.target.value) })}>{HORAS.map((h) => <option key={h} value={h}>{hora12(`${h}:00`)}</option>)}</select>
          </label>
          <label className={s.campo}>Hasta
            <select value={mas.hasta ?? 17} onChange={(e) => set({ hasta: Number(e.target.value) })}>{HORAS.map((h) => <option key={h} value={h}>{hora12(`${h}:00`)}</option>)}</select>
          </label>
          <label className={s.campo}>Oferta
            <input defaultValue={mas.precioOferta ?? ''} maxLength={9} inputMode="decimal" autoComplete="off" onChange={(e) => set({ precioOferta: numeroDelPrecio(e.target.value) ?? undefined })} />
          </label>
        </div>
      </div>
    );
  }
  if (pide === 'resena') {
    return (
      <div className={s.mas}>
        <label className={s.campo}>Lo que te escribió un cliente
          <textarea rows={2} maxLength={110} value={mas.resena ?? ''} onChange={(e) => set({ resena: e.target.value })} />
        </label>
        <label className={s.campo}><span>¿Quién? <em>opcional, con su permiso</em></span>
          <input value={mas.quien ?? ''} maxLength={24} onChange={(e) => set({ quien: e.target.value })} autoComplete="off" />
        </label>
      </div>
    );
  }
  return null;
}
