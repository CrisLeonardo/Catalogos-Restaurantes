'use client';

/* ============================================================
   ATRAE CLIENTES (antes Código QR; ficha 2.10 y plan 2026-12-07)
   ------------------------------------------------------------
   Tres pestañas, como la maqueta aprobada el 2026-12-07:
     · Redes ..... la galería de piezas (una por platillo, premio o aviso),
                   cada una editable, en publicación o video 4:5
                   (plan 2026-12-08; vive en `qr/atrae-redes.tsx`).
     · Imprimir .. el cartel de dos por hoja, el de «Pide en línea» con su
                   código (el mismo de Redes), las tarjetitas para la bolsa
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
import { direccionLegible, esDireccionDePrueba, nombreDeArchivo, type Frase, type IdFrase, type Seccion } from '@/lib/qr-material';
import {
  conOrigen,
  fraseDeOrigen,
  mensajeWhatsApp,
  textosDeBolsa,
  type DatosAtrae,
  type Origen,
} from '@/lib/atrae-clientes';
import type { EnLineaId } from '@/lib/formato-ids';
import { AtraeRedes, type IdeaAbierta } from './qr/atrae-redes';
import { hayCartelImpreso, useCartelImpreso } from './qr/use-cartel-impreso';
import type { ResultadoCartel } from '@/lib/cartel';
import type { SenalesAtrae } from '@/lib/ideas-atrae';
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
  /** La pieza que llega abierta desde Hoy, con lo que pedía su motivo. */
  piezaInicial?: string | null;
  ideaInicial?: IdeaAbierta | null;
  /** Sus ventas de cuatro semanas; null si no se pudieron leer. */
  senales?: SenalesAtrae | null;
  /** Los carteles compartidos y lo que trajo cada uno (migración 221). */
  resultados?: ResultadoCartel[];
}

type Impreso = 'cartel' | 'anuncio' | 'bolsa' | 'codigo';

/** Qué piezas cuenta cada pestaña. */
const ORIGENES_DE: Record<Seccion, Origen[]> = { redes: ['estado'], imprimir: ['bolsa', 'ticket'], mensaje: ['mensaje'] };

const SECCIONES: { id: Seccion; label: string }[] = [
  { id: 'redes', label: 'Redes' },
  { id: 'imprimir', label: 'Imprimir' },
  { id: 'mensaje', label: 'Mensaje' },
];

const SIN_RESULTADOS: ResultadoCartel[] = [];

const ALT: Record<Impreso, string> = {
  cartel: 'Vista previa de la hoja con dos carteles',
  anuncio: 'Vista previa de la hoja con tu cartel y su código',
  bolsa: 'Vista previa de la hoja con ocho tarjetitas para la bolsa',
  codigo: 'Vista previa del código QR',
};

export default function QRDisplay({ restaurantName, restaurantId, accent, hasLogo, urlEstable, enlaceCorto, frases, atrae, conQrPorMesa, trajo = [], diasTrajo = 30, piezaInicial, ideaInicial, senales = null, resultados = SIN_RESULTADOS }: Props) {
  const toast = useToastManager();

  const [seccion, setSeccion] = useState<Seccion>('redes');
  const [impreso, setImpreso] = useState<Impreso>('cartel');
  const [fraseId, setFraseId] = useState<IdFrase>(frases[0].id);
  // La vista previa guarda su formato: la de otro formato no se estira
  // en el marco nuevo mientras se arma la que toca.
  const [hecha, setPrevia] = useState<{ href: string; uso: Impreso } | null>(null);
  const [armando, setArmando] = useState(false);
  const [bajando, setBajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState<'texto' | 'mensaje' | null>(null);
  const [errorCopia, setErrorCopia] = useState(false);

  const lienzo = useRef<HTMLCanvasElement | null>(null);
  const logo = useRef<Promise<HTMLImageElement | null> | null>(null);
  const turno = useRef(0);

  const frase = frases.find((f) => f.id === fraseId) ?? frases[0];
  const direccion = direccionLegible(enlaceCorto);
  const prueba = esDireccionDePrueba(urlEstable);
  const uso: Impreso | null = seccion === 'imprimir' ? impreso : null;
  const previa = hecha && hecha.uso === uso ? hecha.href : null;
  const mensaje = useMemo(() => mensajeWhatsApp(atrae), [atrae]);

  const anuncio = useCartelImpreso({ activo: uso === 'anuncio', atrae, restaurantId, url: urlEstable });
  const dibujarAnuncio = uso === 'anuncio' ? anuncio.dibujar : null;

  const armar = useCallback(async (u: Exclude<Impreso, 'anuncio'>, texto: string) => {
    const art = await import('@/lib/documents/qr-art');
    if (!logo.current) logo.current = hasLogo ? art.cargarLogo(restaurantId) : Promise.resolve(null);
    const m = { url: urlEstable, direccion, restaurantName, accent, frase: texto, logo: await logo.current };
    // La bolsa lleva su origen en el QR (fase 4); el cartel de la mesa y
    // el código suelto no, porque ahí el cliente ya está.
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
    // Todavía faltan sus fotos o su código: vuelve a pasar por aquí cuando lleguen.
    if (uso === 'anuncio' && !dibujarAnuncio) return;
    (async () => {
      try {
        const canvas = uso === 'anuncio' ? await dibujarAnuncio!() : await armar(uso, frase.texto);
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
  }, [armar, dibujarAnuncio, uso, frase.texto]);

  function nombreDelArchivo(u: Impreso): string {
    const base = nombreDeArchivo(restaurantName);
    if (u === 'cartel') return `cartel-qr-${base}.pdf`;
    if (u === 'anuncio') return `cartel-${atrae.enLinea ? 'pide-en-linea' : 'carta'}-${base}.pdf`;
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
      if (uso === 'codigo') await art.descargarPng(canvas, nombre);
      else await art.descargarHojaPdf(canvas, nombre);
      toast.add({ title: 'Archivo listo', description: nombre, type: 'success' });
      recordarDescarga();
    } catch {
      setError(uso === 'codigo'
        ? 'No se pudo guardar la imagen. Vuelve a intentarlo.'
        : `No se pudo armar ${uso === 'bolsa' ? 'la hoja de tarjetitas' : 'el cartel'}. Revisa tu conexión y vuelve a intentarlo.`);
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
  // La prueba de que funcionó, al pie de cada pestaña; en cero no se dice.
  const cifras = trajo
    .filter((t) => ORIGENES_DE[seccion].includes(t.origen))
    // En Redes la cuenta va cartel por cartel; el total suelto sobra.
    .filter((t) => t.origen !== 'estado' || !resultados.some((r) => r.pedidos > 0))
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

      {uso && (
        <div className={s.previa} data-uso={uso} aria-busy={armando} data-tour-step="qr-enlace">
          {previa
            // eslint-disable-next-line @next/next/no-img-element
            ? <img src={previa} alt={ALT[uso]} style={armando ? { opacity: 0.5 } : undefined} />
            : <span className={s.cargando} data-uso={uso} aria-label="Armando la vista previa" />}
        </div>
      )}

      {seccion === 'redes' && (
        <AtraeRedes
          restaurantId={restaurantId}
          restaurantName={restaurantName}
          accent={accent}
          hasLogo={hasLogo}
          atrae={atrae}
          piezaInicial={piezaInicial}
          ideaInicial={ideaInicial}
          senales={senales}
          resultados={resultados}
          onListo={recordarDescarga}
        />
      )}

      {seccion === 'imprimir' && (
        <>
          <fieldset className={s.opciones}>
            <legend className="sr-only">Qué quieres imprimir</legend>
            <label>
              <input type="radio" name="impreso" value="cartel" checked={impreso === 'cartel'} onChange={() => setImpreso('cartel')} />
              <span><b>Cartel para mesa y mostrador</b><small>2 por hoja carta</small></span>
            </label>
            {hayCartelImpreso(atrae) && (
              <label>
                <input type="radio" name="impreso" value="anuncio" checked={impreso === 'anuncio'} onChange={() => setImpreso('anuncio')} />
                <span><b>{atrae.enLinea ? 'Cartel de «Pide en línea»' : 'Cartel de tu carta'}</b><small>1 por hoja · con tu foto y tu código</small></span>
              </label>
            )}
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

          {impreso === 'anuncio' && anuncio.disenos.length > 1 && (
            <div className={s.campo}>
              <label htmlFor="qr-diseno">Diseño</label>
              <select id="qr-diseno" className="adm-field adm-field-lg" value={anuncio.id ?? ''} onChange={(e) => anuncio.elegir(e.target.value as EnLineaId)}>
                {anuncio.disenos.map((f) => <option key={f.id} value={f.id}>{f.nombre}</option>)}
              </select>
            </div>
          )}

          <p className={s.ayuda}>
            {impreso === 'anuncio'
              ? <>Hoja carta · 1 cartel de 20 × 25 cm para la entrada o el mostrador. Lleva la frase, la foto y el color que dejaste en Redes. Imprime en <b>«Tamaño real»</b> o al 100 %.</>
              : impreso === 'cartel'
              ? <>Hoja carta · 2 carteles de 10.5 × 14.8 cm para recortar. Imprime en <b>«Tamaño real»</b> o al 100 %, no en «Ajustar a la página»: así el código mide 7 cm y se lee hasta a 70 cm.</>
              : impreso === 'bolsa'
              ? <>Hoja carta · 8 tarjetitas de 9.5 × 6 cm. Engrapa una a cada pedido que no entró por tu carta: la próxima vez piden directo. Imprime en <b>«Tamaño real»</b> o al 100 %. Algunas apps de reparto no permiten meter publicidad propia en sus pedidos: revisa tu contrato.</>
              : `Imagen de 1200 × 1200 px${hasLogo ? ' con tu logo' : ''}, igual que aquí. Deja un margen blanco alrededor.`}
          </p>

          {(error ?? anuncio.error) && <p className={s.aviso} data-tono="error" role="alert">{error ?? anuncio.error}</p>}

          <Button type="button" size="touch" className="w-full" disabled={!listo} onClick={descargar}>
            {bajando ? 'Preparando el archivo…' : impreso === 'cartel' || impreso === 'anuncio' ? 'Descargar el cartel (PDF)' : impreso === 'bolsa' ? 'Descargar las tarjetitas (PDF)' : 'Descargar el código'}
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
