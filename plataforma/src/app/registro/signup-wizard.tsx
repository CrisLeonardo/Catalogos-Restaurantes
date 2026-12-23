'use client';

import { useActionState, useEffect, useState, type KeyboardEvent } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import GoogleStaffButton from '@/components/auth/google-staff-button';
import GoogleG from '@/components/auth/google-g';
import { signupAccount, type SignupState } from '@/lib/actions/signup';
import type { PlanPricing } from '@/lib/plans';
import { Stepper, enfocarCampo } from '@/components/signup/wizard-ui';
import { enlaceDeAlta, type IntencionAlta } from '@/lib/alta';
import { contactoHref } from '@/lib/contacto';
import a from '@/components/auth/auth.module.css';

const PLAN_NOMBRE_ALTA: Record<IntencionAlta['plan'], string> = {
  BASICO: 'Gratis', EN_LINEA: 'Emprendedor', ESTANDAR: 'Estándar', PREMIUM: 'Premium',
};

const empty: SignupState = null;
const DRAFT_KEY = 'leogin_signup_draft';
type Draft = { fullName: string };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface FuerzaClave {
  nivel: 1 | 2 | 3 | 4;
  etiqueta: string;
  consejo: string | null;
}

function evaluarContrasena(pwd: string): FuerzaClave {
  if (pwd.length < 8) {
    const faltan = 8 - pwd.length;
    return {
      nivel: 1,
      etiqueta: 'Muy corta',
      consejo: `Te ${faltan === 1 ? 'falta 1 carácter' : `faltan ${faltan} caracteres`}`,
    };
  }
  let puntos = 1;
  if (pwd.length >= 12) puntos += 1;
  if (/[a-zA-Z]/.test(pwd) && /\d/.test(pwd)) puntos += 1;
  if ((/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) || /[^a-zA-Z0-9]/.test(pwd)) puntos += 1;

  if (puntos <= 1) return { nivel: 2, etiqueta: 'Aceptable', consejo: 'Combina letras y números para fortalecerla' };
  if (puntos === 2) return { nivel: 2, etiqueta: 'Aceptable', consejo: 'Puedes agregar mayúsculas o un símbolo' };
  if (puntos === 3) return { nivel: 3, etiqueta: 'Buena', consejo: null };
  return { nivel: 4, etiqueta: 'Fuerte', consejo: null };
}

type Campos = 'nombre' | 'correo' | 'clave' | 'clave2';

export default function SignupWizard({
  pricing,
  googleEnabled = false,
  googleAccount = null,
  existingAccount = null,
  authError = false,
  intencion = null,
  precioIntencion = null,
}: {
  intencion?: IntencionAlta | null;
  precioIntencion?: string | null;
  pricing?: PlanPricing;
  googleEnabled?: boolean;
  googleAccount?: { email: string; fullName: string | null } | null;
  existingAccount?: { email: string; restaurantName: string | null; panelUrl: string | null } | null;
  authError?: boolean;
}) {
  const [state, formAction, isPending] = useActionState(signupAccount, empty);
  const trialDays = pricing?.trialDays ?? 0;

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showPassword2, setShowPassword2] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const [tocado, setTocado] = useState<Record<Campos, boolean>>({
    nombre: false,
    correo: false,
    clave: false,
    clave2: false,
  });

  const googleEmail = googleAccount?.email ?? null;
  const googleName = googleAccount?.fullName ?? null;
  const withGoogle = !!googleEmail;

  // Recuperar borrador al volver de Google (éxito o cancelación).
  useEffect(() => {
    let draft: Draft | null = null;
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY);
      if (raw) {
        draft = JSON.parse(raw) as Draft;
        sessionStorage.removeItem(DRAFT_KEY);
      }
    } catch {
      /* sessionStorage bloqueado o corrupto */
    }
    if (draft) {
      setFullName(draft.fullName || googleName || '');
    } else if (googleEmail) {
      setFullName((prev) => prev || googleName || '');
    }
  }, [googleEmail, googleName]);

  function saveDraft() {
    try {
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ fullName } satisfies Draft));
    } catch {
      /* sin sessionStorage el alta sigue igual */
    }
  }

  function revisarMayusculas(e: KeyboardEvent<HTMLInputElement>) {
    if (typeof e.getModifierState === 'function') {
      setCapsLock(e.getModifierState('CapsLock'));
    }
  }

  const marcarTocado = (campo: Campos) => setTocado((prev) => (prev[campo] ? prev : { ...prev, [campo]: true }));

  // Validación reactiva solo para campos que el usuario ya tocó o tras enviar.
  const errNombre = tocado.nombre && fullName.trim().length < 2
    ? 'Escribe tu nombre completo.'
    : null;
  const errCorreo = !withGoogle && tocado.correo && !EMAIL_RE.test(email.trim())
    ? 'Escribe un correo válido, por ejemplo tu@correo.com.'
    : null;
  const errClave = !withGoogle && tocado.clave && password.length < 8
    ? 'La contraseña debe tener al menos 8 caracteres.'
    : null;
  const errClave2 = !withGoogle && tocado.clave2
    ? !password2
      ? 'Repite tu contraseña para confirmarla.'
      : password2 !== password
        ? 'Las contraseñas no coinciden.'
        : null
    : null;

  const clavesCoinciden = !withGoogle && password.length >= 8 && password2.length > 0 && password === password2;
  const fuerza = password.length > 0 ? evaluarContrasena(password) : null;

  function validar(e: React.FormEvent<HTMLFormElement>) {
    setTocado({ nombre: true, correo: true, clave: true, clave2: true });

    const falloNombre = fullName.trim().length < 2;
    const falloCorreo = !withGoogle && !EMAIL_RE.test(email.trim());
    const falloClave = !withGoogle && password.length < 8;
    const falloClave2 = !withGoogle && (!password2 || password2 !== password);

    const selector = falloNombre
      ? '#signup-name'
      : falloCorreo
        ? '#signup-email'
        : falloClave
          ? '#signup-password'
          : falloClave2
            ? '#signup-password2'
            : null;

    if (selector) {
      e.preventDefault();
      enfocarCampo(e.currentTarget, selector);
    }
  }

  return (
    <div className={a.tarjeta}>
      <div className={a.cabForm}>
        <h1 className={a.titulo}>Crea tu cuenta</h1>
        <p className={a.bajada}>
          {withGoogle
            ? 'Confirma tu nombre para empezar a armar tu restaurante.'
            : 'Empieza gratis en menos de dos minutos.'}
        </p>
      </div>

      <div style={{ marginBottom: 18 }}>
        <Stepper steps={['Tu cuenta', 'Tu negocio', 'Qué vendes', 'Tu carta']} step={0} />
      </div>

      <form action={formAction} onSubmit={validar} noValidate className={a.form}>
        {withGoogle && (
          <>
            <input type="hidden" name="email" value="" />
            <input type="hidden" name="password" value="" />
            <input type="hidden" name="password2" value="" />
          </>
        )}
        <input type="hidden" name="terms" value="on" />
        <input type="hidden" name="auth_provider" value={withGoogle ? 'google' : 'password'} />
        {intencion && (
          <>
            <input type="hidden" name="alta_plan" value={intencion.plan} />
            <input type="hidden" name="alta_caso" value={intencion.caso} />
          </>
        )}

        {intencion && (
          <p className="alta-plan-elegido">
            <span aria-hidden className="alta-plan-punto" />
            <span>
              {intencion.plan !== 'BASICO' && trialDays > 0 ? (
                <>
                  Plan elegido: <strong>{PLAN_NOMBRE_ALTA[intencion.plan]}</strong>.
                  {' '}{trialDays} días gratis, sin tarjeta; después {precioIntencion}.{' '}
                </>
              ) : (
                <>
                  Plan elegido: <strong>{PLAN_NOMBRE_ALTA[intencion.plan]} · {precioIntencion}</strong>.
                  {' '}Lo confirmas antes de crear tu restaurante.{' '}
                </>
              )}
              <Link href="/planes" className={a.enlaceChico}>Cambiar plan</Link>
            </span>
          </p>
        )}

        {existingAccount && !withGoogle && (
          <div className={a.bannerInfo}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700, color: 'var(--u-text)' }}>
              <Icon name="user" size={15} style={{ color: 'var(--brand-accent-ink)', flexShrink: 0 }} />
              <span>Ya tienes sesión iniciada como {existingAccount.email}</span>
            </div>
            <p className={a.ayuda}>
              {existingAccount.restaurantName
                ? `Esa cuenta administra ${existingAccount.restaurantName}. `
                : ''}
              Con la misma cuenta puedes abrir todos los restaurantes que quieras.{' '}
              <a href={enlaceDeAlta(intencion, '/mi-cuenta/nuevo')} className={a.enlaceChico}>
                Crear un restaurante
              </a>
              {existingAccount.panelUrl && (
                <>
                  {' · '}
                  <a href={existingAccount.panelUrl} className={a.enlaceChico}>
                    Ir a mi panel
                  </a>
                </>
              )}
            </p>
          </div>
        )}

        {authError && !state?.error && !withGoogle && (
          <p className={a.alertaCaja} role="alert">
            <Icon name="alertCircle" size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>No se completó el acceso con Google. Puedes intentarlo otra vez o seguir con tu correo — lo que ya llenaste sigue aquí.</span>
          </p>
        )}

        {state?.error && (
          <p className={a.alertaCaja} role="alert">
            <Icon name="alertCircle" size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{state.error}</span>
          </p>
        )}

        {withGoogle ? (
          <div className={a.bannerGoogle}>
            <GoogleG size={22} />
            <div style={{ minWidth: 0, flex: 1 }}>
              <div className={a.ayuda}>Entrarás con tu cuenta de Google</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--u-text)', wordBreak: 'break-all' }}>
                {googleEmail}
              </div>
            </div>
            <span className="chip chip-ok" style={{ flexShrink: 0 }}>
              <Icon name="check" size={12} /> Lista
            </span>
          </div>
        ) : googleEnabled ? (
          <div>
            <GoogleStaffButton
              intent="signup"
              label="Registrarme con Google"
              next={enlaceDeAlta(intencion)}
              onBeforeRedirect={saveDraft}
            />
            <div className={a.divisor}>o crea tu cuenta con tu correo</div>
          </div>
        ) : null}

        {/* ── Nombre ──────────────────────────────────────────── */}
        <div className={a.grupoCampo}>
          <label htmlFor="signup-name" className={a.etiqueta}>Tu nombre</label>
          <input
            id="signup-name"
            name="full_name"
            type="text"
            required
            autoComplete="name"
            enterKeyHint={withGoogle ? 'done' : 'next'}
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            onBlur={() => marcarTocado('nombre')}
            aria-invalid={errNombre ? true : undefined}
            aria-describedby={errNombre ? 'signup-name-err' : undefined}
            placeholder="Ej. María López"
            className="adm-field adm-field-lg"
          />
          {errNombre && (
            <p id="signup-name-err" role="alert" className={a.errorCampo}>
              <Icon name="alertCircle" size={15} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{errNombre}</span>
            </p>
          )}
        </div>

        {/* ── Correo ──────────────────────────────────────────── */}
        {!withGoogle && (
          <div className={a.grupoCampo}>
            <label htmlFor="signup-email" className={a.etiqueta}>Correo electrónico</label>
            <input
              id="signup-email"
              name="email"
              type="email"
              required
              autoComplete="username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              enterKeyHint="next"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => marcarTocado('correo')}
              aria-invalid={errCorreo ? true : undefined}
              aria-describedby={errCorreo ? 'signup-email-err signup-email-hint' : 'signup-email-hint'}
              placeholder="tu@correo.com"
              className="adm-field adm-field-lg"
            />
            {errCorreo && (
              <p id="signup-email-err" role="alert" className={a.errorCampo}>
                <Icon name="alertCircle" size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{errCorreo}</span>
              </p>
            )}
            <p id="signup-email-hint" className={a.ayuda}>
              Con este correo entrarás a tu panel y recuperarás tu contraseña si se te olvida.
            </p>
          </div>
        )}

        {/* ── Contraseña ──────────────────────────────────────── */}
        {!withGoogle && (
          <div className={a.grupoCampo}>
            <label htmlFor="signup-password" className={a.etiqueta}>Contraseña</label>
            <div className={a.claveWrap}>
              <input
                id="signup-password"
                name="password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                enterKeyHint="next"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onBlur={() => { marcarTocado('clave'); setCapsLock(false); }}
                onKeyDown={revisarMayusculas}
                onKeyUp={revisarMayusculas}
                aria-invalid={errClave ? true : undefined}
                aria-describedby={errClave ? 'signup-password-err signup-password-hint' : 'signup-password-hint'}
                placeholder="Mínimo 8 caracteres"
                className={`adm-field adm-field-lg ${a.claveInput}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'Ocultar la contraseña' : 'Ver la contraseña'}
                aria-pressed={showPassword}
                className={a.ojoBtn}
              >
                <Icon name={showPassword ? 'eyeOff' : 'eye'} size={18} />
              </button>
            </div>

            {fuerza ? (
              <div id="signup-password-hint" className={a.fuerza} aria-live="polite">
                <div className={a.fuerzaBarras} data-nivel={fuerza.nivel} aria-hidden>
                  <span /><span /><span /><span />
                </div>
                <div className={a.fuerzaMeta}>
                  {password.length >= 8 ? (
                    <span className={a.reqOk}>
                      <Icon name="check" size={13} />
                      Al menos 8 caracteres
                    </span>
                  ) : (
                    <span>{fuerza.consejo}</span>
                  )}
                  <b data-nivel={fuerza.nivel}>{fuerza.etiqueta}</b>
                </div>
                {password.length >= 8 && fuerza.consejo && (
                  <span className={a.ayuda}>{fuerza.consejo}</span>
                )}
              </div>
            ) : (
              <p id="signup-password-hint" className={a.ayuda}>
                Usa al menos 8 caracteres.
              </p>
            )}

            {errClave && (
              <p id="signup-password-err" role="alert" className={a.errorCampo}>
                <Icon name="alertCircle" size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{errClave}</span>
              </p>
            )}
          </div>
        )}

        {/* ── Repetir contraseña ──────────────────────────────── */}
        {!withGoogle && (
          <div className={a.grupoCampo}>
            <label htmlFor="signup-password2" className={a.etiqueta}>Repite tu contraseña</label>
            <div className={a.claveWrap}>
              <input
                id="signup-password2"
                name="password2"
                type={showPassword2 ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                enterKeyHint="done"
                value={password2}
                onChange={(e) => setPassword2(e.target.value)}
                onBlur={() => { marcarTocado('clave2'); setCapsLock(false); }}
                onKeyDown={revisarMayusculas}
                onKeyUp={revisarMayusculas}
                aria-invalid={errClave2 ? true : undefined}
                aria-describedby={errClave2 ? 'signup-password2-err' : clavesCoinciden ? 'signup-password2-ok' : undefined}
                placeholder="Vuelve a escribir tu contraseña"
                className={`adm-field adm-field-lg ${a.claveInput}`}
              />
              <button
                type="button"
                onClick={() => setShowPassword2((v) => !v)}
                aria-label={showPassword2 ? 'Ocultar la confirmación de contraseña' : 'Ver la confirmación de contraseña'}
                aria-pressed={showPassword2}
                className={a.ojoBtn}
              >
                <Icon name={showPassword2 ? 'eyeOff' : 'eye'} size={18} />
              </button>
            </div>

            {capsLock && (
              <span className={a.capsAviso} role="status">
                <Icon name="alertCircle" size={14} />
                Bloq Mayús activado
              </span>
            )}

            {errClave2 ? (
              <p id="signup-password2-err" role="alert" className={a.errorCampo}>
                <Icon name="alertCircle" size={15} style={{ flexShrink: 0, marginTop: 2 }} />
                <span>{errClave2}</span>
              </p>
            ) : clavesCoinciden ? (
              <p id="signup-password2-ok" className={a.okCampo}>
                <Icon name="checkCircle" size={14} />
                <span>Las contraseñas coinciden</span>
              </p>
            ) : null}
          </div>
        )}

        <p className={a.terminos}>
          Al crear tu cuenta aceptas los{' '}
          <Link href="/terminos" target="_blank">términos del servicio</Link>
          {' '}y la{' '}
          <Link href="/privacidad" target="_blank">política de privacidad</Link>
          {' '}de Leogin.
        </p>

        <button type="submit" disabled={isPending} className={a.submit}>
          {isPending && <span className={a.spinner} aria-hidden />}
          {isPending ? 'Creando tu cuenta…' : 'Crear mi cuenta'}
        </button>

        <p className={a.pieForm}>
          ¿Ya tienes cuenta?{' '}
          <Link href="/login">Inicia sesión</Link>
        </p>
        <p className={a.pieForm}>
          ¿Necesitas ayuda?{' '}
          <a href={contactoHref('Hola, estoy en el registro de Leogin y necesito ayuda para crear mi cuenta')} target="_blank" rel="noopener noreferrer">
            Escríbenos por WhatsApp
          </a>
        </p>
      </form>
    </div>
  );
}
