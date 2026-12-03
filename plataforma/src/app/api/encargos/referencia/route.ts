import { NextResponse, type NextRequest } from 'next/server';
import sharp from 'sharp';
import { createServiceClient } from '@/lib/supabase/service';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { hasPlanFeature } from '@/lib/plans';
import { clientIp, rateLimit } from '@/lib/rate-limit';

/* ============================================================
   POST /api/encargos/referencia
   ------------------------------------------------------------
   Sube una foto de referencia del cliente cuando pide cotizar una
   idea propia («¿Buscas un diseño que no está aquí?»).
   · Sin acceso anónimo directo a Supabase Storage.
   · Valida que el local exista, tenga pedidos en línea y encargos activos.
   · Pasa siempre por `sharp` → WebP ≤ 1200 px sin metadatos EXIF.
   ============================================================ */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_BYTES = 6 * 1024 * 1024; // 6 MB máx de entrada

export async function POST(req: NextRequest) {
  if (!(await rateLimit(`encargos-fotos:${clientIp(req.headers)}`, 12, 10 * 60_000))) {
    return NextResponse.json({ ok: false, error: 'Espera unos minutos antes de subir más fotos.' }, { status: 429 });
  }

  try {
    const form = await req.formData();
    const file = form.get('file');
    const rawRestaurantId = String(form.get('restaurantId') ?? '').trim();

    if (!(file instanceof File)) {
      return NextResponse.json({ ok: false, error: 'Selecciona una imagen válida.' }, { status: 400 });
    }
    if (file.size <= 0 || file.size > MAX_BYTES) {
      return NextResponse.json({ ok: false, error: 'La foto no puede superar 6 MB.' }, { status: 400 });
    }

    const slug = req.headers.get('x-tenant-slug');
    const tenant = slug ? await getRestaurantBySlug(slug) : null;
    const restaurantId = tenant?.restaurant.id ?? rawRestaurantId;

    if (!UUID_RE.test(restaurantId)) {
      return NextResponse.json({ ok: false, error: 'Establecimiento no válido.' }, { status: 400 });
    }

    const db = createServiceClient();
    const [{ data: rest }, { data: aj }] = await Promise.all([
      db.from('restaurants').select('id, plan_actual, modules').eq('id', restaurantId).maybeSingle(),
      db.from('encargo_ajustes').select('activo').eq('restaurant_id', restaurantId).maybeSingle(),
    ]);

    if (
      !rest
      || !aj?.activo
      || !hasPlanFeature(rest.plan_actual as string, rest.modules as Record<string, boolean>, 'orders')
    ) {
      return NextResponse.json({ ok: false, error: 'Este local no recibe encargos en este momento.' }, { status: 403 });
    }

    const inputBuffer = Buffer.from(await file.arrayBuffer());
    const webpBuffer = await sharp(inputBuffer, { limitInputPixels: 40_000_000 })
      .rotate()
      .resize(1200, 1200, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality: 80 })
      .toBuffer();

    const objectPath = `${restaurantId}/encargos-ref/${crypto.randomUUID()}.webp`;
    const { error: upErr } = await db.storage
      .from('restaurant-assets')
      .upload(objectPath, webpBuffer, {
        contentType: 'image/webp',
        upsert: false,
        cacheControl: '31536000',
      });

    if (upErr) {
      return NextResponse.json({ ok: false, error: 'No se pudo subir la imagen.' }, { status: 500 });
    }

    const { data: pub } = db.storage.from('restaurant-assets').getPublicUrl(objectPath);
    return NextResponse.json({ ok: true, url: pub.publicUrl });
  } catch {
    return NextResponse.json({ ok: false, error: 'El archivo no parece una imagen válida.' }, { status: 400 });
  }
}
