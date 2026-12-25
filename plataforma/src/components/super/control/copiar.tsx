'use client';

import { useToastManager } from '@/components/ui/toast';
import s from './control.module.css';

/** Una clave a la vista y su botón para copiarla. */
export default function Copiar({ texto }: { texto: string }) {
  const toast = useToastManager();
  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      toast.add({ title: 'Copiado', type: 'success' });
    } catch {
      toast.add({ title: 'No se pudo copiar. Selecciona el texto y cópialo.', type: 'error' });
    }
  }
  return <div className={s.clave}><code>{texto}</code><button type="button" className={s.boton} onClick={() => void copiar()}>Copiar</button></div>;
}
