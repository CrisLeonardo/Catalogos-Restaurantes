'use client';

/* ENLACES DEL MENÚ QUE PRECARGAN AL ACERCARSE, NO TRAS CADA REFRESCO
   ------------------------------------------------------------
   Auditoría de Pedidos (2026-12-12, P0-2). Con la precarga por defecto,
   cada `router.refresh()` o acción que invalida vacía la caché del
   navegador y los 9–10 enlaces visibles del menú se vuelven a precargar:
   medido, 8–20 de las peticiones de cada toque en Mesas y Cocina. Aquí se
   precarga cuando hay intención —el puntero entra, el dedo toca, el foco
   llega—, que es cuando sirve, y una sola vez por ruta y lectura. */

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, type ComponentProps } from 'react';

type Props = ComponentProps<typeof Link>;

export default function LinkIntencion({ href, onPointerEnter, onTouchStart, onFocus, ...resto }: Props) {
  const router = useRouter();
  const destino = typeof href === 'string' ? href : null;
  const precargar = useCallback(() => {
    if (destino) router.prefetch(destino);
  }, [router, destino]);
  return (
    <Link
      {...resto}
      href={href}
      prefetch={false}
      onPointerEnter={(e) => { precargar(); onPointerEnter?.(e); }}
      onTouchStart={(e) => { precargar(); onTouchStart?.(e); }}
      onFocus={(e) => { precargar(); onFocus?.(e); }}
    />
  );
}
