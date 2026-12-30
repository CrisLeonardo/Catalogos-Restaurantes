'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { Switch } from '@/components/ui/switch';
import { ACERCA_MAXIMO, limpiarEncuadre, type Encuadre } from '@/lib/atrae-clientes';
import type { FotosFormato } from '@/lib/documents/formatos-art';
import type { Marco } from '@/lib/documents/formatos-pincel';
import type { DatosFormato, FormatoId } from '@/lib/formatos-atrae';
import s from './redes.module.css';
import { ListRow } from '@/components/ui/list-row';
import { cn } from '@/lib/utils';

const ENTERA: Encuadre = { z: 1, x: 0.5, y: 0.5 };
/** Desde aquí, cada píxel de la foto se estira tanto que se nota. */
const BORROSA = 2.6;
const PASO = 0.04;
const entre = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/* Mover y acercar la foto dentro del marco de ese cartel. Se ve lo mismo que
   va a salir; el cartel grande se vuelve a dibujar al soltar, no en cada
   movimiento. */
export function AcomodarFoto({ id, datos, fotos, encuadre, onCambio, luz, onLuz, marco }: {
  id: FormatoId;
  datos: DatosFormato;
  fotos: FotosFormato;
  encuadre: Encuadre | undefined;
  onCambio: (e: Encuadre | undefined) => void;
  luz: boolean;
  onLuz: (v: boolean) => void;
  /** Dónde va la foto, si no es el cartel 4:5: en papel cambia con el tamaño. */
  marco?: Marco;
}) {
  const campo = useId();
  const lienzo = useRef<HTMLCanvasElement | null>(null);
  const dedos = useRef(new Map<number, { x: number; y: number }>());
  const separados = useRef(0);
  const caja = useRef<HTMLDivElement | null>(null);
  const espera = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [art, setArt] = useState<typeof import('@/lib/documents/formatos-art') | null>(null);
  const [e, setE] = useState<Encuadre>(encuadre ?? ENTERA);
  const actual = useRef(e);

  useEffect(() => {
    let vivo = true;
    void import('@/lib/documents/formatos-art').then((x) => { if (vivo) setArt(x); }).catch(() => undefined);
    return () => { vivo = false; };
  }, []);
  // Al abrirse queda a la vista: en la hoja del teléfono caía debajo de los botones.
  useEffect(() => { if (art) caja.current?.scrollIntoView({ block: 'nearest' }); }, [art]);
  // «Volver a como estaba» o cambiar de foto también lo devuelven aquí.
  useEffect(() => { actual.current = encuadre ?? ENTERA; setE(actual.current); }, [encuadre]);
  useEffect(() => () => clearTimeout(espera.current), []);

  const vista = art?.encuadreDe(id, datos, { ...fotos, encuadre: e }, marco) ?? null;

  useEffect(() => {
    const c = lienzo.current?.getContext('2d');
    if (!c || !art) return;
    const v = art.encuadreDe(id, datos, { ...fotos, encuadre: e }, marco), [w, h] = art.tamano(fotos.plato);
    const sw = v.ancho * w, sh = v.alto * h;
    c.imageSmoothingQuality = 'high';
    c.drawImage(fotos.plato, entre(e.x * w - sw / 2, 0, w - sw), entre(e.y * h - sh / 2, 0, h - sh), sw, sh, 0, 0, c.canvas.width, c.canvas.height);
  }, [art, datos, e, fotos, id, marco]);

  /** Sin pasarse de la orilla: el centro que se guarda es el que se ve. */
  function mover(sig: Encuadre) {
    if (!art) return;
    const z = entre(sig.z, 1, ACERCA_MAXIMO), v = art.encuadreDe(id, datos, { ...fotos, encuadre: { ...sig, z } }, marco);
    actual.current = { z, x: entre(sig.x, v.ancho / 2, 1 - v.ancho / 2), y: entre(sig.y, v.alto / 2, 1 - v.alto / 2) };
    setE(actual.current);
  }
  const guardar = () => { clearTimeout(espera.current); onCambio(limpiarEncuadre(actual.current)); };
  /** La barra y las flechas no avisan cuándo terminan. */
  const guardarLuego = () => { clearTimeout(espera.current); espera.current = setTimeout(guardar, 250); };

  function alMover(ev: React.PointerEvent<HTMLDivElement>) {
    const antes = dedos.current.get(ev.pointerId);
    if (!antes || !vista) return;
    dedos.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const caja = ev.currentTarget.getBoundingClientRect(), n = dedos.current.size, a = actual.current;
    let z = a.z;
    if (n === 2) {
      const [p, q] = [...dedos.current.values()], d = Math.hypot(p.x - q.x, p.y - q.y);
      if (separados.current > 0) z = a.z * (d / separados.current);
      separados.current = d;
    }
    mover({ z, x: a.x - ((ev.clientX - antes.x) / n / caja.width) * vista.ancho, y: a.y - ((ev.clientY - antes.y) / n / caja.height) * vista.alto });
  }
  function alSoltar(ev: React.PointerEvent<HTMLDivElement>) {
    if (!dedos.current.delete(ev.pointerId)) return;
    separados.current = 0;
    if (!dedos.current.size) guardar();
  }
  function conFlechas(ev: React.KeyboardEvent) {
    const [dx, dy] = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[ev.key] ?? [0, 0];
    if (!dx && !dy) return;
    ev.preventDefault();
    mover({ ...actual.current, x: actual.current.x - dx * PASO, y: actual.current.y - dy * PASO });
    guardarLuego();
  }

  const proporcion = vista?.proporcion ?? 1;
  const borrosa = !!vista && vista.escala > BORROSA;
  return (
    <div className={s.acomodar} ref={caja}>
      <div
        className={s.marco}
        data-redondo={vista?.redondo || undefined}
        style={{ aspectRatio: String(proporcion), width: `min(100%, ${Math.round(240 * Math.min(1.3, proporcion))}px)` }}
        role="group"
        tabIndex={0}
        aria-label="Foto en el cartel. Muévela con el dedo, el mouse o las flechas."
        onPointerDown={(ev) => {
          if (ev.pointerType === 'mouse' && ev.button !== 0) return;
          ev.currentTarget.setPointerCapture(ev.pointerId);
          if (dedos.current.size < 2) dedos.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
          separados.current = 0;
        }}
        onPointerMove={alMover}
        onPointerUp={alSoltar}
        onPointerCancel={alSoltar}
        onKeyDown={conFlechas}
      >
        <canvas ref={lienzo} width={480} height={Math.max(1, Math.round(480 / proporcion))} aria-hidden="true" />
      </div>
      <label className={s.campo} htmlFor={`${campo}-z`}>Acercar
        <input id={`${campo}-z`} className={s.barra} type="range" min={1} max={ACERCA_MAXIMO} step={0.05} value={e.z}
          aria-valuetext={`${e.z.toFixed(1)} veces`} onChange={(x) => { mover({ ...actual.current, z: Number(x.target.value) }); guardarLuego(); }} />
      </label>
      {borrosa && <p className={s.falta} role="status">{e.z > 1.05 ? 'Tan cerca, la foto sale borrosa.' : 'Esta foto sale borrosa en este cartel. Prueba con una más grande.'}</p>}
      <ListRow className={cn('min-h-0 p-0', s.interruptor)}>
        <span>Mejorar la luz</span>
        <Switch checked={luz} onCheckedChange={onLuz} aria-label="Mejorar la luz de la foto" />
      </ListRow>
    </div>
  );
}
