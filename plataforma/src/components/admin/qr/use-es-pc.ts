'use client';

import { useEffect, useState } from 'react';

const PC = '(min-width: 1024px)';

/** Si cabe la composición de computadora; null hasta que el navegador lo dice. */
export function useEsPc(): boolean | null {
  const [es, setEs] = useState<boolean | null>(null);
  useEffect(() => {
    const mq = window.matchMedia(PC);
    const cambio = () => setEs(mq.matches);
    cambio();
    mq.addEventListener('change', cambio);
    return () => mq.removeEventListener('change', cambio);
  }, []);
  return es;
}
