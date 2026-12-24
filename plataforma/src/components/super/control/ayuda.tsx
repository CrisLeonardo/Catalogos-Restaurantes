'use client';

/* Ayudar a alguien a entrar: lo mismo en la ficha de su local y en la suya.
   Quien atiende primero confirma quién se lo pide; después elige una salida.
   Lo que no se puede en esa cuenta no sale: sale el porqué. */

import { useState } from 'react';
import { changeAccountEmail, markAccountVerified, resetAccountPassword, sendAccountRecoveryLink } from '@/lib/actions/accounts';
import { ponerOtroPin } from '@/lib/actions/control';
import { impedimentoDeCuentaParaCorreo, impedimentoParaEnlace } from '@/lib/account-rescue-rules';
import { PIN_LENGTH } from '@/lib/staff-pin-constants';
import Formulario, { useAccion } from './formulario';
import s from './control.module.css';

export type CuentaParaAyudar = { id: string; correo: string | null; providers: string[]; esPin: boolean; verificado: boolean };

const SIN_CONFUNDIR = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';

/** Al azar y sin letras que se confundan al dictarlas (0 y O, 1 y l). */
function alAzar(largo: number, de: string): string {
  const n = new Uint32Array(largo);
  crypto.getRandomValues(n);
  return Array.from(n, (x) => de[x % de.length]).join('');
}

function Clave({ nombre, campo, largo, numerica }: { nombre: string; campo: string; largo: number; numerica?: boolean }) {
  const [valor, setValor] = useState('');
  return (
    <div className={s.nota}>
      <label className={s.campo}>{nombre}
        <input
          name={campo} value={valor} onChange={(e) => setValor(e.target.value)} required autoComplete="off" spellCheck={false}
          {...(numerica ? { inputMode: 'numeric' as const, pattern: `\\d{${largo}}`, maxLength: largo, placeholder: `${largo} números` } : { minLength: 8, placeholder: 'Mínimo 8 letras o números' })}
        />
      </label>
      <button type="button" className={s.boton} onClick={() => setValor(alAzar(largo, numerica ? '0123456789' : SIN_CONFUNDIR))}>Generar</button>
    </div>
  );
}

function Confirmado({ de }: { de: string }) {
  return (
    <label className={s.confirmado}>
      <input type="checkbox" name="identidadConfirmada" required />
      <span>Me escribió desde {de}.</span>
    </label>
  );
}

export default function AyudaParaEntrar({ cuenta: c, telefonos, correoDisponible, restaurantId }: {
  cuenta: CuentaParaAyudar;
  /** WhatsApp registrados de sus locales: contra eso se confirma quién es. */
  telefonos: string[];
  correoDisponible: boolean;
  /** El local desde donde se le ayuda; hace falta para el PIN. */
  restaurantId?: string;
}) {
  const [abre, setAbre] = useState<'clave' | 'correo' | 'pin' | null>(null);
  const { correr, pendiente, error } = useAccion();
  const registrado = [...telefonos, ...(c.esPin || !c.correo ? [] : [c.correo])];
  const de = registrado.length ? new Intl.ListFormat('es', { type: 'disjunction' }).format(registrado) : 'un número que ya conozco';
  const noEnlace = impedimentoParaEnlace({ email: c.correo, providers: c.providers, esPin: c.esPin }, correoDisponible);
  const noCorreo = impedimentoDeCuentaParaCorreo({ email: c.correo, providers: c.providers, esPin: c.esPin });
  const google = c.providers.includes('google');
  const alternar = (x: typeof abre) => setAbre((v) => (v === x ? null : x));
  const conId = () => { const f = new FormData(); f.set('userId', c.id); return f; };

  if (c.esPin) {
    return (
      <div className={s.abierto}>
        <p><b>Confirma quién te lo pide.</b> Solo si te escribió {telefonos.length ? `desde ${telefonos[0]}` : 'el encargado del local'}.</p>
        {restaurantId ? (
          <Formulario accion={ponerOtroPin} delicado clase={s.pila} campos={{ userId: c.id, restaurantId }} alTerminar={() => setAbre(null)}>
            {(guardando) => (
              <>
                <Clave nombre="PIN nuevo" campo="pin" largo={PIN_LENGTH} numerica />
                <Confirmado de={telefonos[0] ?? 'el número del local'} />
                <div><button type="submit" className={`${s.boton} ${s.principal}`} disabled={guardando}>{guardando ? 'Guardando…' : 'Ponerle este PIN'}</button></div>
              </>
            )}
          </Formulario>
        ) : <p className={s.t3}>Entra con PIN: se cambia desde la ficha de su local.</p>}
      </div>
    );
  }

  return (
    <div className={s.abierto}>
      <p><b>Confirma quién te lo pide.</b> Solo si te escribió desde {de}. Si fue otro número, llámale al registrado.</p>
      <div className={s.opciones} data-tres="">
        {!noEnlace && c.correo && <button type="button" disabled={pendiente} onClick={() => correr(() => sendAccountRecoveryLink(null, conId()))}>Mandarle un enlace para entrar</button>}
        <button type="button" aria-pressed={abre === 'clave'} onClick={() => alternar('clave')}>Ponerle otra contraseña</button>
        {!noCorreo && <button type="button" aria-pressed={abre === 'correo'} onClick={() => alternar('correo')}>Cambiar su correo</button>}
        {!c.verificado && <button type="button" disabled={pendiente} onClick={() => correr(() => markAccountVerified(null, conId()), { delicada: true })}>Dar su correo por bueno</button>}
      </div>
      {google && <p className={`${s.t3} ${s.chico}`}>Entra con Google, así que su correo no se cambia aquí. Una contraseña le da otra forma de entrar.</p>}
      {noEnlace === 'sin-proveedor' && <p className={`${s.t3} ${s.chico}`}>No se le puede mandar un enlace: falta conectar el correo de Leogin.</p>}
      {error && <p className={s.error} role="alert">{error}</p>}
      {abre === 'clave' && (
        <Formulario accion={resetAccountPassword} delicado clase={s.pila} campos={{ userId: c.id }} aviso="Contraseña cambiada">
          {(guardando) => (
            <>
              <Clave nombre="Contraseña nueva" campo="password" largo={12} />
              <Confirmado de={de} />
              <div className={s.junta}><button type="submit" className={`${s.boton} ${s.principal}`} disabled={guardando}>{guardando ? 'Guardando…' : 'Ponerle esta contraseña'}</button><span className={`${s.t3} ${s.chico}`}>Se le pide cambiarla al entrar.</span></div>
            </>
          )}
        </Formulario>
      )}
      {abre === 'correo' && (
        <Formulario accion={changeAccountEmail} delicado clase={s.pila} campos={{ userId: c.id }} alTerminar={() => setAbre(null)}>
          {(guardando) => (
            <>
              <label className={s.campo}>Correo nuevo<input name="email" type="email" required autoComplete="off" placeholder={c.correo ?? 'nombre@correo.com'} /></label>
              <div><button type="submit" className={`${s.boton} ${s.principal}`} disabled={guardando}>{guardando ? 'Guardando…' : 'Cambiar su correo'}</button></div>
            </>
          )}
        </Formulario>
      )}
    </div>
  );
}
