'use client';

/* El código del cartel que se está por compartir y su registro (plan
   2026-12-23, etapa 2). El código nace en el aparato para que «Compartir»
   abra la hoja del sistema al momento: el registro va después. Si no hay
   señal queda pendiente y se manda al volver a entrar; mientras tanto, un
   pedido que llegue por ese enlace se cuenta como «de tus estados». */

import { useCallback, useEffect, useState } from 'react';
import { registrarCartel, type CartelNuevo } from '@/lib/actions/carteles';
import { conCodigo, esCodigo, nuevoCodigo } from '@/lib/cartel';
import type { FormatoId } from '@/lib/formatos-atrae';
import type { Pieza } from '@/lib/atrae-clientes';

const clavePendientes = (restaurantId: string) => `leogin:carteles-pendientes:${restaurantId}`;

function leerPendientes(restaurantId: string): CartelNuevo[] {
  try {
    const x: unknown = JSON.parse(localStorage.getItem(clavePendientes(restaurantId)) ?? '[]');
    return Array.isArray(x) ? x.filter((c): c is CartelNuevo => esCodigo((c as CartelNuevo | null)?.codigo)).slice(-20) : [];
  } catch {
    return [];
  }
}

function guardarPendientes(restaurantId: string, cs: CartelNuevo[]) {
  try {
    if (cs.length) localStorage.setItem(clavePendientes(restaurantId), JSON.stringify(cs.slice(-20)));
    else localStorage.removeItem(clavePendientes(restaurantId));
  } catch { /* sin almacenamiento */ }
}

async function mandar(restaurantId: string, c: CartelNuevo) {
  const r = await registrarCartel(restaurantId, c);
  if ('ok' in r || r.definitivo) guardarPendientes(restaurantId, leerPendientes(restaurantId).filter((x) => x.codigo !== c.codigo));
}

const azar = (menorQue: number) => {
  // Se descartan los valores del final para que todas las letras salgan por igual.
  const tope = 256 - (256 % menorQue), b = new Uint8Array(1);
  do crypto.getRandomValues(b); while (b[0] >= tope);
  return b[0] % menorQue;
};

export interface Publicar {
  codigo: string | null;
  /** El texto con el código en su enlace. */
  texto: string;
  /** Los datos del cartel, para activar su oferta antes de compartirlo. */
  cartel: CartelNuevo | null;
  /** Ya salió: se anota. Un texto sin enlace no se anota, porque nadie puede entrar por él. */
  registrar: () => void;
}

export function usePublicar(
  restaurantId: string, pieza: Pieza | null, formato: FormatoId | null, nombre: string, texto: string,
  /** El platillo que anuncia, si no es el de la pieza: «El combo» que se armó con él. */
  anuncia: { id: string; nombre: string } | null = null,
): Publicar {
  const [codigos, setCodigos] = useState<Record<string, string>>({});
  // La misma pieza en el mismo formato es el mismo cartel, aunque se comparta dos veces.
  const clave = pieza ? `${pieza.clave}|${formato ?? ''}|${anuncia?.id ?? ''}` : null;
  const codigo = clave ? codigos[clave] ?? null : null;

  useEffect(() => {
    if (clave) setCodigos((c) => (c[clave] ? c : { ...c, [clave]: nuevoCodigo(azar) }));
  }, [clave]);

  // Lo que quedó pendiente la vez pasada, sin señal.
  useEffect(() => {
    for (const c of leerPendientes(restaurantId)) void mandar(restaurantId, c).catch(() => undefined);
  }, [restaurantId]);

  const cartel: CartelNuevo | null = pieza && codigo
    ? { codigo, tipo: pieza.tipo, formato: formato ?? 'clasico', productId: pieza.tipo === 'platillo' ? anuncia?.id ?? pieza.ref ?? null : null, nombre: (anuncia?.nombre || nombre || pieza.nombre).slice(0, 120) }
    : null;
  const conEnlace = conCodigo(texto, codigo);
  const firma = cartel && conEnlace !== texto ? JSON.stringify(cartel) : null;

  const registrar = useCallback(() => {
    if (!firma) return;
    const c: CartelNuevo = { ...(JSON.parse(firma) as CartelNuevo), cuando: new Date().toISOString() };
    guardarPendientes(restaurantId, [...leerPendientes(restaurantId).filter((x) => x.codigo !== c.codigo), c]);
    void mandar(restaurantId, c).catch(() => undefined);
  }, [firma, restaurantId]);

  return { codigo, texto: conEnlace, cartel, registrar };
}
