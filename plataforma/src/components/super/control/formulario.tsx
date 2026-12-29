'use client';

/* Un formulario del control: manda la acción, avisa si salió bien y deja el
   error junto a los campos sin borrar lo escrito.
   Con `delicado`, <ConIdentidad> pide el código antes de que salga. */

import { useCallback, useRef, useState, useTransition, type ReactNode, type Ref } from 'react';
import { useToastManager } from '@/components/ui/toast';
import { useIdentidad } from '@/components/super/identidad';
import { useFormDirty } from '@/lib/use-form-dirty';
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
  /* Un doble toque llega antes de que `pendiente` apague el botón, y varias
     hojas tienen el suyo fuera del formulario: «Crear cobro» cobraba dos
     veces. La segunda vuelta se ignora mientras la primera no termine. */
  const enCurso = useRef(false);
  const correr = useCallback((accion: () => Promise<Respuesta>, o: { aviso?: string; delicada?: boolean; alTerminar?: () => void } = {}) => {
    if (enCurso.current) return;
    enCurso.current = true;
    setError(null);
    start(async () => {
      try {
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
      } finally {
        enCurso.current = false;
      }
    });
  }, [asegurar, toast]);
  return { correr, pendiente, error, setError };
}

export default function Formulario({ accion, campos, aviso, delicado, alTerminar, clase, id, caja, children }: {
  accion: (previo: null, datos: FormData) => Promise<Respuesta>;
  /** Campos ocultos. */
  campos?: Record<string, string>;
  aviso?: string;
  delicado?: boolean;
  alTerminar?: () => void;
  clase?: string;
  id?: string;
  caja?: Ref<HTMLFormElement>;
  children: (pendiente: boolean) => ReactNode;
}) {
  const { correr, pendiente, error } = useAccion();
  return (
    <form
      ref={caja} id={id} className={clase} data-delicado={delicado ? '' : undefined}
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

/** Sale abajo mientras hay cambios. Sin `alGuardar`, envía el formulario en que está. */
export function BarraDeGuardar({ pendiente, descartar, alGuardar, children }: { pendiente: boolean; descartar: () => void; alGuardar?: () => void; children: ReactNode }) {
  return (
    <div className={s.guarda}>
      <span role="status">Sin guardar</span>
      <button type="button" className={`${s.boton} ${s.suave}`} disabled={pendiente} onClick={descartar}>Descartar</button>
      <button type={alGuardar ? 'button' : 'submit'} className={`${s.boton} ${s.principal}`} disabled={pendiente} onClick={alGuardar}>{pendiente ? 'Guardando…' : children}</button>
    </div>
  );
}

/** Un ajuste con varios campos: «Guardar» aparece cuando algo cambió. */
export function FormularioDeAjuste({ accion, guardar, delicado, children }: {
  accion: (previo: null, datos: FormData) => Promise<Respuesta>; guardar: string; delicado?: boolean; children: ReactNode;
}) {
  const { ref, dirty, markSaved } = useFormDirty();
  return (
    <Formulario accion={accion} delicado={delicado} alTerminar={markSaved} caja={ref}>
      {(pendiente) => (
        <>
          {children}
          {dirty && (
            <BarraDeGuardar pendiente={pendiente} descartar={() => { ref.current?.reset(); markSaved(); }}>{guardar}</BarraDeGuardar>
          )}
        </>
      )}
    </Formulario>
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
