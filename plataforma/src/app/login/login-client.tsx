'use client';

import { useActionState, useEffect, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { getDeviceId } from '@/lib/device-id';
import { LeoginMark } from '@/components/leogin-logo';
import { Icon } from '@/components/icons';
import { login, logout, type AuthState } from '@/lib/actions/auth';
import type { ResumeSession } from '@/lib/auth/resume';
import type { PersonaDelTelefono } from '@/lib/auth/mi-telefono';
import StaffPinLogin from '@/components/admin/staff-pin-login';
import type { PinStaffMember } from '@/lib/actions/staff-pin';
import GoogleStaffButton from '@/components/auth/google-staff-button';
import { AuthShell, type AuthHighlight } from '@/components/auth/auth-shell';
import a from '@/components/auth/auth.module.css';
import s from './login.module.css';

const emptyState: AuthState = null;

const LOGIN_HIGHLIGHTS: AuthHighlight[] = [
  { icon: 'list', text: 'Pedidos del QR, meseros y WhatsApp ordenados en vivo' },
  { icon: 'monitor', text: 'Pantalla de cocina y caja que cuadra al cerrar el turno' },
  { icon: 'key', text: 'Entra con tu correo, con Google o con el usuario de tu local' },
];

interface Props {
  restaurantName: string | null;
  restaurantId?: string | null;
  logoUrl: string | null;
  slug: string | null;
  /** Sesión de personal ya viva en este dominio → "Continuar como {nombre}". */
  resume?: ResumeSession | null;
  /** Hub local (Fase 2 offline) — fallback si el PIN falla por conectividad. */
  hubUrl?: string | null;
  hubToken?: string | null;
  /** ¿Mostrar "Continuar con Google"? (NEXT_PUBLIC_GOOGLE_AUTH_ENABLED). */
  googleEnabled?: boolean;
  /** Volvimos de Google con un fallo — se avisa en vez de dejar la pantalla muda. */
  authError?: boolean;
  /** ¿Puede este aparato usar el PIN? (candado de dispositivos, migración 112). */
  pinAllowed?: boolean;
  /** Quienes entran con PIN: si hay alguien, la pantalla abre en sus nombres. */
  gente?: PinStaffMember[];
  /** A quién señala el enlace que abrió: solo se le pide el PIN. */
  persona?: PersonaDelTelefono | null;
  /** Abrió el enlace que le mandó el dueño, aunque ya no se reconozca de quién es. */
  conEnlace?: boolean;
  next?: string | null;
  /** El enlace ya dice con qué usuario se entra: solo falta la contraseña. */
  usuarioInicial?: string | null;
}

export default function LoginClient({
  restaurantName,
  restaurantId,
  logoUrl,
  slug,
  resume,
  hubUrl,
  hubToken,
  googleEnabled,
  authError,
  pinAllowed = true,
  gente = [],
  persona = null,
  conEnlace = false,
  next,
  usuarioInicial = null,
}: Props) {
  const openInPin = !!restaurantId && pinAllowed && !usuarioInicial
    && (!!persona || conEnlace || (gente.length > 0 && !(resume && resume.lowPrivilege)));
  const [mode, setMode] = useState<'password' | 'pin'>(openInPin ? 'pin' : 'password');
  // «Hola, Carlos» y su PIN, sin nada más que elegir, hasta que diga que no es.
  const [soyYo, setSoyYo] = useState(!!persona);
  const [state, formAction, isPending] = useActionState(login, emptyState);
  // Controlado a propósito: React 19 vacía los campos no controlados tras
  // cada envío, y quien se equivoca de contraseña tenía que volver a
  // escribir su correo. La contraseña sí se borra.
  const [credencial, setCredencial] = useState(usuarioInicial ?? '');
  const [verClave, setVerClave] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  const entrando = !!state && 'url' in state;
  useEffect(() => {
    if (state && 'url' in state) window.location.assign(state.url);
  }, [state]);

  // Asegura que este navegador tenga su id de aparato y su cookie espejo.
  useEffect(() => { getDeviceId(); }, []);

  const hasTenant = !!restaurantName;
  const conSelector = !!restaurantId && pinAllowed && !soyYo;
  const errorDeAcceso = state && 'error' in state ? state.error : null;

  useEffect(() => {
    if (!errorDeAcceso) return;
    const campo = document.getElementById('email') as HTMLInputElement | null;
    campo?.focus();
    campo?.select();
  }, [errorDeAcceso, state]);

  function moverSelector(e: KeyboardEvent<HTMLDivElement>) {
    if (!['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault();
    const siguiente = mode === 'pin' ? 'password' : 'pin';
    const grupo = e.currentTarget;
    setMode(siguiente);
    requestAnimationFrame(() => {
      grupo.querySelector<HTMLButtonElement>(`[data-modo="${siguiente}"]`)?.focus();
    });
  }

  function revisarMayusculas(e: KeyboardEvent<HTMLInputElement>) {
    if (typeof e.getModifierState === 'function') {
      setCapsLock(e.getModifierState('CapsLock'));
    }
  }

  const google = googleEnabled ? <GoogleStaffButton next={next ?? undefined} /> : null;

  const bloqueResume = resume ? (
    <section className={s.resumeCard} aria-label="Sesión iniciada">
      <div className={s.resumePerfil}>
        <span className={s.resumeAvatar} aria-hidden>
          {resume.name.trim().charAt(0).toUpperCase() || 'L'}
        </span>
        <div className={s.resumeTexto}>
          <p className={s.resumeNombre}>{resume.name}</p>
          <p className={s.resumeNota}>Ya tienes una sesión abierta en este navegador</p>
        </div>
      </div>
      <a href={next ?? resume.url} className={`press ${s.resumeContinuar}`}>
        Continuar como {resume.name}
      </a>
      <form action={logout} className={s.resumeSalirForm}>
        <button type="submit" className={s.resumeSalir}>
          No soy yo · cerrar esta sesión
        </button>
      </form>
    </section>
  ) : null;

  const tarjetaFormulario = (
    <div className={a.tarjeta}>
      {!hasTenant && (
        <div className={a.cabForm}>
          <h1 className={a.titulo}>Inicia sesión</h1>
          <p className={a.bajada}>Entra al panel de tu restaurante o a tu cuenta de Leogin.</p>
        </div>
      )}

      {authError && (
        <p className={a.alertaCaja} role="alert" style={{ marginBottom: 16 }}>
          <Icon name="alertCircle" size={16} style={{ flexShrink: 0, marginTop: 2 }} />
          <span>No pudimos completar el acceso con Google. Inténtalo otra vez o entra con tu correo.</span>
        </p>
      )}

      {google && !hasTenant && (
        <div className={s.googleArriba}>
          {google}
          <div className={a.divisor}>o entra con tu correo</div>
        </div>
      )}

      <form action={formAction} className={a.form}>
        {next && <input type="hidden" name="next" value={next} />}

        {errorDeAcceso && (
          <p className={a.alertaCaja} role="alert">
            <Icon name="alertCircle" size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{errorDeAcceso}</span>
          </p>
        )}

        <div className={a.grupoCampo}>
          <label htmlFor="email" className={a.etiqueta}>
            Correo o usuario
          </label>
          <input
            id="email"
            name="email"
            type="text"
            inputMode="email"
            required
            autoComplete="username"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            autoFocus={!openInPin && !usuarioInicial}
            aria-invalid={errorDeAcceso ? true : undefined}
            aria-describedby="ayuda-usuario"
            value={credencial}
            onChange={(e) => setCredencial(e.target.value)}
            placeholder={slug ? 'tu@correo.com o carlos' : 'tu@correo.com'}
            className="adm-field adm-field-lg"
          />
          {slug ? (
            <p id="ayuda-usuario" className={a.ayuda}>
              ¿Te dieron un usuario? Escríbelo tal cual, por ejemplo <strong>carlos</strong>.
            </p>
          ) : (
            <details id="ayuda-usuario" className={a.equipoDet}>
              <summary>¿Eres parte del equipo de un restaurante?</summary>
              <p className={a.ayuda}>
                Escribe el usuario que te dio el dueño seguido de <strong>@</strong> y la dirección del local,
                por ejemplo <strong>carlos@rincon502</strong>.
              </p>
            </details>
          )}
        </div>

        <div className={a.grupoCampo}>
          <div className={a.filaEtiqueta}>
            <label htmlFor="password" className={a.etiqueta}>Contraseña</label>
            <a href="/admin/recuperar" className={a.enlaceChico}>¿Olvidaste tu contraseña?</a>
          </div>
          <div className={a.claveWrap}>
            <input
              id="password"
              name="password"
              type={verClave ? 'text' : 'password'}
              required
              autoComplete="current-password"
              autoFocus={!!usuarioInicial}
              enterKeyHint="done"
              aria-invalid={errorDeAcceso ? true : undefined}
              onKeyDown={revisarMayusculas}
              onKeyUp={revisarMayusculas}
              onBlur={() => setCapsLock(false)}
              placeholder="Tu contraseña"
              className={`adm-field adm-field-lg ${a.claveInput}`}
            />
            <button
              type="button"
              onClick={() => setVerClave((v) => !v)}
              aria-label={verClave ? 'Ocultar la contraseña' : 'Ver la contraseña'}
              aria-pressed={verClave}
              className={a.ojoBtn}
            >
              <Icon name={verClave ? 'eyeOff' : 'eye'} size={18} />
            </button>
          </div>
          {capsLock && (
            <span className={a.capsAviso} role="status">
              <Icon name="alertCircle" size={14} />
              Bloq Mayús activado
            </span>
          )}
        </div>

        <button type="submit" disabled={isPending || entrando} className={a.submit}>
          {(isPending || entrando) && <span className={a.spinner} aria-hidden />}
          {isPending || entrando ? 'Entrando…' : 'Entrar'}
        </button>

        {!slug && (
          <p className={a.pieForm}>
            ¿Aún no tienes cuenta?{' '}
            <Link href="/registro">Crea tu restaurante gratis</Link>
          </p>
        )}
      </form>

      {google && hasTenant && (
        <div className={s.googleAbajo}>
          <div className={a.divisor}>o</div>
          {google}
        </div>
      )}
    </div>
  );

  const cuerpoAcceso = (
    <>
      {bloqueResume}

      {conSelector && (
        <div className={s.selector} role="radiogroup" aria-label="Cómo entras" onKeyDown={moverSelector}>
          <button
            type="button" role="radio" data-modo="password"
            aria-checked={mode === 'password'} tabIndex={mode === 'password' ? 0 : -1}
            onClick={() => setMode('password')}
          >
            <Icon name="mail" size={16} /> Correo o usuario
          </button>
          <button
            type="button" role="radio" data-modo="pin"
            aria-checked={mode === 'pin'} tabIndex={mode === 'pin' ? 0 : -1}
            onClick={() => setMode('pin')}
          >
            <Icon name="key" size={16} /> Con PIN
          </button>
        </div>
      )}

      {mode === 'pin' && restaurantId ? (
        <StaffPinLogin
          restaurantId={restaurantId}
          hubUrl={hubUrl ?? null}
          hubToken={hubToken ?? null}
          gente={gente}
          persona={persona}
          onOtraPersona={() => setSoyYo(false)}
        />
      ) : (
        tarjetaFormulario
      )}

      {restaurantId && mode === 'password' && !pinAllowed && (
        <div className={s.sinPin}>
          <Icon name="key" size={17} className={s.sinPinIcono} />
          <span className={s.sinPinCuerpo}>
            <span className={s.sinPinTitulo}>El PIN solo funciona en los aparatos del local</span>
            <span className={s.sinPinTexto}>
              Desde aquí entra con tu correo. Si este es un aparato del restaurante,
              pídele al dueño que lo autorice en Personal → Dispositivos.
            </span>
          </span>
        </div>
      )}
    </>
  );

  // En el subdominio de un restaurante (Operar): pantalla enfocada y rápida para el equipo.
  if (hasTenant) {
    return (
      <main id="contenido" tabIndex={-1} className={s.paginaLocal}>
        <div className={`anim-fade-up ${s.columnaLocal}`}>
          <div className={s.local}>
            {logoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={slug ? `/api/icon/${slug}` : logoUrl}
                alt=""
                width={44}
                height={44}
                className={s.localLogo}
              />
            ) : (
              <LeoginMark size={40} />
            )}
            <div className={s.localInfo}>
              <h1 className={s.tituloLocal}>{restaurantName}</h1>
              <p className={s.bajadaLocal}>Entra a trabajar</p>
            </div>
          </div>

          {cuerpoAcceso}

          <p className={s.pieLocal}>Acceso seguro con Leogin</p>
        </div>
      </main>
    );
  }

  // En leogin.com / dominio raíz: experiencia completa de marca compartida con /registro.
  return (
    <AuthShell
      eyebrow="Panel de Leogin"
      headline="Tu restaurante, bajo control."
      description="Entra a ver tus pedidos, actualizar tu carta con QR o revisar cómo va el día desde cualquier dispositivo."
      highlights={LOGIN_HIGHLIGHTS}
      footnote={
        <>
          <strong>¿Administras varios locales?</strong> Con una sola cuenta de dueño entras a todos tus restaurantes desde Mi cuenta.
        </>
      }
      switchPrompt="¿Aún no tienes cuenta?"
      switchLabel="Crear cuenta"
      switchHref="/registro"
    >
      {cuerpoAcceso}
    </AuthShell>
  );
}
