'use client';

/* ============================================================
   ATRAE CLIENTES (antes Código QR; ficha 2.10 y plan 2026-12-07)
   ------------------------------------------------------------
   Tres pestañas, como la maqueta aprobada el 2026-12-07:
     · Redes ..... la pieza del día para el estado de WhatsApp (9:16) o la
                   publicación 4:5 con el QR. En el teléfono, «Otra idea»
                   rota; en la PC se eligen de una lista.
     · Imprimir .. el cartel de dos por hoja, las tarjetitas para la bolsa
                   (ocho por hoja) o el código solo.
     · Mensaje ... la respuesta rápida para «¿me manda el menú?».
   La vista previa es el archivo: el mismo canvas que se descarga o se
   comparte. Lo impreso apunta a la dirección estable `/m/<slug>`.
   Reglas: `lib/atrae-clientes.ts` y `lib/qr-material.ts`. Dibujo:
   `lib/documents/estado-art.ts` y `lib/documents/qr-art.ts`.
   ============================================================ */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from '@/components/admin/panel-link';
import { Button } from '@/components/ui/button';
import { useToastManager } from '@/components/ui/toast';
import { marcarAtraeListo } from '@/lib/actions/atrae-clientes';
import { direccionLegible, esDireccionDePrueba, nombreDeArchivo, type Frase, type IdFrase, type Seccion, type Uso } from '@/lib/qr-material';
import {
  conOrigen,
  fraseDeOrigen,
  mensajeWhatsApp,
  NOMBRE_PIEZA,
  otraPieza,
  piezaDelDia,
  piezasValidas,
  textoParaAcompanar,
  textosDeBolsa,
  textosDePieza,
  type DatosAtrae,
  type IdPieza,
  type Origen,
} from '@/lib/atrae-clientes';
import s from './qr/qr.module.css';

interface Props {
  restaurantName: string;
  restaurantId: string;
  /** Color de acento del restaurante (paleta de las piezas y detalles del cartel). */
  accent: string;
  /** Tiene logo: el QR lo lleva al centro y las piezas en la cabecera. */
  hasLogo: boolean;
  /** Lo que codifica el QR: la dirección estable de la carta general. */
  urlEstable: string;
  /** El enlace corto, el que se lee y se teclea. */
  enlaceCorto: string;
  /** Las frases que el cartel puede decir (la primera, por defecto). */
  frases: Frase[];
  /** Lo que las piezas y el mensaje pueden decir de este restaurante. */
  atrae: DatosAtrae;
  /** El plan incluye el salón: se ofrecen los QR de cada mesa. */
  conQrPorMesa: boolean;
  /** Los pedidos que trajo cada pieza (fase 4); solo las que trajeron alguno. */
  trajo?: { origen: Origen; pedidos: number }[];
  /** De cuántos días es la cuenta de `trajo`. */
  diasTrajo?: number;
}

/** Qué piezas cuenta cada pestaña. */
const ORIGENES_DE: Record<Seccion, Origen[]> = { redes: ['estado'], imprimir: ['bolsa', 'ticket'], mensaje: ['mensaje'] };

const SECCIONES: { id: Seccion; label: string }[] = [
  { id: 'redes', label: 'Redes' },
  { id: 'imprimir', label: 'Imprimir' },
  { id: 'mensaje', label: 'Mensaje' },
];

const ALT: Record<Uso, string> = {
  estado: 'Vista previa de la imagen para tu estado',
  publicacion: 'Vista previa de la publicación con tu código QR',
  cartel: 'Vista previa de la hoja con dos carteles',
  bolsa: 'Vista previa de la hoja con ocho tarjetitas para la bolsa',
  codigo: 'Vista previa del código QR',
};

const DETALLE_PIEZA: Record<IdPieza, (d: DatosAtrae) => string> = {
  premio: (d) => d.lealtad?.premio ? `${d.lealtad.premio.titulo} con ${d.lealtad.premio.puntos} puntos` : '',
  platillo: (d) => d.platillo ? `${d.platillo.nombre}${d.platillo.masPedido ? ' · el más pedido esta semana' : ''}` : '',
  bienvenida: (d) => d.lealtad && d.lealtad.bienvenida > 0 ? `${d.lealtad.bienvenida} puntos de regalo en el primer pedido` : 'El primer pedido suma el doble',
  'sin-llamar': (d) => d.enLinea ? 'Para cualquier día' : 'Invita a ver tu carta',
};

export default function QRDisplay({ restaurantName, restaurantId, accent, hasLogo, urlEstable, enlaceCorto, frases, atrae, conQrPorMesa, trajo = [], diasTrajo = 30 }: Props) {
  const toast = useToastManager();
  const validas = useMemo(() => piezasValidas(atrae), [atrae]);

  const [seccion, setSeccion] = useState<Seccion>('redes');
  const [formato, setFormato] = useState<'estado' | 'publicacion'>('estado');
  const [impreso, setImpreso] = useState<'cartel' | 'bolsa' | 'codigo'>('cartel');
  // La pieza del día depende de la fecha del aparato: se elige ya en el
  // navegador para no chocar con la hora del servidor.
  const [pieza, setPieza] = useState<IdPieza | null>(null);
  const [fraseId, setFraseId] = useState<IdFrase>(frases[0].id);
  // La vista previa guarda su formato: la de otro formato no se estira
  // en el marco nuevo mientras se arma la que toca.
  const [hecha, setPrevia] = useState<{ href: string; uso: Uso } | null>(null);
  const [armando, setArmando] = useState(false);
  const [bajando, setBajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<'texto' | 'mensaje' | null>(null);
  const [errorCopia, setErrorCopia] = useState(false);
  const [puedeCompartir, setPuedeCompartir] = useState(false);

  const lienzo = useRef<HTMLCanvasElement | null>(null);
  const logo = useRef<Promise<HTMLImageElement | null> | null>(null);
  const foto = useRef<Promise<HTMLImageElement | null> | null>(null);
  const turno = useRef(0);

  const frase = frases.find((f) => f.id === fraseId) ?? frases[0];
  const direccion = direccionLegible(enlaceCorto);
  const prueba = esDireccionDePrueba(urlEstable);
  const uso: Uso | null = seccion === 'redes' ? formato : seccion === 'imprimir' ? impreso : null;
  const previa = hecha && hecha.uso === uso ? hecha.href : null;
  const mensaje = useMemo(() => mensajeWhatsApp(atrae), [atrae]);
  const acompana = pieza ? textoParaAcompanar(pieza, atrae) : '';

  useEffect(() => {
    setPieza(piezaDelDia(validas, new Date()));
  }, [validas]);

  useEffect(() => {
    try {
      const f = new File([new Blob()], 'pieza.png', { type: 'image/png' });
      setPuedeCompartir(typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [f] }));
    } catch {
      setPuedeCompartir(false);
    }
  }, []);

  const armar = useCallback(async (u: Uso, id: IdPieza | null, texto: string) => {
    const art = await import('@/lib/documents/qr-art');
    if (!logo.current) logo.current = hasLogo ? art.cargarLogo(restaurantId) : Promise.resolve(null);
    if (u === 'estado') {
      if (!id) return null;
      const est = await import('@/lib/documents/estado-art');
      if (!foto.current) foto.current = est.cargarFoto(atrae.platillo?.foto ?? null);
      return est.dibujarEstado(id, textosDePieza(id, atrae), {
        restaurantName,
        direccion: atrae.direccion,
        accent,
        logo: await logo.current,
        foto: id === 'platillo' ? await foto.current : null,
      });
    }
    const m = { url: urlEstable, direccion, restaurantName, accent, frase: texto, logo: await logo.current };
    // Lo que sale del local lleva su origen en el QR (fase 4); el cartel
    // de la mesa y el código suelto no, porque ahí el cliente ya está.
    if (u === 'publicacion') return art.dibujarTarjeta({ ...m, url: conOrigen(urlEstable, 'estado') });
    if (u === 'cartel') return art.dibujarHojaCartel(m);
    if (u === 'bolsa') return art.dibujarHojaBolsa({ ...m, url: conOrigen(urlEstable, 'bolsa'), ...textosDeBolsa(atrae) });
    return art.dibujarCodigo(m);
  }, [accent, atrae, direccion, hasLogo, restaurantId, restaurantName, urlEstable]);

  // La vista previa es el canvas que se va a descargar: se rearma al
  // cambiar lo que se ve, y la respuesta vieja se descarta.
  useEffect(() => {
    if (!uso) return;
    const yo = ++turno.current;
    let url: string | null = null;
    setArmando(true);
    setError(null);
    (async () => {
      try {
        const canvas = await armar(uso, pieza, frase.texto);
        if (!canvas) return;
        const art = await import('@/lib/documents/qr-art');
        const href = await art.vistaPrevia(canvas);
        if (yo !== turno.current) { URL.revokeObjectURL(href); return; }
        url = href;
        lienzo.current = canvas;
        setPrevia({ href, uso });
      } catch {
        if (yo !== turno.current) return;
        lienzo.current = null;
        setPrevia(null);
        setError('No se pudo armar la vista previa. Revisa tu conexión y vuelve a intentarlo.');
      } finally {
        if (yo === turno.current) setArmando(false);
      }
    })();
    return () => { if (url) URL.revokeObjectURL(url); };
  }, [armar, uso, pieza, frase.texto]);

  function nombreDelArchivo(u: Uso): string {
    const base = nombreDeArchivo(restaurantName);
    if (u === 'estado') return `estado-${pieza ?? 'pieza'}-${base}.png`;
    if (u === 'publicacion') return `publicacion-${base}.png`;
    if (u === 'cartel') return `cartel-qr-${base}.pdf`;
    if (u === 'bolsa') return `tarjetitas-bolsa-${base}.pdf`;
    return `qr-${base}.png`;
  }

  function recordarDescarga() {
    /* ALTA-04: la guía de Hoy distingue «ya lo descargaste» de «ya lo vio
       la gente». La descarga se recuerda en este aparato. */
    try { localStorage.setItem(`leogin:qr-descargado:${restaurantId}`, new Date().toISOString()); } catch { /* sin almacenamiento */ }
    // Y por hoy ya no hace falta la tarjeta «Hoy toca» de Hoy (fase 5).
    void marcarAtraeListo(restaurantId).catch(() => undefined);
  }

  async function descargar() {
    const canvas = lienzo.current;
    if (!canvas || !uso) return;
    setBajando(true);
    setError(null);
    const nombre = nombreDelArchivo(uso);
    try {
      const art = await import('@/lib/documents/qr-art');
      if (uso === 'cartel' || uso === 'bolsa') await art.descargarHojaPdf(canvas, nombre);
      else await art.descargarPng(canvas, nombre);
      toast.add({ title: 'Archivo listo', description: nombre, type: 'success' });
      recordarDescarga();
    } catch {
      setError(uso === 'cartel' || uso === 'bolsa'
        ? `No se pudo armar ${uso === 'cartel' ? 'el cartel' : 'la hoja de tarjetitas'}. Revisa tu conexión y vuelve a intentarlo.`
        : 'No se pudo guardar la imagen. Vuelve a intentarlo.');
    } finally {
      setBajando(false);
    }
  }

  async function compartir() {
    const canvas = lienzo.current;
    if (!canvas || !uso) return;
    setBajando(true);
    setError(null);
    try {
      const blob = await new Promise<Blob>((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error('blob'))), 'image/png'));
      const archivo = new File([blob], nombreDelArchivo(uso), { type: 'image/png' });
      await navigator.share({ files: [archivo], text: textoCompartir });
      recordarDescarga();
    } catch (e) {
      // Cerrar la hoja de compartir no es un error.
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        setError('No se pudo compartir. Descárgala y súbela desde WhatsApp.');
      }
    } finally {
      setBajando(false);
    }
  }

  async function copiar(texto: string, que: 'texto' | 'mensaje') {
    try {
      await navigator.clipboard.writeText(texto);
      setErrorCopia(false);
      setCopiado(que);
      setTimeout(() => setCopiado(null), 2200);
    } catch {
      setErrorCopia(true);
    }
  }

  const listo = !!previa && !armando && !bajando;
  const textoCompartir = uso === 'estado' ? acompana : `${frase.texto}: ${conOrigen(atrae.enlace, 'estado')}`;
  // La prueba de que funcionó, al pie de cada pestaña; en cero no se dice.
  const cifras = trajo
    .filter((t) => ORIGENES_DE[seccion].includes(t.origen))
    .map((t) => ({ origen: t.origen, texto: fraseDeOrigen(t.origen, t.pedidos, diasTrajo) }))
    .filter((t): t is { origen: Origen; texto: string } => !!t.texto);

  return (
    <div className={s.qr} data-seccion={seccion}>
      {prueba && (
        <p className={s.aviso} data-tono="prueba" role="note">
          <b>Estás en una copia de prueba.</b> Las piezas apuntan a esta computadora y no abrirán en el restaurante. No las publiques.
        </p>
      )}

      <div className={s.seg} role="radiogroup" aria-label="Qué quieres hacer">
        {SECCIONES.map((x) => (
          <button key={x.id} type="button" role="radio" aria-checked={seccion === x.id} onClick={() => setSeccion(x.id)}>{x.label}</button>
        ))}
      </div>

      {seccion === 'redes' && formato === 'estado' && (
        <div className={s.fila}>
          <span>Para tu estado de hoy</span>
          {validas.length > 1 && (
            <button type="button" className={s.otra} onClick={() => pieza && setPieza(otraPieza(validas, pieza))}>
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7" /></svg>
              Otra idea
            </button>
          )}
        </div>
      )}

      {uso && (
        <div className={s.previa} data-uso={uso} aria-busy={armando} data-tour-step="qr-enlace">
          {previa
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={previa} alt={ALT[uso]} style={armando ? { opacity: 0.5 } : undefined} />
            : <span className={s.cargando} data-uso={uso} aria-label="Armando la vista previa" />}
        </div>
      )}

      {seccion === 'redes' && (
        <>
          <div className={`${s.seg} ${s.segChico}`} role="radiogroup" aria-label="Formato">
            <button type="button" role="radio" aria-checked={formato === 'estado'} onClick={() => setFormato('estado')}>Estado</button>
            <button type="button" role="radio" aria-checked={formato === 'publicacion'} onClick={() => setFormato('publicacion')}>Publicación</button>
          </div>

          {formato === 'estado' && validas.length > 1 && (
            <fieldset className={`${s.opciones} ${s.soloPc}`}>
              <legend>Ideas para hoy</legend>
              {validas.map((id) => (
                <label key={id}>
                  <input type="radio" name="pieza" value={id} checked={pieza === id} onChange={() => setPieza(id)} />
                  <span><b>{NOMBRE_PIEZA[id]}</b><small>{DETALLE_PIEZA[id](atrae)}</small></span>
                </label>
              ))}
            </fieldset>
          )}

          {formato === 'publicacion' && frases.length > 1 && (
            <div className={s.campo}>
              <label htmlFor="qr-frase">Texto de la publicación</label>
              <select id="qr-frase" className="adm-field adm-field-lg" value={frase.id} onChange={(e) => setFraseId(e.target.value as IdFrase)}>
                {frases.map((f) => <option key={f.id} value={f.id}>{f.texto}</option>)}
              </select>
            </div>
          )}

          {!puedeCompartir && textoCompartir && (
            <div className={s.campo}>
              <span className={s.etiqueta}>Texto para acompañarla</span>
              <p className={s.texto}>{textoCompartir}</p>
            </div>
          )}

          {error && <p className={s.aviso} data-tono="error" role="alert">{error}</p>}
          {errorCopia && <p className={s.aviso} data-tono="error" role="alert">No se pudo copiar. Mantén presionado el texto y elige «Copiar».</p>}

          {puedeCompartir ? (
            <div className={s.acciones}>
              <Button type="button" size="touch" className="w-full" disabled={!listo} onClick={compartir} data-tour-step="qr-descargar">
                {bajando ? 'Preparando…' : 'Compartir'}
              </Button>
              <Button type="button" variant="secondary" size="touch" className="w-full" disabled={!listo} onClick={descargar}>Descargar</Button>
            </div>
          ) : (
            <div className={s.acciones} data-lado>
              <Button type="button" size="touch" className="w-full" disabled={!listo} onClick={descargar} data-tour-step="qr-descargar">
                {bajando ? 'Preparando el archivo…' : 'Descargar la imagen'}
              </Button>
              <Button type="button" variant="secondary" size="touch" className="w-full" onClick={() => copiar(textoCompartir, 'texto')}>
                {copiado === 'texto' ? 'Copiado' : 'Copiar el texto'}
              </Button>
            </div>
          )}

          <p className={s.ayuda}>
            {formato === 'estado'
              ? <>Imagen de 1080 × 1920 px para tu estado de WhatsApp o tus historias. {puedeCompartir ? 'Compartir abre WhatsApp: elige «Mi estado».' : 'Desde el teléfono puedes compartirla directo.'}</>
              : 'Imagen de 1080 × 1350 px con tu código QR, para Instagram o Facebook.'}
          </p>
        </>
      )}

      {seccion === 'imprimir' && (
        <>
          <fieldset className={s.opciones}>
            <legend className="sr-only">Qué quieres imprimir</legend>
            <label>
              <input type="radio" name="impreso" value="cartel" checked={impreso === 'cartel'} onChange={() => setImpreso('cartel')} />
              <span><b>Cartel para mesa y mostrador</b><small>2 por hoja carta</small></span>
            </label>
            <label>
              <input type="radio" name="impreso" value="bolsa" checked={impreso === 'bolsa'} onChange={() => setImpreso('bolsa')} />
              <span><b>Tarjetitas para la bolsa</b><small>8 por hoja · para pedidos por teléfono o por app</small></span>
            </label>
            <label>
              <input type="radio" name="impreso" value="codigo" checked={impreso === 'codigo'} onChange={() => setImpreso('codigo')} />
              <span><b>Solo el código</b><small>Para tu imprenta o un diseño propio</small></span>
            </label>
          </fieldset>

          {impreso === 'cartel' && frases.length > 1 && (
            <div className={s.campo}>
              <label htmlFor="qr-frase-cartel">Texto del cartel</label>
              <select id="qr-frase-cartel" className="adm-field adm-field-lg" value={frase.id} onChange={(e) => setFraseId(e.target.value as IdFrase)}>
                {frases.map((f) => <option key={f.id} value={f.id}>{f.texto}</option>)}
              </select>
            </div>
          )}

          <p className={s.ayuda}>
            {impreso === 'cartel'
              ? <>Hoja carta · 2 carteles de 10.5 × 14.8 cm para recortar. Imprime en <b>«Tamaño real»</b> o al 100 %, no en «Ajustar a la página»: así el código mide 7 cm y se lee hasta a 70 cm.</>
              : impreso === 'bolsa'
              ? <>Hoja carta · 8 tarjetitas de 9.5 × 6 cm. Engrapa una a cada pedido que no entró por tu carta: la próxima vez piden directo. Imprime en <b>«Tamaño real»</b> o al 100 %. Algunas apps de reparto no permiten meter publicidad propia en sus pedidos: revisa tu contrato.</>
              : `Imagen de 1200 × 1200 px${hasLogo ? ' con tu logo' : ''}, igual que aquí. Deja un margen blanco alrededor.`}
          </p>

          {error && <p className={s.aviso} data-tono="error" role="alert">{error}</p>}

          <Button type="button" size="touch" className="w-full" disabled={!listo} onClick={descargar}>
            {bajando ? 'Preparando el archivo…' : impreso === 'cartel' ? 'Descargar el cartel (PDF)' : impreso === 'bolsa' ? 'Descargar las tarjetitas (PDF)' : 'Descargar el código'}
          </Button>

          {conQrPorMesa && (
            <Link href="/admin/ajustes/salon" className={s.mesas}>
              QR de cada mesa <span>Ajustes › Salón ›</span>
            </Link>
          )}
        </>
      )}

      {seccion === 'mensaje' && (
        <>
          <p className={s.ayuda} data-izq>Para cuando te escriben «¿me manda el menú?». Guárdalo una vez y respóndelo con dos toques.</p>
          <p className={s.mensaje}>{mensaje}</p>
          {errorCopia && <p className={s.aviso} data-tono="error" role="alert">No se pudo copiar. Mantén presionado el mensaje y elige «Copiar».</p>}
          <Button type="button" size="touch" className="w-full" onClick={() => copiar(mensaje, 'mensaje')}>
            {copiado === 'mensaje' ? 'Mensaje copiado' : 'Copiar mensaje'}
          </Button>
          <div className={s.guia}>
            <b>Guárdalo como respuesta rápida</b>
            <ol>
              <li>WhatsApp Business › Herramientas para la empresa › Respuestas rápidas › +</li>
              <li>Pega el mensaje y ponle el atajo <b>/menu</b>. Al escribir «/» en un chat te sale.</li>
            </ol>
          </div>
        </>
      )}

      {cifras.map((c) => (
        <p key={c.origen} className={s.trajo}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 17l6-6 4 4 8-8M15 7h6v6" /></svg>
          {c.texto}
        </p>
      ))}
    </div>
  );
}
