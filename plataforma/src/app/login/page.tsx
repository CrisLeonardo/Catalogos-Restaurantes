import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { getStaffSessionRaw } from '@/lib/supabase/server';
import { DEMO_SLUG, authPathFor } from '@/lib/tenant';
import { getBareLoginSlug, getResumeSession } from '@/lib/auth/resume';
import { getAgentHubInfo } from '@/lib/print-agent';
import { isGoogleAuthEnabled } from '@/lib/auth-config';
import { getPinAccess, readDeviceId, restaurantIdForDevice } from '@/lib/auth/trusted-device';
import { esSuTelefono, personaDelEnlace, type PersonaDelTelefono } from '@/lib/auth/mi-telefono';
import { listStaffForPin, type PinStaffMember } from '@/lib/actions/staff-pin';
import LoginClient from './login-client';

/* Igual que /admin/login: sin metadata propia la pestaña heredaba «Menú en
   línea» del layout raíz mientras el dueño escribía su contraseña
   (auditoría 2026-11-03, F22). */
export const metadata = {
  title: 'Acceso al panel — Leogin',
  description: 'Inicia sesión para administrar el menú, los pedidos, la cocina y la caja de tu restaurante en Leogin.',
  robots: { index: false, follow: false },
};

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string; yo?: string | string[] }>;
}) {
  // Segundo factor (ACC-01): quien ya dio su contraseña o su Google pero
  // debe el código de su app no tiene nada que hacer en un login — vuelve a
  // esa pantalla (desde ahí puede salir y entrar con otra cuenta). Es por
  // donde llega el Super Admin cuando /super lo rebota sin sesión.
  if ((await getStaffSessionRaw()).paso !== 'listo') redirect('/admin/dos-pasos');

  const cabeceras = await headers();
  const slug = cabeceras.get('x-tenant-slug');
  const authError = (await searchParams).auth_error === '1';
  // ¿Se está pintando como RESPUESTA de una acción (el propio login)? Next
  // vuelve a pintar la página al escribirse las cookies de la sesión, y si
  // aquí se redirigiera, esa redirección le ganaría al destino que devolvió
  // login() — el dueño acababa en «Continuar como» en vez de en Mi cuenta.
  const pintadaDeAccion = cabeceras.has('next-action');

  // Ver la misma comprobación en /admin/login/page.tsx: un aparato que ya
  // demostró ser de un restaurante (PIN, o autorizado a mano) vuelve a su
  // propia pantalla en vez de un login genérico, sin importar cuánto tiempo
  // haya pasado.
  if (!slug && !authError && !pintadaDeAccion) {
    const deviceId = await readDeviceId();
    const restaurantIdConocido = deviceId ? await restaurantIdForDevice(deviceId) : null;
    const slugConocido = await getBareLoginSlug(restaurantIdConocido);
    if (slugConocido) redirect(authPathFor('/admin/login', slugConocido));
  }

  let restaurantName: string | null = null;
  let restaurantId: string | null = null;
  let logoUrl: string | null = null;

  if (slug && slug !== DEMO_SLUG) {
    try {
      const data = await getRestaurantBySlug(slug);
      if (data) {
        restaurantName = data.restaurant.name;
        restaurantId = data.restaurant.id;
        logoUrl = data.resolved.config.pwaIconUrl ?? data.resolved.config.logoUrl ?? null;
      }
    } catch {
      /* sin BD → muestra branding Leogin */
    }
  }

  let hubUrl: string | null = null;
  let hubToken: string | null = null;
  // Candado de dispositivos (migración 112): decidido en el servidor para que
  // la pantalla no parpadee entre "entra con tu PIN" y "este aparato no está
  // autorizado" en cada visita.
  let pinAllowed = true;
  let pinTrusted = false;
  // Los nombres de «¿Quién eres?», y a quién señala el enlace (`?yo=`) que le
  // mandó el dueño.
  const { yo } = await searchParams;
  const codigo = typeof yo === 'string' ? yo : null;
  let persona: PersonaDelTelefono | null = null;
  let gente: PinStaffMember[] = [];
  if (restaurantId) {
    try {
      const hub = await getAgentHubInfo(restaurantId);
      hubUrl = hub.hubUrl;
      hubToken = hub.hubToken;
    } catch {
      /* sin agente vinculado → sin fallback offline */
    }
    try {
      const access = await getPinAccess(restaurantId);
      pinAllowed = access.allowed;
      pinTrusted = access.trusted;
      if (pinAllowed) gente = await listStaffForPin(restaurantId);
      if (pinAllowed && codigo) persona = await personaDelEnlace(restaurantId, codigo);
    } catch {
      /* sin BD → se deja como estaba: el PIN conserva sus otras defensas */
    }
  }

  // pinTrusted tiene que estar resuelto ANTES de esto: en un aparato de
  // confianza del local, getResumeSession() esconde las sesiones de rol alto
  // (checklist 2026-08-25 §2) — sin el orden correcto ofrecería "Continuar
  // como Dueño" en el mostrador igual que antes del arreglo.
  let resume = null;
  try {
    resume = await getResumeSession({ restaurantId, pinTrusted });
  } catch {
    /* sin sesión utilizable → login normal */
  }

  // En su teléfono y con su turno abierto, el enlace lo deja trabajando: el PIN
  // se vuelve a pedir a las 12 horas sin usarlo, no cada vez que lo abre.
  if (resume && restaurantId && !pinTrusted && !authError && !pintadaDeAccion
    && (resume.id === persona?.id || await esSuTelefono(restaurantId, resume.id))) redirect(resume.url);

  return (
    <LoginClient
      restaurantName={restaurantName}
      restaurantId={restaurantId}
      logoUrl={logoUrl}
      slug={slug}
      resume={resume}
      hubUrl={hubUrl}
      hubToken={hubToken}
      googleEnabled={isGoogleAuthEnabled()}
      authError={authError}
      pinAllowed={pinAllowed}
      persona={persona}
      conEnlace={!!codigo}
      gente={gente}
    />
  );
}
