'use client';

/* El cartel de «Pide en línea» para imprimir (2026-12-26): el mismo de
   Redes, con la frase, la foto y el color que el dueño le dejó allá, y con el
   código en lugar de «escríbenos» o «el enlace está en nuestro perfil». Va en
   papel porque un código en la pantalla del propio teléfono no se puede
   apuntar. Solo se arma cuando se escoge: trae fotos. */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { catalogoDePiezas, claveEdiciones, leerEdiciones, type DatosAtrae, type Edicion } from '@/lib/atrae-clientes';
import { esEnLinea, LADO_CODIGO, PARA_IMPRIMIR } from '@/lib/en-linea-atrae';
import type { EnLineaId } from '@/lib/formato-ids';
import type { DatosFormato, FormatoAtrae } from '@/lib/formatos-atrae';
import type { Imagen } from '@/lib/documents/formatos-art';
import { ANUNCIO, mmAPx } from '@/lib/qr-material';
import { useCartel } from './use-cartel';

export interface CartelImpreso {
  /** Con qué diseño sale; null = todavía no se sabe o no hay uno que se vea bien. */
  id: EnLineaId | null;
  disenos: readonly FormatoAtrae[];
  elegir: (id: EnLineaId) => void;
  /** La hoja lista para descargar; null mientras llegan las fotos y el código. */
  dibujar: (() => Promise<HTMLCanvasElement>) | null;
  /** Por qué no va a salir, en palabras del dueño. */
  error: string | null;
}

/** Se puede ofrecer: tiene su estilo y al menos una foto. */
export const hayCartelImpreso = (atrae: DatosAtrae): boolean => !!atrae.estilo && atrae.platillos.some((p) => p.foto);

export function useCartelImpreso({ activo, atrae, restaurantId, url }: { activo: boolean; atrae: DatosAtrae; restaurantId: string; url: string }): CartelImpreso {
  const [hoy, setHoy] = useState<Date | null>(null);
  const [edicion, setEdicion] = useState<Edicion | undefined>(undefined);
  const [suyo, setSuyo] = useState<EnLineaId | null>(null);
  const [qr, setQr] = useState<Imagen | null>(null);
  const [sinCodigo, setSinCodigo] = useState(false);

  // Lo que dejó en Redes, leído cada vez que se escoge.
  useEffect(() => {
    if (!activo) return;
    setHoy(new Date());
    try { setEdicion(leerEdiciones(JSON.parse(localStorage.getItem(claveEdiciones(restaurantId)) ?? '{}'))['sin-llamar']); } catch { /* sin almacenamiento */ }
  }, [activo, restaurantId]);

  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    setSinCodigo(false);
    void import('@/lib/documents/qr-art')
      .then((art) => art.codigoSolo(url, Math.round((LADO_CODIGO / 1080) * mmAPx(ANUNCIO.cartelMm.w))))
      .then((img) => { if (vivo) setQr(img); })
      .catch(() => { if (vivo) setSinCodigo(true); });
    return () => { vivo = false; };
  }, [activo, url]);

  const pieza = useMemo(() => (activo && hoy ? catalogoDePiezas(atrae, hoy).find((p) => p.tipo === 'sin-llamar') ?? null : null), [activo, atrae, hoy]);
  const deRedes = edicion?.formato && edicion.formato !== 'clasico' && esEnLinea(edicion.formato) ? edicion.formato : undefined;
  const conDiseno = useMemo<Edicion>(() => ({ ...edicion, formato: suyo ?? deRedes }), [deRedes, edicion, suyo]);
  const foto = edicion?.fotoDe ? atrae.platillos.find((p) => p.id === edicion.fotoDe)?.foto ?? null : null;
  const cartel = useCartel({ pieza, atrae, edicion: conDiseno, foto, hoy, qr });

  const id = cartel.id && esEnLinea(cartel.id) ? cartel.id : null;
  const { fotos } = cartel;
  const firma = id && fotos && qr ? JSON.stringify([id, cartel.datosDe(id)]) : null;
  const hacer = useCallback(async () => {
    if (!firma || !fotos) throw new Error('cartel');
    const [cual, datos] = JSON.parse(firma) as [EnLineaId, DatosFormato];
    const [art, hojas] = await Promise.all([import('@/lib/documents/formatos-art'), import('@/lib/documents/qr-art')]);
    return hojas.dibujarHojaAnuncio(await art.dibujarFormato(cual, datos, fotos, mmAPx(ANUNCIO.cartelMm.w)));
  }, [firma, fotos]);

  return {
    id,
    disenos: cartel.formatos.filter((f) => PARA_IMPRIMIR.some((x) => x === f.id)),
    elegir: setSuyo,
    dibujar: firma ? hacer : null,
    error: sinCodigo ? 'No se pudo armar el código. Revisa tu conexión y vuelve a intentarlo.'
      : activo && fotos && !id ? 'Esa foto es muy chica para un cartel. Escoge otra en Redes.' : null,
  };
}
