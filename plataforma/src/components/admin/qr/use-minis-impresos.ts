'use client';

/* La hoja en chico junto a cada opción de Imprimir, en la computadora
   (maqueta 2026-12-26). Es la hoja de verdad reducida, no un dibujo aparte.
   Se arman de una en una y con el aparato desocupado: la que importa es la
   vista previa grande, y cada hoja completa pesa. */

import { useEffect, useRef, useState } from 'react';

const ANCHO = 88;
const respiro = () => new Promise<void>((ya) => { if (typeof requestIdleCallback === 'function') requestIdleCallback(() => ya(), { timeout: 600 }); else setTimeout(ya, 120); });

export function useMinisImpresos<K extends string>(activo: boolean, claves: readonly K[], hacer: (k: K) => (() => Promise<HTMLCanvasElement>) | null): Partial<Record<K, string>> {
  const [minis, setMinis] = useState<Partial<Record<K, string>>>({});
  const hechas = useRef(new Set<K>());

  useEffect(() => {
    if (!activo) return;
    let vivo = true;
    (async () => {
      for (const k of claves) {
        const dibujar = hechas.current.has(k) ? null : hacer(k);
        if (!dibujar) continue;
        await respiro();
        if (!vivo) return;
        try {
          const hoja = await dibujar();
          if (!vivo) return;
          const chica = document.createElement('canvas');
          chica.width = ANCHO;
          chica.height = Math.round((ANCHO * hoja.height) / hoja.width);
          const x = chica.getContext('2d');
          if (!x) return;
          x.imageSmoothingQuality = 'high';
          x.drawImage(hoja, 0, 0, chica.width, chica.height);
          hechas.current.add(k);
          setMinis((m) => ({ ...m, [k]: chica.toDataURL('image/png') }));
        } catch { /* sin miniatura: queda el nombre */ }
      }
    })();
    return () => { vivo = false; };
  }, [activo, claves, hacer]);

  return minis;
}
