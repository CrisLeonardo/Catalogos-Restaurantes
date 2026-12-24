'use client';

/* «+5 pts» junto al precio y «Con este platillo sumas 5 puntos» al abrirlo.
   La regla (cuántos puntos da un platillo) vive en lib/puntos-platillo.ts;
   aquí solo se pinta. La página manda `regla` solo si Lealtad está activa, el
   programa está configurado y el dueño no apagó «Mostrar en la carta cuántos
   puntos da cada platillo». Con `regla` null nada de esto aparece. */

import { createContext, useContext, type ReactNode } from 'react';
import { Icon } from '@/components/icons-carta';
import { useGrupo } from '@/lib/grupo-context';
import { puntosDePlatillo, type ReglaPuntos } from '@/lib/puntos-platillo';

const PuntosCartaContext = createContext<ReglaPuntos | null>(null);

export function PuntosCartaProvider({ regla, children }: { regla: ReglaPuntos | null; children: ReactNode }) {
  // En un pedido entre amigos los puntos son de quien paga: a quien
  // invitaron no se le prometen.
  const { esInvitado } = useGrupo();
  return <PuntosCartaContext.Provider value={esInvitado ? null : regla}>{children}</PuntosCartaContext.Provider>;
}

/** Los puntos de una unidad del platillo, o 0 si la carta no los muestra. */
export function usePuntosDePlatillo(precio: number, propios: number | null | undefined): number {
  const regla = useContext(PuntosCartaContext);
  return regla ? puntosDePlatillo(precio, propios, regla) : 0;
}

/** La pastilla «★ +5 pts». No dice nada si el platillo no llega a 1 punto. */
export function PuntosPastilla({
  precio, propios, sobreFoto = false, apagado = false,
}: {
  precio: number;
  propios?: number | null;
  /** Va encima de la foto (pieza de Vitrina): fondo sólido de la carta. */
  sobreFoto?: boolean;
  /** Platillo agotado o no disponible: no se promete nada. */
  apagado?: boolean;
}) {
  const puntos = usePuntosDePlatillo(precio, propios);
  if (apagado || puntos <= 0) return null;
  return (
    <span className="m-pts" data-sobre-foto={sobreFoto ? '1' : undefined} title={`Con este platillo sumas ${puntos} ${puntos === 1 ? 'punto' : 'puntos'}`}>
      <Icon name="star" size={11} /> +{puntos} {sobreFoto ? (puntos === 1 ? 'PUNTO' : 'PUNTOS') : 'pts'}
    </span>
  );
}

/** La frase completa de la hoja del platillo. */
export function FrasePuntos({ precio, propios, es }: { precio: number; propios?: number | null; es: boolean }) {
  const puntos = usePuntosDePlatillo(precio, propios);
  if (puntos <= 0) return null;
  return (
    <p className="m-pts-frase" role="note">
      <Icon name="star" size={15} />
      {es
        ? <span>Con este platillo sumas <b>{puntos} {puntos === 1 ? 'punto' : 'puntos'}</b></span>
        : <span>You earn <b>{puntos} {puntos === 1 ? 'point' : 'points'}</b> with this dish</span>}
    </p>
  );
}
