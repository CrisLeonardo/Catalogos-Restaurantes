/* ============================================================
   API /api/push/subscribe
   POST  → suscribe este dispositivo al restaurante del panel
   DELETE → elimina la suscripción de este endpoint
   ============================================================ */

import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { createServiceClient } from '@/lib/supabase/service';
import { actorEn } from '@/lib/auth/capacidades';
import { faltaLaColumna } from '@/lib/db/migracion-ausente';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null) as {
      restaurantId?: string;
      endpoint: string;
      keys: { p256dh: string; auth: string };
      /** Refresco silencioso al abrir el panel: nadie tocó la campana. */
      repaso?: boolean;
    } | null;

    const { endpoint, keys } = body ?? {};
    if (!body || !endpoint || !keys?.p256dh || !keys?.auth) {
      return NextResponse.json({ error: 'Suscripción inválida.' }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });

    /* El local es el del panel donde se tocó la campana: quien tiene dos se
       apuntaba siempre al primero y del otro no le llegaba nada. */
    let restaurantId = body.restaurantId ?? null;
    if (!restaurantId) {
      const { data: profile } = await supabase
        .from('profiles').select('restaurant_id').eq('id', user.id).single();
      restaurantId = (profile?.restaurant_id as string | null) ?? null;
    }
    if (!restaurantId) {
      return NextResponse.json({ error: 'Restaurante no encontrado.' }, { status: 400 });
    }

    const actor = await actorEn(restaurantId);
    if (!actor) return NextResponse.json({ error: 'No autorizado.' }, { status: 403 });
    /* Soporte mirando el panel de un cliente no se queda con sus avisos. */
    if (body.repaso && actor.esSuper) return NextResponse.json({ ok: true });

    const db = createServiceClient();
    const fila = { restaurant_id: restaurantId, endpoint, p256dh: keys.p256dh, auth: keys.auth };
    const guardar = (datos: typeof fila & { user_id?: string }) =>
      db.from('push_subscriptions').upsert(datos, { onConflict: 'restaurant_id,endpoint' });
    let { error } = await guardar({ ...fila, user_id: user.id });
    // Sin la migración 230 aún no hay dónde anotar de quién es.
    if (faltaLaColumna(error)) ({ error } = await guardar(fila));

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Error interno.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null) as { endpoint?: string } | null;
    const endpoint = body?.endpoint;
    if (!endpoint) return NextResponse.json({ error: 'Endpoint requerido.' }, { status: 400 });

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: 'No autorizado.' }, { status: 401 });

    const db = createServiceClient();
    await db.from('push_subscriptions').delete().eq('endpoint', endpoint);

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Error interno.' }, { status: 500 });
  }
}
