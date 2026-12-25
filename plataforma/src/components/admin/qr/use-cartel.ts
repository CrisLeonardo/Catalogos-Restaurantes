'use client';

import { useEffect, useMemo, useState } from 'react';
import { horarioDelDia, modosDeEntrega, type DatosAtrae, type Edicion, type Pieza, type PlatilloAtrae } from '@/lib/atrae-clientes';
import {
  acompanantes, armarDatosFormato, enlaceDelPlatillo, enOrdenPara, faltaEnFormato, formatoDePieza, formatoPorId, FORMATOS_ATRAE, frasesListas, paraElMenu, textoDeFormato,
  type DatosFormato, type FormatoAtrae, type FormatoId, type RespuestasFormato,
} from '@/lib/formatos-atrae';
import { momentoDe, tipoDePlatillo } from '@/lib/frases-atrae';
import type { FotosFormato, Imagen } from '@/lib/documents/formatos-art';

const NADA: RespuestasFormato = {};
/** Los que enseñan la foto de otro platillo: en chico, las demás ni se piden. */
const CON_OTRAS_FOTOS = new Set<FormatoId | null>(['loteria', 'lucha']);

export interface Cartel {
  /** El formato con que sale; null = el diseño clásico. */
  id: FormatoId | null;
  /** Los que este platillo puede usar, con los que mejor le van delante. Vacío = no aplica. */
  formatos: readonly FormatoAtrae[];
  datosDe: (id: FormatoId) => DatosFormato;
  /** null mientras cargan las fotos. */
  fotos: FotosFormato | null;
  /** Los otros platillos que salen en el formato elegido. */
  otros: PlatilloAtrae[];
  /** Las frases listas del formato elegido, para escoger una. */
  frases: string[];
  /** Qué falta contestar para poder compartirlo; null = nada. */
  falta: string | null;
  /** El texto que acompaña, con el enlace que abre ESE platillo. */
  texto: string;
}

/* Todo lo que un platillo necesita para salir en uno de los formatos: cuál
   toca, con qué datos y sus fotos ya cargadas y con buena luz. Lo usan la
   pieza abierta, «Tu semana», el mosaico de «Platillo» y la tarjeta «Hoy toca». */
export function useCartel({ pieza, atrae, edicion, respuestas = NADA, foto, hoy, ofertaPuesta = false, chico = false }: {
  pieza: Pieza | null; atrae: DatosAtrae; edicion: Edicion | undefined; respuestas?: RespuestasFormato; foto: string | null; hoy: Date | null;
  /** La oferta de «La hora del antojo» ya está en la carta: su texto lleva el enlace. */
  ofertaPuesta?: boolean;
  /** Solo se ve en miniatura: pide las fotos más livianas y nada más las que salen. */
  chico?: boolean;
}): Cartel {
  const platillo = pieza?.tipo === 'platillo' ? atrae.platillos.find((p) => p.id === pieza.ref) : undefined;
  const elegidos = edicion?.otros;
  const conFoto = useMemo(() => (platillo ? acompanantes(atrae.platillos, platillo.id, elegidos ?? [], 2) : []), [atrae.platillos, elegidos, platillo]);
  const delMenu = useMemo(() => (platillo ? acompanantes(paraElMenu(atrae.platillos, platillo.id), platillo.id, elegidos ?? [], 2, false) : []), [atrae.platillos, elegidos, platillo]);

  const ancho = chico ? 640 : 1080;
  const conOtras = !chico || (!!pieza && !!hoy && CON_OTRAS_FOTOS.has(formatoDePieza(pieza, !!foto, edicion, hoy)));
  const principal = useFoto(platillo ? foto : null, ancho, edicion?.luz !== false);
  const primera = useFoto(conOtras ? conFoto[0]?.foto ?? null : null, ancho);
  const segunda = useFoto(conOtras ? conFoto[1]?.foto ?? null : null, ancho);
  const logo = useLogo(platillo ? atrae.logoDe ?? null : null);
  const encuadre = edicion?.encuadre;
  const fotos = useMemo<FotosFormato | null>(
    () => (principal && primera !== undefined && segunda !== undefined && logo !== undefined ? { plato: principal, otros: [primera, segunda], logo, encuadre } : null),
    [encuadre, logo, principal, primera, segunda],
  );

  // Sin foto que se pueda dibujar (no cargó o es de otro sitio), sale el clásico.
  const hayFoto = !!foto && principal !== null;
  const id = pieza && hoy ? formatoDePieza(pieza, hayFoto, edicion, hoy) : null;
  const tipo = tipoDePlatillo(platillo?.nombre ?? '', platillo?.categoria);
  const formatos = useMemo(() => (!platillo || !hayFoto ? [] : enOrdenPara(tipo, FORMATOS_ATRAE.filter((f) => (
    f.pide === 'rival' ? conFoto.length >= 1 : f.pide === 'menu' ? delMenu.length >= 2 : true
  )))), [conFoto.length, delMenu.length, hayFoto, platillo, tipo]);

  const nombre = edicion?.titulo?.trim() || pieza?.nombre || '';
  const precio = platillo?.precioTexto ?? '';
  const otrosDe = (f: FormatoId) => { const { pide } = formatoPorId(f); return pide === 'menu' ? delMenu : pide === 'rival' ? conFoto.slice(0, 1) : conFoto; };
  const datosDe = (f: FormatoId) => armarDatosFormato({
    id: f,
    ref: platillo?.id,
    tipo,
    restaurante: atrae.restaurantName,
    pie: atrae.direccion,
    plato: { nombre, precio },
    otros: otrosDe(f).map((p) => ({ nombre: p.nombre, precio: p.precioTexto })),
    respuestas,
    frase: edicion?.frases?.[f],
    linea: platillo?.linea,
    nota: atrae.enLinea ? `Pídelo ${modosDeEntrega(atrae)}` : 'Pase adelante',
    fecha: hoy,
    entrega: atrae.enLinea ? modosDeEntrega(atrae) : '',
    conCarta: true,
    horario: hoy ? horarioDelDia(atrae.horario, hoy) : null,
    tono: edicion?.tonos?.[f],
    marca: atrae.acento,
    sinPrecio: edicion?.verPrecio === false,
  });
  const otros = id ? otrosDe(id) : conFoto;
  const frases = id && platillo ? frasesListas(id, { tipo, momento: momentoDe(hoy), linea: platillo.linea?.trim(), uno: respuestas.quedan === 1 }) : [];
  const falta = id ? faltaEnFormato(id, respuestas, otros.length, precio) : null;
  const texto = id && platillo ? textoDeFormato(id, datosDe(id), id === 'hora' && !ofertaPuesta ? '' : enlaceDelPlatillo(atrae.enlace, platillo, atrae.platillos)) : '';

  return { id, formatos, datosDe, fotos, otros, frases, falta, texto };
}

/** Una foto lista para el lienzo, con su luz corregida: undefined = cargando, null = no hay o no se puede usar. */
function useFoto(src: string | null, ancho: number, luz = true): Imagen | null | undefined {
  const [lista, setLista] = useState<{ src: string; ancho: number; cruda: Imagen | null; clara: Imagen | null } | null>(null);
  useEffect(() => {
    if (!src) return;
    let vivo = true;
    (async () => {
      const cruda: Imagen | null = src.startsWith('blob:')
        ? await (await import('@/lib/documents/foto-lienzo')).fotoALienzo(src)
        : await (await import('@/lib/documents/estado-art')).cargarFoto(src, ancho);
      const { corregirLuz } = await import('@/lib/documents/foto-luz');
      if (vivo) setLista({ src, ancho, cruda, clara: cruda && corregirLuz(cruda) });
    })().catch(() => { if (vivo) setLista({ src, ancho, cruda: null, clara: null }); });
    return () => { vivo = false; };
  }, [ancho, src]);
  if (!src) return null;
  return lista?.src === src && lista.ancho === ancho ? (luz ? lista.clara : lista.cruda) : undefined;
}

/* El logo es el mismo para la semana, la tira y la pieza: se pide una vez. */
const logos = new Map<string, Promise<HTMLImageElement | null>>();
function pedirLogo(restaurantId: string): Promise<HTMLImageElement | null> {
  let p = logos.get(restaurantId);
  if (!p) {
    p = import('@/lib/documents/qr-art').then((art) => art.cargarLogo(restaurantId)).catch(() => null);
    logos.set(restaurantId, p);
    // Si no llegó, la próxima pantalla lo vuelve a intentar.
    void p.then((img) => { if (!img) logos.delete(restaurantId); });
  }
  return p;
}

/** undefined = cargando, null = no tiene. */
function useLogo(de: string | null): HTMLImageElement | null | undefined {
  const [lista, setLista] = useState<{ de: string; img: HTMLImageElement | null } | null>(null);
  useEffect(() => {
    if (!de) return;
    let vivo = true;
    void pedirLogo(de).then((img) => { if (vivo) setLista({ de, img }); });
    return () => { vivo = false; };
  }, [de]);
  if (!de) return null;
  return lista?.de === de ? lista.img : undefined;
}
