'use client';

/* Los mandos de Seguridad. Todos piden el código otra vez. */

import { useState } from 'react';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { cerrarSesiones, confirmarOtroTelefono, empezarOtroTelefono, quitarControl, quitarTelefono } from '@/lib/actions/control-seguridad';
import Copiar from './copiar';
import Formulario, { useAccion, type Respuesta } from './formulario';
import Pregunta from './pregunta';
import s from './control.module.css';

export function OtroTelefono() {
  const [listo, setListo] = useState<{ factorId: string; qr: string; secreto: string } | null>(null);
  const { correr, pendiente, error } = useAccion();
  const cerrar = () => setListo(null);
  const empezar = () => correr(async (): Promise<Respuesta> => {
    const r = await empezarOtroTelefono();
    if ('error' in r) return r;
    setListo(r);
  }, { delicada: true });

  return (
    <>
      <button type="button" className={`${s.boton} ${s.principal}`} disabled={pendiente} onClick={empezar}>{pendiente ? 'Preparando…' : 'Agregar'}</button>
      {error && <p className={`${s.error} ${s.entero}`} role="alert">{error}</p>}
      {listo && (
        <HojaOperativa
          className={s.hoja} label="Agregar otro teléfono" onClose={cerrar} resumen="Los dos quedan sirviendo para entrar"
          footer={<button type="submit" form="otro-telefono" className={`${s.boton} ${s.principal}`}>Agregar teléfono</button>}
        >
          <p className={s.t2}>En el teléfono nuevo abre Google Authenticator, o la app de códigos que uses, y escanea esto.</p>
          {/* eslint-disable-next-line @next/next/no-img-element -- data: URI de Supabase, nada que optimizar */}
          <img className={s.qr} src={listo.qr} alt="Código QR para la app de códigos" />
          <div className={s.campo}>
            ¿No puedes escanear? Escribe esta clave
            <Copiar texto={listo.secreto} />
          </div>
          <Formulario id="otro-telefono" accion={confirmarOtroTelefono} campos={{ factorId: listo.factorId }} delicado alTerminar={cerrar}>
            {() => (
              <label className={s.campo}>
                Código que muestra el teléfono nuevo
                <input name="codigo" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required placeholder="6 cifras" />
              </label>
            )}
          </Formulario>
        </HojaOperativa>
      )}
    </>
  );
}

/** Un botón que pregunta antes, con lo que va a pasar. */
function ConPregunta({ boton, titulo, texto, si, accion, peligro }: {
  boton: string; titulo: string; texto: string; si: string; accion: () => Promise<Respuesta>; peligro?: boolean;
}) {
  const [pregunta, setPregunta] = useState(false);
  const { correr, pendiente, error } = useAccion();
  return (
    <>
      <button type="button" className={s.boton} disabled={pendiente} onClick={() => setPregunta(true)}>{boton}</button>
      {error && <p className={`${s.error} ${s.entero}`} role="alert">{error}</p>}
      {pregunta && (
        <Pregunta titulo={titulo} texto={texto} alCerrar={() => setPregunta(false)} si={
          <button type="button" className={`${s.boton} ${peligro ? s.peligro : s.principal}`} onClick={() => { setPregunta(false); correr(accion, { delicada: true }); }}>{si}</button>
        } />
      )}
    </>
  );
}

export function QuitarControl({ cuenta, correo }: { cuenta: string; correo: string }) {
  return (
    <ConPregunta
      boton="Quitarle el control" titulo="¿Quitarle el control de Leogin?" si="Quitarle el control" peligro
      texto={`${correo} deja de entrar aquí y se cierran sus sesiones. Su cuenta no se borra.`}
      accion={() => quitarControl(cuenta)}
    />
  );
}

export function QuitarTelefono({ id, nombre }: { id: string; nombre: string }) {
  return (
    <ConPregunta
      boton="Quitar" titulo={`¿Quitar ${nombre}?`} si="Quitar" peligro
      texto="Su código deja de servir para entrar. Te quedas con el otro." accion={() => quitarTelefono(id)}
    />
  );
}

export function CerrarLasDemas({ ids }: { ids: string[] }) {
  return (
    <ConPregunta
      boton="Cerrar las demás" titulo={`¿Cerrar las otras ${ids.length}?`} si="Cerrar las demás"
      texto="Solo queda abierta la de este aparato. En los demás hay que volver a entrar." accion={() => cerrarSesiones(ids)}
    />
  );
}

export function CerrarSesion({ id }: { id: string }) {
  const { correr, pendiente, error } = useAccion();
  return (
    <>
      <button type="button" className={s.boton} disabled={pendiente} onClick={() => correr(() => cerrarSesiones([id]), { delicada: true })}>{pendiente ? 'Cerrando…' : 'Cerrar'}</button>
      {error && <p className={`${s.error} ${s.entero}`} role="alert">{error}</p>}
    </>
  );
}
