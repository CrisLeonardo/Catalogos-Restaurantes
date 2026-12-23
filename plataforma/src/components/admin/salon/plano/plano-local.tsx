'use client';

/* EL PLANO DEL SALÓN — lo comparten Mesas y Tomar pedido.
   ------------------------------------------------------------------
   Mide el hueco, decide si conviene girarlo (en un teléfono vertical el
   local casi siempre va de pie), dibuja el local y pone un botón de
   verdad encima de cada mesa: con teclado, con lector de pantalla y con
   un dedo de 44 px, aunque la mesa se vea más chica.

   Si el salón está tan apretado que dos mesas quedarían a menos de 44 px,
   nace acercado y se desplaza; solo entonces salen los botones de
   acercar. En un local normal no hay nada encima del dibujo. */

import { useId, useMemo } from 'react';
import { Icon } from '@/components/icons';
import type { FloorPlan } from '@/lib/theme/defaults';
import type { VistaEnPlano } from '@/lib/servicio/plano-estado';
import {
  convieneGirar, encuadreDelLocal, esAlAire, fondoDelLocal, medirLocal, trazarLocal,
} from '@/lib/plano-dibujo';
import LocalDibujado from './local-dibujado';
import { useTamano, type Tamano } from './use-tamano';
import { useZoom } from './use-zoom';
import css from './plano.module.css';

/** Lo mínimo que mide una mesa para acertarle con el dedo. */
const DEDO = 44;

export interface MesaDelPlano {
  n: number;
  vista: VistaEnPlano;
  /** La mesa dicha entera: «Mesa 4 · Falta servir · 3 personas». */
  descripcion: string;
}

export default function PlanoLocal({ plano, nivel, mesas, sel = null, onPick, listos = 0, apagadas, tamInicial, className, etiqueta = 'Plano del salón' }: {
  plano: FloorPlan;
  nivel: string;
  /** Las mesas que existen; las del plano que no estén aquí no se dibujan. */
  mesas: MesaDelPlano[];
  sel?: number | null;
  /** Sin esto es solo un dibujo (la muestra de Ajustes › Salón). */
  onPick?: (n: number) => void;
  listos?: number;
  /** Se dibujan más tenues: no son de quien mira. */
  apagadas?: ReadonlySet<number>;
  tamInicial: Tamano;
  className?: string;
  etiqueta?: string;
}) {
  const trama = `pl${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const [box, tam] = useTamano<HTMLDivElement>(tamInicial);

  const porNumero = useMemo(() => new Map(mesas.map((m) => [m.n, m])), [mesas]);
  const numeros = useMemo(() => mesas.map((m) => m.n).sort((a, b) => a - b).join(), [mesas]);
  // Solo depende de QUÉ mesas hay: un cambio de estado no vuelve a medir el local.
  const visible = useMemo<FloorPlan>(() => {
    const hay = new Set(numeros ? numeros.split(',').map(Number) : []);
    return { ...plano, tables: plano.tables.filter((t) => hay.has(t.n)) };
  }, [plano, numeros]);

  const alAire = esAlAire(visible.levels.find((l) => l.id === nivel)?.name);
  const geo = useMemo(() => {
    const girado = convieneGirar(visible, nivel, tam.w, tam.h);
    const local = medirLocal(visible, nivel, girado, fondoDelLocal(visible, nivel, girado, tam.w / tam.h));
    const vista = encuadreDelLocal(local.limites);
    const escala = Math.min(tam.w / vista.w, tam.h / vista.h);
    return { girado, local, vista, escala, trazo: trazarLocal(local, local.limites, alAire) };
  }, [visible, nivel, tam, alAire]);

  const junta = geo.local.separacion * geo.escala;
  const { scroller, zoom, acercar, maximo } = useZoom(onPick && junta < DEDO ? DEDO / junta : 1);
  const px = geo.escala * zoom;
  const aire = junta * zoom;

  const estados = useMemo(() => new Map(mesas.map((m) => [m.n, m.vista])), [mesas]);
  // El dibujo va centrado dentro del hueco: los botones se corren igual.
  const dx = (tam.w * zoom - geo.vista.w * px) / 2;
  const dy = (tam.h * zoom - geo.vista.h * px) / 2;

  return (
    <div ref={box} className={[css.visor, className].filter(Boolean).join(' ')} role={onPick ? 'group' : 'img'} aria-label={etiqueta}>
      <div ref={scroller} className={css.rollo} data-suelto={zoom > 1 ? '1' : undefined}>
        <div className={css.lienzo} style={{ width: tam.w * zoom, height: tam.h * zoom }}>
          <LocalDibujado
            trama={trama} local={geo.local} limites={geo.local.limites} trazo={geo.trazo} alAire={alAire} girado={geo.girado}
            vista={geo.vista} escala={px} mesas={estados} sel={sel} listos={listos} apagadas={apagadas}
            corto={aire < 96} soloUrgente={aire < 60}
          />
          {onPick && geo.local.mesas.map((m) => {
            const mesa = porNumero.get(m.n)!;
            const tope = Math.max(DEDO, aire);
            const w = Math.min(tope, Math.max(DEDO, 2 * (m.a + 22) * px));
            const h = Math.min(tope, Math.max(DEDO, 2 * (m.b + 22) * px));
            return (
              <button
                key={m.n}
                type="button"
                className={css.toque}
                data-mesa={m.n}
                data-tono={mesa.vista.tono}
                style={{ left: dx + (m.cx - geo.vista.x) * px - w / 2, top: dy + (m.cy - geo.vista.y) * px - h / 2, width: w, height: h }}
                aria-label={mesa.descripcion}
                aria-pressed={sel === m.n}
                title={mesa.descripcion}
                onClick={() => onPick(m.n)}
              />
            );
          })}
        </div>
      </div>
      {onPick && (zoom > 1 || junta < DEDO) && (
        <div className={css.mandos}>
          <button type="button" onClick={() => acercar(zoom * 1.4)} disabled={zoom >= maximo} aria-label="Acercar el plano"><Icon name="plus" size={18} /></button>
          <button type="button" onClick={() => acercar(zoom / 1.4)} disabled={zoom <= 1} aria-label="Alejar el plano"><Icon name="minus" size={18} /></button>
        </div>
      )}
    </div>
  );
}
