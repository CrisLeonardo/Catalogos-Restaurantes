'use client';

/* Lo que se imprime con su código (2026-12-28): el diseño, la frase, la foto
   y el color de cada lugar, listos para dibujarse en cualquier tamaño y con
   el número de cualquier mesa. Son los diseños de «Pide en línea»; sin fotos,
   o si así se quiere, sale «Poca tinta». */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { catalogoDePiezas, textosDeBolsa, type DatosAtrae, type Edicion, type Pieza } from '@/lib/atrae-clientes';
import { EN_LINEA_ATRAE, esEnLinea } from '@/lib/en-linea-atrae';
import type { EnLineaId } from '@/lib/formato-ids';
import type { DatosFormato } from '@/lib/formatos-atrae';
import { disenosPara, fraseImpresa, frasesImpresas, MAX_NOTA, type DisenoImpreso, type Lugar, type Tamano } from '@/lib/impresos';
import type { FotosFormato, Imagen } from '@/lib/documents/formatos-art';
import type { PiezaImpresa } from '@/lib/documents/impreso-art';
import { enBlanco, pedirLogo, useCartel, useLogo } from './use-cartel';

export const nombreDeDiseno = (id: DisenoImpreso): string => (id === 'tinta' ? 'Poca tinta' : EN_LINEA_ATRAE.find((d) => d.id === id)!.nombre);

export interface Impreso {
  /** null mientras llegan las fotos. */
  diseno: DisenoImpreso | null;
  /** Los que le quedan a ese tamaño y a sus fotos. */
  disenos: readonly DisenoImpreso[];
  /** Todo lo de la pieza menos su código y su mesa; null = todavía no. */
  armar: (id: DisenoImpreso) => Omit<PiezaImpresa, 'qr' | 'mesa'> | null;
  frase: string;
  frases: string[];
  /** De qué platillo es la foto. */
  deQuien: string | null;
  /** La pieza de Redes de la que salen, para el editor. */
  pieza: Pieza | null;
}

export function useImpreso({ lugar, tamano, atrae, edicion, foto, pide }: {
  lugar: Exclude<Lugar, 'codigo'>; tamano: Tamano; atrae: DatosAtrae; edicion: Edicion | undefined; foto: string | null;
  /** Al apuntar ahí se puede pedir. */
  pide: boolean;
}): Impreso {
  const [hoy, setHoy] = useState<Date | null>(null);
  useEffect(() => { setHoy(new Date()); }, []);
  const pieza = useMemo(() => (hoy ? catalogoDePiezas(atrae, hoy).find((p) => p.tipo === 'sin-llamar') ?? null : null), [atrae, hoy]);
  const cartel = useCartel({ pieza, atrae, edicion, foto, hoy, tira: true, impreso: true });
  const logo = useLogo(atrae.logoDe ?? null);
  const enTinta = useMemo<FotosFormato | null>(() => (logo === undefined ? null : { plato: enBlanco(), otros: [], logo }), [logo]);

  const hayFotos = atrae.platillos.some((p) => p.foto) || !!foto, caben = disenosPara(tamano);
  // Con fotos se espera a saber cuáles se ven bien; una que no cargó deja «Poca tinta».
  const seSabe = !!pieza && (!hayFotos || !!cartel.fotos || cartel.formatos.length > 0);
  const disenos = seSabe ? caben.filter((d) => d === 'tinta' || cartel.formatos.some((f) => f.id === d)) : [];
  const suyo = edicion?.formato === 'clasico' ? 'tinta' : esEnLinea(edicion?.formato) ? edicion.formato : null;
  const diseno = !seSabe ? null : disenos.find((d) => d === suyo) ?? disenos[0];
  const frases = frasesImpresas(lugar, diseno ?? 'tinta', pide), nota = (edicion?.enLinea?.nota ?? '').trim().slice(0, MAX_NOTA);
  const detalle = lugar === 'bolsa' ? textosDeBolsa(atrae).cuerpo : undefined;

  const armar = (id: DisenoImpreso): ReturnType<Impreso['armar']> => {
    const base: EnLineaId = id === 'tinta' ? 'todafoto' : id, fotos = id === 'tinta' ? enTinta : cartel.fotosDe(base);
    if (!pieza || !fotos) return null;
    const d = cartel.datosDe(base);
    // En la mesa no se lleva nada a casa: el teléfono enseña la carta sin su fila de entrega.
    const datos: DatosFormato = { ...d, frase: fraseImpresa(lugar, id, pide, edicion?.enLinea?.frase), enLinea: d.enLinea && { ...d.enLinea, enLinea: pide, ...(lugar === 'mesas' ? { entrega: '' } : {}) } };
    return { diseno: id, tamano, datos, fotos, pide, nota, detalle };
  };

  return { diseno, disenos, armar, frase: fraseImpresa(lugar, diseno ?? 'tinta', pide, edicion?.enLinea?.frase), frases, deQuien: cartel.deQuien, pieza };
}

/* ── Los códigos ──────────────────────────────────────────── */

const codigos = new Map<string, Promise<Imagen>>();
/** El código de esa dirección, con el logo del restaurante al centro. Se pide una vez; si falló, la próxima lo vuelve a intentar. */
export function pedirCodigo(url: string, px: number, logoDe: string | null): Promise<Imagen> {
  const k = `${px}:${logoDe}:${url}`;
  let p = codigos.get(k);
  if (!p) {
    p = Promise.all([import('@/lib/documents/qr-art'), logoDe ? pedirLogo(logoDe) : null]).then(([art, logo]) => {
      // Tiene logo y no llegó: sale limpio, y la próxima vez se vuelve a pedir.
      if (logoDe && !logo) codigos.delete(k);
      return art.codigoConLogo(url, px, logo);
    });
    codigos.set(k, p);
    p.catch(() => codigos.delete(k));
  }
  return p;
}

/** De cuatro en cuatro: un local grande pide cien. */
export async function pedirCodigos(urls: readonly string[], px: number, logoDe: string | null): Promise<Map<string, Imagen>> {
  const out = new Map<string, Imagen>(), cola = [...new Set(urls)];
  await Promise.all(Array.from({ length: 4 }, async () => { for (let u = cola.shift(); u; u = cola.shift()) out.set(u, await pedirCodigo(u, px, logoDe)); }));
  return out;
}

/** El código para lo que se ve: null mientras llega; `falla` = no se pudo, con cómo reintentar. */
export function useCodigo(url: string | null, px: number, logoDe: string | null): { qr: Imagen | null; falla: boolean; reintentar: () => void } {
  const [listo, setListo] = useState<{ de: string; qr: Imagen | null } | null>(null), [vez, setVez] = useState(0);
  const de = `${px}:${logoDe}:${url}`;
  useEffect(() => {
    if (!url) return;
    let vivo = true;
    pedirCodigo(url, px, logoDe).then((qr) => { if (vivo) setListo({ de, qr }); }, () => { if (vivo) setListo({ de, qr: null }); });
    return () => { vivo = false; };
  }, [de, logoDe, px, url, vez]);
  const mio = listo?.de === de ? listo : null;
  return { qr: mio?.qr ?? null, falla: !!mio && !mio.qr, reintentar: useCallback(() => { setListo(null); setVez((n) => n + 1); }, []) };
}
