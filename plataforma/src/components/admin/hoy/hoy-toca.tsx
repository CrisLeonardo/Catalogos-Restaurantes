'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import PanelLink from '@/components/admin/panel-link';
import AssetImage from '@/components/asset-image';
import { Card } from '@/components/ui/card';
import { Button, buttonVariants } from '@/components/ui/button';
import { Icon } from '@/components/icons';
import { useToastManager } from '@/components/ui/toast';
import { marcarAtraeListo } from '@/lib/actions/atrae-clientes';
import { nombreDeArchivo } from '@/lib/qr-material';
import {
  aplicarEdicion,
  claveEdiciones,
  colorDe,
  estiloInicial,
  estilosPosibles,
  leerEdiciones,
  textoParaAcompanar,
  textosDePieza,
  type DatosAtrae,
  type Edicion,
} from '@/lib/atrae-clientes';
import type { DatosFormato, FormatoId } from '@/lib/formatos-atrae';
import { edicionDeIdea, enlaceDeIdea, ideasDeHoy, type SenalesAtrae } from '@/lib/ideas-atrae';
import { useCartel } from '@/components/admin/qr/use-cartel';
import { usePublicar } from '@/components/admin/qr/use-publicar';

/* «Hoy toca» (Atrae clientes, fase 5; maqueta aprobada el 2026-12-07).
   La pieza del día ya lista, en Hoy, los días que nadie del restaurante
   ha compartido nada. En el teléfono, «Compartir» abre la hoja del sistema
   con la imagen y su texto: de Hoy al estado son tres toques. En la PC,
   que no sube estados, «Descargar». Compartir, descargar o «Hoy no» la
   quitan hasta mañana en todos los aparatos (`marcarAtraeListo`).
   Sale como el dueño la dejó editada en este aparato; tocar la imagen la
   abre en Atrae clientes.
   Cada mañana una sola decisión (plan 2026-12-23, etapa 3): la idea llega
   con su motivo, sacado de sus ventas y existencias, y «Otra idea» pasa a
   la siguiente. Si le falta el precio de la oferta, se termina allá.

   Hoy la pone en dos lugares: en el teléfono después del dinero, en la PC
   arriba de la columna derecha. Solo se arma la del lugar que se ve (la
   imagen pesa), y las dos se van juntas. */
const PC = '(min-width: 1024px)';
/** Lleva la fecha del aparato: mañana, en la misma pestaña, vuelve a salir. */
const listoKey = (restaurantId: string) => `leogin:atrae-listo:${restaurantId}:${new Date().toDateString()}`;

export function HoyToca({
  en,
  ...props
}: {
  /** El lugar de esta copia: el del teléfono o el de la PC. */
  en: 'movil' | 'pc';
  restaurantId: string;
  atrae: DatosAtrae;
  accent: string;
  hasLogo: boolean;
  senales: SenalesAtrae | null;
  /** El formato que más pedidos le trajo; null si aún no se sabe. */
  mejor: string | null;
}) {
  const [esPc, setEsPc] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia(PC);
    const cambio = () => setEsPc(mq.matches);
    cambio();
    mq.addEventListener('change', cambio);
    return () => mq.removeEventListener('change', cambio);
  }, []);
  if (esPc === null || esPc !== (en === 'pc')) return null;
  return <Tarjeta {...props} />;
}

function Tarjeta({
  restaurantId,
  atrae,
  accent,
  hasLogo,
  senales,
  mejor,
}: {
  restaurantId: string;
  atrae: DatosAtrae;
  accent: string;
  hasLogo: boolean;
  senales: SenalesAtrae | null;
  mejor: string | null;
}) {
  const toast = useToastManager();
  // La pieza del día depende de la fecha del aparato, como en Atrae clientes.
  const [hoy, setHoy] = useState<Date | null>(null);
  const ideas = useMemo(() => (hoy ? ideasDeHoy({ datos: atrae, senales, mejor }, hoy) : []), [atrae, hoy, mejor, senales]);
  const [cual, setCual] = useState(0);
  const idea = ideas.length ? ideas[cual % ideas.length] : null;
  const pieza = idea?.pieza ?? null;
  const [ediciones, setEdiciones] = useState<Record<string, Edicion>>({});
  const [previa, setPrevia] = useState<string | null>(null);
  const [puedeCompartir, setPuedeCompartir] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [oculta, setOculta] = useState(false);

  const lienzo = useRef<HTMLCanvasElement | null>(null);
  const logo = useRef<Promise<HTMLImageElement | null> | null>(null);

  useEffect(() => { setHoy(new Date()); }, []);

  // Lo que el dueño editó de esta pieza en Atrae clientes (en este aparato).
  useEffect(() => {
    try { setEdiciones(leerEdiciones(JSON.parse(localStorage.getItem(claveEdiciones(restaurantId)) ?? '{}'))); } catch { /* sin almacenamiento */ }
  }, [restaurantId]);

  // Si se fue en el otro lugar (al cambiar el ancho), aquí tampoco vuelve.
  useEffect(() => {
    try { if (sessionStorage.getItem(listoKey(restaurantId))) setOculta(true); } catch { /* sin almacenamiento */ }
  }, [restaurantId]);

  useEffect(() => {
    try {
      const f = new File([new Blob()], 'pieza.png', { type: 'image/png' });
      setPuedeCompartir(typeof navigator.share === 'function' && !!navigator.canShare?.({ files: [f] }));
    } catch {
      setPuedeCompartir(false);
    }
  }, []);

  const edicion = pieza ? ediciones[pieza.clave] : undefined;
  const edicionDeHoy = useMemo(() => (idea ? edicionDeIdea(idea, edicion) : undefined), [edicion, idea]);
  // Sin el precio de la oferta, el cartel tendría uno de muestra: se enseña la foto.
  const porCompletar = !!idea?.porCompletar;
  const fotoDeHoy = pieza ? (edicion?.fotoDe ? atrae.platillos.find((x) => x.id === edicion.fotoDe)?.foto ?? pieza.foto : pieza.foto) : null;
  const cartel = useCartel({ pieza: porCompletar ? null : pieza, atrae, edicion: edicionDeHoy, respuestas: idea?.respuestas, foto: fotoDeHoy, hoy });
  const datosCartel = cartel.id && !cartel.falta ? cartel.datosDe(cartel.id) : null;
  const firmaCartel = datosCartel ? JSON.stringify([cartel.id, datosCartel]) : null;
  const fotosCartel = cartel.fotos;

  // La miniatura es la pieza de verdad: el mismo lienzo que se comparte.
  useEffect(() => {
    if (!pieza || porCompletar || (firmaCartel && !fotosCartel)) return;
    let vivo = true;
    let url: string | null = null;
    setPrevia(null);
    lienzo.current = null;
    (async () => {
      try {
        const [art, est] = await Promise.all([import('@/lib/documents/qr-art'), import('@/lib/documents/estado-art')]);
        if (firmaCartel && fotosCartel) {
          const formatos = await import('@/lib/documents/formatos-art');
          const [id, datos] = JSON.parse(firmaCartel) as [FormatoId, DatosFormato];
          const canvas = await formatos.dibujarFormato(id, datos, fotosCartel, formatos.ALTO_ESTADO);
          const href = await art.vistaPrevia(canvas);
          if (!vivo) { URL.revokeObjectURL(href); return; }
          url = href;
          lienzo.current = canvas;
          setPrevia(href);
          return;
        }
        if (!logo.current) logo.current = hasLogo ? art.cargarLogo(restaurantId) : Promise.resolve(null);
        const [imgLogo, imgFoto] = await Promise.all([logo.current, est.cargarFoto(fotoDeHoy)]);
        const estilo = edicion?.estilo && estilosPosibles(!!imgFoto).includes(edicion.estilo) ? edicion.estilo : estiloInicial(pieza, !!imgFoto);
        const canvas = await est.dibujarPieza(pieza.tipo, aplicarEdicion(textosDePieza(pieza, atrae), edicion), {
          restaurantName: atrae.restaurantName,
          direccion: atrae.direccion,
          accent: colorDe(edicion, accent),
          logo: imgLogo,
          foto: imgFoto,
        }, { estilo, formato: 'estado' });
        const href = await art.vistaPrevia(canvas);
        if (!vivo) { URL.revokeObjectURL(href); return; }
        url = href;
        lienzo.current = canvas;
        setPrevia(href);
      } catch {
        if (vivo) setError('No se pudo armar la imagen. Ábrela desde Atrae clientes.');
      }
    })();
    return () => { vivo = false; if (url) URL.revokeObjectURL(url); };
  }, [accent, atrae, edicion, firmaCartel, fotoDeHoy, fotosCartel, hasLogo, pieza, porCompletar, restaurantId]);

  const publicar = usePublicar(restaurantId, pieza, datosCartel ? cartel.id : null, edicionDeHoy?.titulo?.trim() || pieza?.nombre || '', pieza ? (datosCartel ? cartel.texto : textoParaAcompanar(pieza, atrae)) : '');

  if (oculta || !pieza || !idea) return null;

  const archivo = `estado-${nombreDeArchivo(pieza.nombre)}-${nombreDeArchivo(atrae.restaurantName)}.png`;

  function listo() {
    setOculta(true);
    try { sessionStorage.setItem(listoKey(restaurantId), '1'); } catch { /* sin almacenamiento */ }
    // Si no se guarda, a lo sumo la tarjeta vuelve al recargar.
    void marcarAtraeListo(restaurantId).catch(() => undefined);
  }

  async function compartir() {
    const canvas = lienzo.current;
    if (!canvas || !pieza) return;
    setOcupado(true);
    setError(null);
    try {
      const blob = await new Promise<Blob>((ok, mal) => canvas.toBlob((b) => (b ? ok(b) : mal(new Error('blob'))), 'image/png'));
      await navigator.share({ files: [new File([blob], archivo, { type: 'image/png' })], text: publicar.texto });
      publicar.registrar();
      listo();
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
      toast.add({ title: 'Imagen lista', description: archivo, type: 'success' });
      publicar.registrar();
      listo();
    } catch {
      setError('No se pudo guardar la imagen. Vuelve a intentarlo.');
    } finally {
      setOcupado(false);
    }
  }

  const listaLaImagen = !!previa && !ocupado;

  return (
    <Card className="relative flex gap-3 p-3" aria-labelledby="hoy-toca-titulo">
      <PanelLink href={enlaceDeIdea(idea)} aria-label={`Abrir ${pieza.nombre} en Atrae clientes`} className="press relative block aspect-[9/16] w-[76px] shrink-0 self-start overflow-hidden rounded-[8px] bg-adm-bg-2">
        {porCompletar
          ? pieza.foto && <AssetImage src={pieza.foto} alt="" fill sizes="76px" style={{ objectFit: 'cover' }} />
          : previa && (
            // eslint-disable-next-line @next/next/no-img-element -- es un blob local, no una imagen optimizable
            <img src={previa} alt="" className="size-full object-cover" />
          )}
      </PanelLink>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <h2 id="hoy-toca-titulo" className="m-0 pr-9 text-[15px] font-semibold text-adm-text">
          Hoy toca: {pieza.nombre}
        </h2>
        <p className="m-0 text-[13px] leading-snug text-adm-text-2">
          {idea.motivo}{porCompletar ? ' Ponle precio de oferta.' : ''}
        </p>
        {error && <p className="m-0 text-[13px] text-[var(--c-danger)]" role="alert">{error}</p>}
        <div className="mt-2 flex gap-2">
          {porCompletar ? (
            <PanelLink href={enlaceDeIdea(idea)} className={`${buttonVariants({ size: 'touch' })} flex-1 lg:flex-none`}>Poner el precio</PanelLink>
          ) : (
            <Button type="button" size="touch" className={puedeCompartir ? 'flex-1' : undefined} disabled={!listaLaImagen} onClick={puedeCompartir ? compartir : descargar}>
              {ocupado ? 'Preparando…' : puedeCompartir ? 'Compartir' : 'Descargar'}
            </Button>
          )}
          {ideas.length > 1 && (
            <button
              type="button"
              disabled={ocupado}
              onClick={() => { setError(null); setCual((n) => (n + 1) % ideas.length); }}
              className="press inline-flex min-h-12 items-center rounded-adm-lg border-0 bg-transparent px-3 text-[14px] font-medium adm-accent-ink hover:bg-adm-card-hover"
            >
              Otra idea
            </button>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={listo}
        aria-label="Hoy no"
        title="Hoy no"
        className="press absolute top-1.5 right-1.5 grid size-10 place-items-center rounded-adm-md border-0 bg-transparent text-adm-text-3 hover:bg-adm-card-hover"
      >
        <Icon name="x" size={16} />
      </button>
    </Card>
  );
}
