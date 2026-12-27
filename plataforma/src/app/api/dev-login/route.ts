/* ============================================================
   ENTRAR AL PANEL EN LOCAL, SIN CONTRASEÑA
   ------------------------------------------------------------
   Herramienta de DESARROLLO. Abre una sesión real de Supabase para
   un usuario de prueba por el mismo camino que el login por PIN
   (`lib/actions/staff-pin.ts`): `auth.admin.generateLink` +
   `verifyOtp`. No hay contraseñas de por medio en ningún momento.

   Existe porque revisar el panel en local obligaba a teclear una
   contraseña en el formulario de acceso una y otra vez, y porque las
   credenciales de prueba de GUIA_ENTORNO_LOCAL.md son fixtures, no
   secretos: escribirlas a mano no protege nada y se pierde tiempo.

   ── DOS CANDADOS, Y LOS DOS TIENEN QUE ESTAR ABIERTOS ──────────

     1. `DEV_LOGIN=1` en el entorno. No es `NEXT_PUBLIC_`: no viaja al
        navegador y no se puede encender desde fuera.

     2. El Supabase configurado tiene que ser LOCAL (127.0.0.1,
        localhost o ::1). Este es el candado que de verdad importa: si
        la bandera se colara en un despliegue real, la ruta seguiría
        negándose, porque ahí `NEXT_PUBLIC_SUPABASE_URL` apunta a la
        nube. Una bandera se enciende por error; un host no.

   Con cualquiera de los dos cerrado responde 404 —no 403— para que la
   ruta no exista siquiera como pista.

   Uso:
     /api/dev-login                       → dueño de prueba, a /admin
     /api/dev-login?email=otro@test       → otro usuario
     /api/dev-login?next=/admin/caja      → a dónde ir después
     /api/dev-login?cuenta=1&email=x@test → sesión de la CUENTA LEOGIN
                                            (billetera), a /billetera
     /api/dev-login?email=super-demo@local.test&next=/super
                                          → superadmin de prueba, con
                                            el segundo factor hecho solo

   ── EL SEGUNDO FACTOR, SIN TECLEAR CÓDIGO ──────────────────────
   El superadmin entra con app autenticadora (migración 137) y en local
   no hay celular que dé el código. Si la cuenta lo exige, esta ruta le
   inscribe una app «dev-login» con un secreto nuevo, calcula el código
   del momento (lib/dev/totp.ts) y lo verifica: la sesión queda en
   `aal2` de verdad y las políticas de la base se cumplen igual. Nada se
   salta. Una cuenta con una app REAL (inscrita por una persona) no se
   toca: se le explica que use la cuenta de prueba.
   ============================================================ */

import { NextResponse, type NextRequest } from 'next/server';
import { createServiceClient } from '@/lib/supabase/service';
import { createClient, createWalletClient } from '@/lib/supabase/server';
import { borrarMarcaDePin } from '@/lib/auth/operator-session';
import { writeSessionActivity } from '@/lib/auth/session-activity';
import { adminUrl } from '@/lib/tenant';
import { panelHref } from '@/lib/panel-links';
import { exigeSegundoFactor } from '@/lib/auth/segundo-factor-policy';
import { base32ABytes, codigoTotp } from '@/lib/dev/totp';

export const runtime = 'nodejs';

/** Correo por defecto: el dueño de prueba de GUIA_ENTORNO_LOCAL.md. */
const POR_DEFECTO = process.env.DEV_LOGIN_EMAIL || 'dueno@rincon502.test';

/** El Supabase configurado, ¿es el de esta máquina? */
function supabaseEsLocal(): boolean {
  try {
    const { hostname } = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? '');
    return hostname === '127.0.0.1' || hostname === 'localhost' || hostname === '::1' || hostname === '[::1]';
  } catch {
    return false;
  }
}

const NO_EXISTE = () => new NextResponse('Not found', { status: 404 });

/**
 * ¿Existe ya esa cuenta?
 *
 * Hay que preguntarlo ANTES de generar el enlace: `generateLink` con
 * `magiclink` CREA el usuario si no lo encuentra (comprobado — un dedazo
 * en el correo dejaba una cuenta huérfana en `auth.users`, sin perfil y
 * sin restaurante). El login por PIN no tiene este problema porque parte
 * de un perfil que ya existe; aquí el correo lo escribe una persona.
 *
 * `listUsers` va paginado y no filtra por correo, así que se recorre —
 * con tope. Es una base de desarrollo: son decenas de cuentas, no miles.
 */
async function cuentaExiste(
  db: ReturnType<typeof createServiceClient>,
  email: string,
): Promise<boolean> {
  const POR_PAGINA = 200;
  const MAX_PAGINAS = 10;
  for (let page = 1; page <= MAX_PAGINAS; page++) {
    const { data, error } = await db.auth.admin.listUsers({ page, perPage: POR_PAGINA });
    if (error || !data) return false;
    if (data.users.some((u) => u.email?.toLowerCase() === email)) return true;
    if (data.users.length < POR_PAGINA) return false;
  }
  return false;
}

/**
 * El panel de la persona. Con el origen único vive en `/panel/<slug>`; un
 * dueño del modelo nuevo (migración 113, como el de Rincón 502) no lleva
 * restaurante en el perfil, así que `/admin` a secas no sabe de cuál es y lo
 * mandaba al login. Es lo mismo que hace el login de verdad al entrar.
 */
async function panelDe(db: ReturnType<typeof createServiceClient>, userId: string): Promise<string | null> {
  const { data: perfil } = await db.from('profiles').select('restaurant_id').eq('id', userId).maybeSingle();
  let restaurantId: string | null = perfil?.restaurant_id ?? null;
  if (!restaurantId) {
    const { data: miembro } = await db
      .from('restaurant_members').select('restaurant_id').eq('user_id', userId).limit(1).maybeSingle();
    restaurantId = miembro?.restaurant_id ?? null;
  }
  if (!restaurantId) return null;
  const { data: r } = await db.from('restaurants').select('slug').eq('id', restaurantId).maybeSingle();
  return r?.slug ? adminUrl(r.slug) : null;
}

const PREFIJO_APP_DE_PRUEBA = 'dev-login';

/**
 * Completa el segundo factor de una cuenta de prueba: borra las apps
 * «dev-login» de antes (su secreto no se guarda en ningún lado), inscribe
 * una nueva, calcula su código y lo verifica. Devuelve una respuesta solo
 * si no se pudo.
 */
async function segundoFactorDePrueba(
  db: ReturnType<typeof createServiceClient>,
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  email: string,
): Promise<NextResponse | null> {
  const { data: lista, error: listaErr } = await supabase.auth.mfa.listFactors();
  if (listaErr) return new NextResponse(`No se pudieron leer las apps de la cuenta: ${listaErr.message}`, { status: 500 });

  const todas = lista?.all ?? [];
  const real = todas.find((f) => f.status === 'verified' && !(f.friendly_name ?? '').startsWith(PREFIJO_APP_DE_PRUEBA));
  if (real) {
    return new NextResponse(
      `${email} tiene una app autenticadora de verdad («${real.friendly_name ?? 'sin nombre'}»), así que pide su código.\n\n`
      + `Para entrar sin código usa el superadmin de prueba:\n`
      + `  /api/dev-login?email=super-demo@local.test&next=/super\n\n`
      + `Si todavía no existe, créalo con:\n`
      + `  node scripts/crear-super-admin.mjs super-demo@local.test <una contraseña larga>\n`,
      { status: 409, headers: { 'content-type': 'text/plain; charset=utf-8' } },
    );
  }

  for (const f of todas) {
    await db.auth.admin.mfa.deleteFactor({ userId, id: f.id });
  }

  const { data: app, error: appErr } = await supabase.auth.mfa.enroll({
    factorType: 'totp',
    issuer: 'Leogin local',
    friendlyName: `${PREFIJO_APP_DE_PRUEBA} ${Date.now()}`,
  });
  if (appErr || !app) return new NextResponse(`No se pudo inscribir la app de prueba: ${appErr?.message ?? 'sin datos'}`, { status: 500 });

  const code = codigoTotp(base32ABytes(app.totp.secret));
  const { error: verErr } = await supabase.auth.mfa.challengeAndVerify({ factorId: app.id, code });
  if (verErr) return new NextResponse(`No se pudo verificar el código de prueba: ${verErr.message}`, { status: 500 });

  return null;
}

export async function GET(request: NextRequest) {
  if (process.env.DEV_LOGIN !== '1' || !supabaseEsLocal()) return NO_EXISTE();

  const params = request.nextUrl.searchParams;
  const email = (params.get('email') || POR_DEFECTO).trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+$/.test(email)) {
    return new NextResponse('Correo inválido.', { status: 400 });
  }

  // Solo rutas relativas del mismo origen: sin esto la ruta sería una
  // redirección abierta con sesión recién creada encima.
  // `cuenta=1`: la sesión de la billetera (cookie propia), no la del panel.
  const cuenta = params.get('cuenta') === '1';
  const inicio = cuenta ? '/billetera' : '/admin';
  const rawNext = params.get('next') || inicio;
  let next = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : inicio;

  const db = createServiceClient();

  if (!(await cuentaExiste(db, email))) {
    return new NextResponse(
      `No existe una cuenta con ${email} en el Supabase local.\n\n`
      + `Créala primero:\n`
      + `  node scripts/crear-super-admin.mjs ${email} UnaContrasena123\n\n`
      + `(No se crea sola a propósito: así un dedazo no deja cuentas huérfanas.)\n`,
      { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } },
    );
  }

  const { data, error } = await db.auth.admin.generateLink({ type: 'magiclink', email });
  if (error || !data?.properties?.hashed_token) {
    return new NextResponse(`No se pudo generar el enlace: ${error?.message ?? 'sin token'}`, { status: 500 });
  }

  const supabase = cuenta ? await createWalletClient() : await createClient();
  const { data: sesion, error: otpErr } = await supabase.auth.verifyOtp({
    token_hash: data.properties.hashed_token,
    type: 'magiclink',
  });
  if (otpErr) return new NextResponse(`No se pudo abrir la sesión: ${otpErr.message}`, { status: 500 });

  if (!cuenta && sesion.user && exigeSegundoFactor(sesion.user)) {
    const fallo = await segundoFactorDePrueba(db, supabase, sesion.user.id, email);
    if (fallo) return fallo;
  }

  // Igual que login(): arranca el reloj de inactividad y deja de ser PIN.
  if (!cuenta && sesion.user) {
    await writeSessionActivity(sesion.user.id);
    await borrarMarcaDePin();
  }

  if (!cuenta && next.startsWith('/admin') && sesion.user) {
    const base = await panelDe(db, sesion.user.id);
    if (base) next = panelHref(base, next);
  }

  console.warn(`[dev-login] sesión abierta como ${email} (solo desarrollo)`);
  return NextResponse.redirect(new URL(next, request.url));
}
