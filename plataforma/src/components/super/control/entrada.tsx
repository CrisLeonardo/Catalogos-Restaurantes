'use client';

/* La puerta de Leogin Control: solo tú entras por aquí. */

import { useActionState, useEffect, useState } from 'react';
import GoogleStaffButton from '@/components/auth/google-staff-button';
import { Icon } from '@/components/icons';
import { LeoginMark, LeoginNombre } from '@/components/leogin-logo';
import { login, type AuthState } from '@/lib/actions/auth';
import s from './control.module.css';

export default function EntradaDeControl({ google, falloGoogle, recuperar }: {
  google: boolean; falloGoogle: boolean;
  /** Se cambia en el dominio público: aquí no hay más que el control. */
  recuperar: string;
}) {
  const [estado, accion, pendiente] = useActionState<AuthState, FormData>(login, null);
  const [correo, setCorreo] = useState('');
  const [ver, setVer] = useState(false);
  const entrando = !!estado && 'url' in estado;
  useEffect(() => { if (estado && 'url' in estado) window.location.assign(estado.url); }, [estado]);
  const error = estado && 'error' in estado ? estado.error : falloGoogle ? 'No se pudo entrar con Google. Prueba otra vez o usa tu correo.' : null;

  return (
    <main className={`${s.app} ${s.puerta}`}>
      <div className={s.casa}>
        <span><LeoginMark size={24} decorativa /></span>
        <span><LeoginNombre letra={18} /><small>Control</small></span>
      </div>
      <h1>Entra a tu control</h1>
      <form action={accion}>
        <label className={s.campo}>
          Correo
          <input name="email" type="email" required autoFocus autoComplete="username" value={correo} onChange={(e) => setCorreo(e.target.value)} />
        </label>
        <div className={s.campo}>
          <label htmlFor="clave">Contraseña</label>
          <span className={s.clave}>
            <input id="clave" name="password" type={ver ? 'text' : 'password'} required autoComplete="current-password" enterKeyHint="go" />
            <button type="button" aria-pressed={ver} aria-label={ver ? 'Ocultar la contraseña' : 'Ver la contraseña'} onClick={() => setVer((v) => !v)}>
              <Icon name={ver ? 'eyeOff' : 'eye'} size={18} strokeWidth={1.5} />
            </button>
          </span>
        </div>
        {error && <p className={s.error} role="alert">{error}</p>}
        <button type="submit" className={`${s.boton} ${s.principal}`} disabled={pendiente || entrando}>{pendiente || entrando ? 'Entrando…' : 'Entrar'}</button>
      </form>
      {google && <><p className={s.o}>o</p><GoogleStaffButton /></>}
      <a className={s.enlace} href={recuperar}>Olvidé mi contraseña</a>
    </main>
  );
}
