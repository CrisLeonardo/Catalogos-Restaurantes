'use client';

import { useEffect, useMemo, useState } from 'react';
import { horarioDelDia, modosDeEntrega, type DatosAtrae, type Edicion, type Pieza, type PlatilloAtrae } from '@/lib/atrae-clientes';
import {
  acompanantes, armarDatosFormato, enlaceDelPlatillo, enOrdenPara, faltaEnFormato, formatoDePieza, FORMATOS_ATRAE, frasesListas, paraElMenu, paraLaMitad, seOfrece,
  textoDeFormato,
  type DatosFormato, type FormatoAtrae, type FormatoId, type RespuestasFormato,
} from '@/lib/formatos-atrae';
import { momentoDe, tipoDePlatillo } from '@/lib/frases-atrae';
import type { FotosFormato, Imagen } from '@/lib/documents/formatos-art';

const NADA: RespuestasFormato = {};
/** Cuántas fotos de otros platillos enseña cada uno. «Mitad y mitad» lleva la suya: una que se le parezca. */
const VARIAS: Partial<Record<FormatoId, number>> = { loteria: 2, cual: 3 };

export interface Cartel {
  /** El formato con que sale; null = el diseño clásico. */
  id: FormatoId | null;
  /** Los que este platillo puede usar, con los que mejor le van delante. Vacío = no aplica. */
  formatos: readonly FormatoAtrae[];
  datosDe: (id: FormatoId) => DatosFormato;
  /** Las del formato elegido; null mientras cargan. */
  fotos: FotosFormato | null;
  /** Las de cualquier otro, para la tira. */
  fotosDe: (id: FormatoId) => FotosFormato | null;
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
export function useCartel({ pieza, atrae, edicion, respuestas = NADA, foto, hoy, ofertaPuesta = false, chico = false, tira = false }: {
  pieza: Pieza | null; atrae: DatosAtrae; edicion: Edicion | undefined; respuestas?: RespuestasFormato; foto: string | null; hoy: Date | null;
  /** La oferta de «La hora del antojo» ya está en la carta: su texto lleva el enlace. */
  ofertaPuesta?: boolean;
  /** Solo se ve en miniatura: pide las fotos más livianas. */
  chico?: boolean;
  /** Se enseñan todos los formatos: pide también las fotos que solo salen en otros. */
  tira?: boolean;
}): Cartel {
  const platillo = pieza?.tipo === 'platillo' ? atrae.platillos.find((p) => p.id === pieza.ref) : undefined;
  const elegidos = edicion?.otros;
  const conFoto = useMemo(() => (platillo ? acompanantes(atrae.platillos, platillo.id, elegidos ?? [], 3) : []), [atrae.platillos, elegidos, platillo]);
  const mitad = useMemo(() => (platillo ? acompanantes(paraLaMitad(atrae.platillos, platillo.id), platillo.id, elegidos ?? [], 1) : []), [atrae.platillos, elegidos, platillo]);
  const delMenu = useMemo(() => (platillo ? acompanantes(paraElMenu(atrae.platillos, platillo.id), platillo.id, elegidos ?? [], 2, false) : []), [atrae.platillos, elegidos, platillo]);

  const ancho = chico ? 640 : 1080;
  const toca = pieza && hoy ? formatoDePieza(pieza, !!foto, edicion, hoy) : null;
  const cuantas = tira ? 3 : (toca && VARIAS[toca]) || 0;
  const principal = useFoto(platillo ? foto : null, ancho, edicion?.luz !== false);
  // Las de los otros van livianas mientras solo salgan en la tira: son cuatro más en la memoria del teléfono.
  const deVarias = toca && VARIAS[toca] ? ancho : 640;
  const primera = useFoto(cuantas > 0 ? conFoto[0]?.foto ?? null : null, deVarias);
  const segunda = useFoto(cuantas > 1 ? conFoto[1]?.foto ?? null : null, deVarias);
  const tercera = useFoto(cuantas > 2 ? conFoto[2]?.foto ?? null : null, deVarias);
  const laMitad = useFoto(tira || toca === 'mitades' ? mitad[0]?.foto ?? null : null, toca === 'mitades' ? ancho : 640);
  const logo = useLogo(platillo ? atrae.logoDe ?? null : null);
  const encuadre = edicion?.encuadre;
  // Cada formato espera solo sus fotos: el primero que se ve no se atrasa por las de los demás.
  const sola = useMemo<FotosFormato | null>(() => (principal && logo !== undefined ? { plato: principal, otros: [], logo, encuadre } : null), [encuadre, logo, principal]);
  const partida = useMemo<FotosFormato | null>(() => (sola && laMitad !== undefined ? { ...sola, otros: [laMitad] } : null), [laMitad, sola]);
  const varias = useMemo<FotosFormato | null>(
    () => (sola && primera !== undefined && segunda !== undefined && tercera !== undefined ? { ...sola, otros: [primera, segunda, tercera] } : null),
    [primera, segunda, sola, tercera],
  );
  const fotosDe = (f: FormatoId) => (f === 'mitades' ? partida : VARIAS[f] ? varias : sola);

  // Sin foto que se pueda dibujar (no cargó o es de otro sitio), sale el clásico.
  const hayFoto = !!foto && principal !== null;
  const id = pieza && hoy ? formatoDePieza(pieza, hayFoto, edicion, hoy) : null;
  const tipo = tipoDePlatillo(platillo?.nombre ?? '', platillo?.categoria);
  // Solo los que le quedan a ese platillo y se pueden armar con su carta; el que ya eligió se queda.
  const formatos = useMemo(() => (!platillo || !hayFoto ? [] : enOrdenPara(tipo, FORMATOS_ATRAE.filter((f) => (
    f.id === id || (seOfrece(f.id, tipo) && (f.pide === 'rival' ? mitad.length >= 1 : f.pide === 'cuatro' ? conFoto.length >= 3 : f.pide === 'menu' ? delMenu.length >= 2 : true))
  )), hoy)), [conFoto.length, delMenu.length, hayFoto, hoy, id, mitad.length, platillo, tipo]);

  const nombre = edicion?.titulo?.trim() || pieza?.nombre || '';
  const precio = platillo?.precioTexto ?? '';
  const otrosDe = (f: FormatoId) => (f === 'yaesta' ? delMenu : f === 'mitades' ? mitad : conFoto.slice(0, VARIAS[f] ?? 0));
  // Las estrellas se dibujan solo si la reseña es, letra por letra, una que dejaron con cinco.
  const estrellas = !!atrae.resenas?.some((r) => r.texto === respuestas.resena);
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
    estrellas,
    fecha: hoy,
    entrega: atrae.enLinea ? modosDeEntrega(atrae) : '',
    conCarta: true,
    horario: hoy ? horarioDelDia(atrae.horario, hoy) : null,
    tono: edicion?.tonos?.[f],
    marca: atrae.acento,
    sinPrecio: edicion?.verPrecio === false,
  });
  const otros = id ? otrosDe(id) : [];
  const frases = id && platillo
    ? frasesListas(id, { tipo, momento: momentoDe(hoy), linea: platillo.linea?.trim(), uno: respuestas.quedan === 1, nombre: platillo.nombre, hoy, fecha: respuestas.fecha }) : [];
  const falta = id ? faltaEnFormato(id, respuestas, otros.length, precio) : null;
  const texto = id && platillo ? textoDeFormato(id, datosDe(id), id === 'hora' && !ofertaPuesta ? '' : enlaceDelPlatillo(atrae.enlace, platillo, atrae.platillos)) : '';

  return { id, formatos, datosDe, fotos: id ? fotosDe(id) : sola, fotosDe, otros, frases, falta, texto };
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
