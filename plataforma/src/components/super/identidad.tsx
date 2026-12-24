'use client';

/* ============================================================
   «CONFIRMA QUE ERES TÚ», una sola vez para todo /super
   ------------------------------------------------------------
   Un formulario delicado solo lleva `data-delicado`. Aquí, antes de que
   salga, se pregunta al servidor si hace falta el código; si hace, se pide
   y se vuelve a enviar el MISMO formulario con el mismo botón.

   Se escucha en la captura, no en el burbujeo: así pasa antes que el
   onSubmit del formulario (la pregunta «¿seguro?») y antes de que React
   mande la acción. Lo que lo hace cumplir es el servidor
   (`superAdminConfirmado`); esto evita el viaje de ida y vuelta.
   ============================================================ */

import * as React from 'react';
import { useReauth } from '@/components/auth/reauth';

type Asegurar = () => Promise<boolean>;
const Contexto = React.createContext<Asegurar>(async () => true);

/** Para lo delicado que no es un formulario: `if (!(await asegurar())) return;` */
export function useIdentidad(): Asegurar {
  return React.useContext(Contexto);
}

export function ConIdentidad({ children }: { children: React.ReactNode }) {
  const { asegurar, dialog } = useReauth();

  const alEnviar = React.useCallback((e: React.FormEvent<HTMLDivElement>) => {
    const form = e.target as HTMLFormElement;
    if (!(form instanceof HTMLFormElement) || form.dataset.delicado === undefined) return;
    if (form.dataset.identidadOk === '1') {
      delete form.dataset.identidadOk;
      return;
    }
    // Ya se confirmó en esta misma pasada: es el reenvío de «¿seguro?».
    if (form.dataset.confirmed === '1') return;
    e.preventDefault();
    e.stopPropagation();
    const boton = (e.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
    void asegurar().then((ok) => {
      if (!ok || !form.isConnected) return;
      form.dataset.identidadOk = '1';
      form.requestSubmit(boton && boton.form === form ? boton : undefined);
    });
  }, [asegurar]);

  return (
    <Contexto.Provider value={asegurar}>
      <div style={{ display: 'contents' }} onSubmitCapture={alEnviar}>
        {children}
        {dialog}
      </div>
    </Contexto.Provider>
  );
}
