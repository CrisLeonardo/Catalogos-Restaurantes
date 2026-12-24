'use client';

import { useEffect, useMemo, useState } from 'react';
import { modosDeEntrega, type DatosAtrae, type Edicion, type Pieza, type PlatilloAtrae } from '@/lib/atrae-clientes';
import {
  acompanantes, armarDatosFormato, enlaceDelPlatillo, faltaEnFormato, formatoDePieza, FORMATOS_ATRAE, textoDeFormato,
  type DatosFormato, type FormatoAtrae, type FormatoId, type RespuestasFormato,
} from '@/lib/formatos-atrae';
import type { FotosFormato, Imagen } from '@/lib/documents/formatos-art';

const NADA: RespuestasFormato = {};

export interface Cartel {
  /** El formato con que sale; null = el diseño clásico. */
  id: FormatoId | null;
  /** Los que este platillo puede usar (el duelo pide otro platillo con foto). Vacío = no aplica. */
  formatos: readonly FormatoAtrae[];
  datosDe: (id: FormatoId) => DatosFormato;
  /** null mientras cargan las fotos. */
  fotos: FotosFormato | null;
  /** Los otros platillos que salen en el formato elegido. */
  otros: PlatilloAtrae[];
  /** Qué falta contestar para poder compartirlo; null = nada. */
  falta: string | null;
  /** El texto que acompaña, con el enlace que abre ESE platillo. */
  texto: string;
}

/* Todo lo que un platillo necesita para salir en uno de los doce formatos:
   cuál toca, con qué datos y sus fotos ya cargadas. Lo usan la pieza abierta,
   el mosaico de «Platillo» y la tarjeta «Hoy toca». */
export function useCartel({ pieza, atrae, edicion, respuestas = NADA, foto, hoy, ofertaPuesta = false }: {
  pieza: Pieza | null; atrae: DatosAtrae; edicion: Edicion | undefined; respuestas?: RespuestasFormato; foto: string | null; hoy: Date | null;
  /** La oferta de «La hora del antojo» ya está en la carta: su texto lleva el enlace. */
  ofertaPuesta?: boolean;
}): Cartel {
  const platillo = pieza?.tipo === 'platillo' ? atrae.platillos.find((p) => p.id === pieza.ref) : undefined;
  const elegidos = edicion?.otros;
  const conFoto = useMemo(() => (platillo ? acompanantes(atrae.platillos, platillo.id, elegidos ?? [], 2) : []), [atrae.platillos, elegidos, platillo]);
  const delMenu = useMemo(() => (platillo ? acompanantes(atrae.platillos, platillo.id, elegidos ?? [], 2, false) : []), [atrae.platillos, elegidos, platillo]);

  const principal = useFoto(platillo ? foto : null);
  const primera = useFoto(conFoto[0]?.foto ?? null);
  const segunda = useFoto(conFoto[1]?.foto ?? null);
  const fotos = useMemo<FotosFormato | null>(
    () => (principal && primera !== undefined && segunda !== undefined ? { plato: principal, otros: [primera, segunda] } : null),
    [principal, primera, segunda],
  );

  // Sin foto que se pueda dibujar (no cargó o es de otro sitio), sale el clásico.
  const hayFoto = !!foto && principal !== null;
  const id = pieza && hoy ? formatoDePieza(pieza, hayFoto, edicion, hoy) : null;
  const formatos = useMemo(() => (!platillo || !hayFoto ? [] : FORMATOS_ATRAE.filter((f) => (
    f.pide === 'rival' ? conFoto.length >= 1 : f.pide === 'menu' ? delMenu.length >= 2 : true
  ))), [conFoto.length, delMenu.length, hayFoto, platillo]);

  const nombre = edicion?.titulo?.trim() || pieza?.nombre || '';
  const precio = platillo?.precioTexto ?? '';
  const datosDe = (f: FormatoId) => armarDatosFormato({
    restaurante: atrae.restaurantName,
    pie: atrae.direccion,
    plato: { nombre, precio },
    otros: (f === 'pizarra' ? delMenu : conFoto).map((p) => ({ nombre: p.nombre, precio: p.precioTexto })),
    respuestas,
    frase: edicion?.frase,
    linea: platillo?.linea,
    nota: atrae.enLinea ? `Pídelo ${modosDeEntrega(atrae)}` : 'Pase adelante',
  });
  const otros = id === 'pizarra' ? delMenu : id === 'lucha' ? conFoto.slice(0, 1) : conFoto;
  const falta = id ? faltaEnFormato(id, respuestas, otros.length, precio) : null;
  const texto = id && platillo ? textoDeFormato(id, datosDe(id), id === 'hora' && !ofertaPuesta ? '' : enlaceDelPlatillo(atrae.enlace, platillo, atrae.platillos)) : '';

  return { id, formatos, datosDe, fotos, otros, falta, texto };
}

/** Una foto lista para el lienzo: undefined = cargando, null = no hay o no se puede usar. */
function useFoto(src: string | null): Imagen | null | undefined {
  const [lista, setLista] = useState<{ src: string; img: Imagen | null } | null>(null);
  useEffect(() => {
    if (!src) return;
    let vivo = true;
    const carga: Promise<Imagen | null> = src.startsWith('blob:')
      ? import('@/lib/documents/foto-lienzo').then((x) => x.fotoALienzo(src))
      : import('@/lib/documents/estado-art').then((est) => est.cargarFoto(src));
    void carga
      .catch(() => null)
      .then((img) => { if (vivo) setLista({ src, img }); });
    return () => { vivo = false; };
  }, [src]);
  if (!src) return null;
  return lista?.src === src ? lista.img : undefined;
}
