'use client';

/* Un formulario del control: manda la acción, avisa si salió bien y deja el
   error junto a los campos sin borrar lo escrito.
   Con `delicado`, <ConIdentidad> pide el código antes de que salga. */

import { useCallback, useState, useTransition, type ReactNode } from 'react';
import { useToastManager } from '@/components/ui/toast';
import { useIdentidad } from '@/components/super/identidad';
import s from './control.module.css';

/** Lo que devuelven las acciones del super admin, en cualquiera de sus formas. */
export type Respuesta = { error?: string; ok?: string | boolean; msg?: string; aviso?: string } | null | undefined | void;

const SIN_RED = 'No se pudo guardar. Revisa la conexión e inténtalo de nuevo.';

/** Corre una acción, avisa y dice si salió bien. `delicada`: pide el código primero. */
export function useAccion() {
  const toast = useToastManager();
  const asegurar = useIdentidad();
  const [error, setError] = useState<string | null>(null);
  const [pendiente, start] = useTransition();
  const correr = useCallback((accion: () => Promise<Respuesta>, o: { aviso?: string; delicada?: boolean; alTerminar?: () => void } = {}) => {
    setError(null);
    start(async () => {
      if (o.delicada && !(await asegurar())) return;
      let r: Respuesta;
      try { r = await accion(); } catch (e) {
        // Una redirección no es un error: la termina Next.
        if (e instanceof Error && 'digest' in e && String(e.digest).startsWith('NEXT_')) throw e;
        setError(SIN_RED); return;
      }
      if (r?.error) { setError(r.error); return; }
      const aviso = r?.msg ?? r?.aviso ?? (typeof r?.ok === 'string' ? r.ok : o.aviso);
      if (aviso) toast.add({ title: aviso, type: 'success' });
      o.alTerminar?.();
    });
  }, [asegurar, toast]);
  return { correr, pendiente, error, setError };
}

export default function Formulario({ accion, campos, aviso, delicado, alTerminar, clase, id, children }: {
  accion: (previo: null, datos: FormData) => Promise<Respuesta>;
  /** Campos ocultos. */
  campos?: Record<string, string>;
  aviso?: string;
  delicado?: boolean;
  alTerminar?: () => void;
  clase?: string;
  id?: string;
  children: (pendiente: boolean) => ReactNode;
}) {
  const { correr, pendiente, error } = useAccion();
  return (
    <form
      id={id} className={clase} data-delicado={delicado ? '' : undefined}
      onSubmit={(e) => {
        e.preventDefault();
        const datos = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        correr(() => accion(null, datos), { aviso, alTerminar });
      }}
    >
      {Object.entries(campos ?? {}).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children(pendiente)}
      {error && <p className={s.error} role="alert">{error}</p>}
    </form>
  );
}

/** Un interruptor con su nombre y su consecuencia. */
export function Interruptor({ nombre, detalle, campo, encendido, inicial, alCambiar, bloqueado }: {
  nombre: string; detalle?: ReactNode; campo?: string; encendido?: boolean; inicial?: boolean; alCambiar?: (v: boolean) => void; bloqueado?: boolean;
}) {
  return (
    <label className={s.lin}>
      <div><b>{nombre}</b>{detalle && <small>{detalle}</small>}</div>
      <span className={s.sw}>
        <input
          type="checkbox" role="switch" name={campo} disabled={bloqueado}
          {...(encendido === undefined ? { defaultChecked: inicial } : { checked: encendido })}
          onChange={(e) => alCambiar?.(e.target.checked)}
        />
        <i aria-hidden />
      </span>
    </label>
  );
}
