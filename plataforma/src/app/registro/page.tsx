import type { Metadata } from 'next';
import { imagenesWeb } from '@/lib/og-web';
import { leerIntencion } from '@/lib/alta';
import { planPriceLabel, PLANS, primerPlanConPedidos, type PlanCode } from '@/lib/plans';
import { adminUrl, marketingUrl } from '@/lib/tenant';
import { getEffectivePlanPricing } from '@/lib/db/billing';
import { isGoogleAuthEnabled } from '@/lib/auth-config';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { AuthShell, type AuthHighlight } from '@/components/auth/auth-shell';
import SignupWizard from './signup-wizard';

const TITULO = 'Crea tu cuenta — Leogin';
const DESCRIPCION = 'Crea tu cuenta y pon tu restaurante en línea en minutos. Tu menú digital con QR es gratis para siempre.';

export const metadata: Metadata = {
  title: TITULO,
  description: DESCRIPCION,
  robots: { index: true, follow: true },
  // El enlace viaja con ?plan=…&caso=… (LZ-11): para Google es una sola
  // página, y al compartirlo sale con título e imagen (LZ-09).
  alternates: { canonical: marketingUrl('/registro') },
  openGraph: {
    title: TITULO, description: DESCRIPCION, url: marketingUrl('/registro'),
    siteName: 'Leogin', locale: 'es_GT', type: 'website',
    images: imagenesWeb('registro', 'Leogin: tu menú en línea, en vivo hoy mismo').og,
  },
  twitter: { ...imagenesWeb('registro', 'Leogin: tu menú en línea, en vivo hoy mismo').twitter, title: TITULO, description: DESCRIPCION },
};

/* ALTA-01 (auditoría funcional 2026-11-25): con Básico elegido se
   anunciaban «pedidos con alerta», que Básico no trae (su carta es de
   consulta). Lo que se promete sale del plan que llega en el enlace; sin
   plan, se dice desde cuál aplica cada cosa. La personalización completa
   la tienen todos los planes (decisión del dueño, 2026-11-25). */
const perks = (trialDays: number, plan: PlanCode | null): AuthHighlight[] => {
  const conPedidos = plan !== null && plan !== 'BASICO';
  const completa = plan === null || PLANS[plan].hasFullTheme;
  const planPedidos = PLANS[primerPlanConPedidos()].name;
  return [
    { icon: 'bag', text: 'Menú web por QR, rápido y a tu marca' },
    plan === 'BASICO'
      ? { icon: 'list', text: `Carta para consultar; los pedidos en línea llegan con ${planPedidos}` }
      : { icon: 'list', text: conPedidos ? 'Pedidos en línea con alerta en tiempo real' : `Pedidos en línea con alerta, desde el plan ${planPedidos}` },
    { icon: 'sparkle', text: completa ? 'Personalización completa: colores, logo, estilo y diseño' : 'Tu logo y tu color, con estilos listos para elegir' },
    { icon: 'wallet', text: plan === 'BASICO' || trialDays <= 0
      ? 'Menú digital gratis para siempre · sin contrato · cancela cuando quieras'
      : `${trialDays} días gratis · sin tarjeta · cancela cuando quieras` },
  ];
};

export const dynamic = 'force-dynamic';

async function currentStaffAccount(): Promise<{
  email: string;
  fullName: string | null;
  hasProfile: boolean;
  restaurantName: string | null;
  panelUrl: string | null;
} | null> {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) return null;

  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user?.email) return null;

    const { data: profile } = await supabase
      .from('profiles')
      .select('full_name, restaurant_id')
      .eq('id', user.id)
      .maybeSingle();

    const meta = user.user_metadata as { full_name?: string; name?: string } | null;
    const fullName =
      (profile?.full_name as string | null) ?? meta?.full_name ?? meta?.name ?? null;

    if (!profile) {
      return { email: user.email, fullName, hasProfile: false, restaurantName: null, panelUrl: null };
    }

    let restaurantName: string | null = null;
    let panelUrl: string | null = null;
    if (profile.restaurant_id) {
      const db = createServiceClient();
      const { data: rest } = await db
        .from('restaurants')
        .select('name, slug')
        .eq('id', profile.restaurant_id as string)
        .maybeSingle();
      restaurantName = (rest?.name as string | null) ?? null;
      panelUrl = rest?.slug ? adminUrl(rest.slug as string) : null;
    }
    return { email: user.email, fullName, hasProfile: true, restaurantName, panelUrl };
  } catch {
    return null;
  }
}

export default async function RegistroPage({
  searchParams,
}: {
  searchParams: Promise<{ auth_error?: string; plan?: string; caso?: string }>;
}) {
  const [pricing, account, params] = await Promise.all([
    getEffectivePlanPricing(),
    currentStaffAccount(),
    searchParams,
  ]);

  const intencion = leerIntencion(params.plan, params.caso);

  const googleAccount =
    account && !account.hasProfile ? { email: account.email, fullName: account.fullName } : null;
  const existingAccount =
    account && account.hasProfile
      ? { email: account.email, restaurantName: account.restaurantName, panelUrl: account.panelUrl }
      : null;

  return (
    <AuthShell
      eyebrow="Crea tu cuenta"
      headline="Tu menú en línea, en vivo hoy mismo."
      description="Primero creas tu cuenta; después eliges el nombre de tu negocio y lo que vendes. En minutos ves tu carta funcionando."
      highlights={perks(pricing.trialDays, intencion?.plan ?? null)}
      footnote={
        <>
          <strong>Sin tarjeta para empezar.</strong> Tu carta con QR queda gratis para siempre y puedes cambiar o cancelar cuando quieras.
        </>
      }
      switchPrompt="¿Ya tienes cuenta?"
      switchLabel="Iniciar sesión"
      switchHref="/login"
    >
      <SignupWizard
        pricing={pricing}
        googleEnabled={isGoogleAuthEnabled()}
        googleAccount={googleAccount}
        existingAccount={existingAccount}
        authError={params.auth_error === '1'}
        intencion={intencion}
        precioIntencion={intencion ? planPriceLabel(pricing, intencion.plan) : null}
      />
    </AuthShell>
  );
}
