import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { getRestaurantBySlugCached } from '@/lib/db/restaurants';
import { getMenuDataCached } from '@/lib/db/menu';
import { isAllowedAssetUrl } from '@/lib/asset-url';
import { buildThemeVars, formatPriceCarta } from '@/lib/theme/resolve';
import { resolverPlatillo, valorPlatillo } from '@/lib/menu/enlace-platillo';
import { platilloEstrella } from '@/lib/menu/estrella';
import { leerCartel } from '@/lib/db/carteles';
import { esCodigo, estadoOferta, horaDe } from '@/lib/cartel';
import { tarjetaDeGrupo } from '@/lib/db/pedido-grupo';
import { esCodigoGrupo } from '@/lib/pedido-grupo';

// Evita que libvips acumule buffers en RAM o dispare hilos extra en Render (512 MB).
sharp.cache(false);
sharp.concurrency(1);

/**
 * IMAGEN DE VISTA PREVIA DE LA CARTA (auditoría «La carta que vende»)
 * ------------------------------------------------------------
 * CV-04: un enlace a la carta compartido en WhatsApp o Facebook salía como
 * texto pelado cuando el restaurante no tenía logo. Esta ruta dibuja una
 * tarjeta de 1200 × 630 con el nombre, la frase y la paleta.
 *
 * CV-30: con `?platillo=<id>` dibuja ESE platillo —su foto, nombre y precio—
 * para que cada estado o publicación sea un anuncio que lleva a «Agregar».
 * next/og no decodifica WebP (las fotos lo son), así que la foto se pasa
 * antes por sharp a JPEG.
 *
 * Con `&c=<código>` de un cartel que lleva oferta, el precio es el de la
 * oferta y dice sus horas (migración 221).
 *
 * GET / HEAD /api/og/[slug][?platillo=<id>[&c=<código>]]
 */

const CACHE_CONTROL = 'public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400';
const CACHE_TTL_MS = 15 * 60 * 1000;
const CACHE_MAX = 32;

type EntradaCache = { bytes: Uint8Array; expira: number };
const cachePortadas = new Map<string, EntradaCache>();
const enVuelo = new Map<string, Promise<Uint8Array | null>>();
let colaRender: Promise<unknown> = Promise.resolve();

/** Serializa los renders pesados (Satori + sharp) para no disparar picos de RAM. */
function encolarRender<T>(tarea: () => Promise<T>): Promise<T> {
  const siguiente = colaRender.then(tarea, tarea);
  colaRender = siguiente.catch(() => {});
  return siguiente;
}

function leerCache(clave: string): Uint8Array | null {
  const hit = cachePortadas.get(clave);
  if (!hit) return null;
  if (Date.now() > hit.expira) {
    cachePortadas.delete(clave);
    return null;
  }
  // Renueva posición LRU
  cachePortadas.delete(clave);
  cachePortadas.set(clave, hit);
  return hit.bytes;
}

function guardarCache(clave: string, bytes: Uint8Array) {
  cachePortadas.delete(clave);
  cachePortadas.set(clave, { bytes, expira: Date.now() + CACHE_TTL_MS });
  while (cachePortadas.size > CACHE_MAX) {
    const masVieja = cachePortadas.keys().next().value;
    if (masVieja === undefined) break;
    cachePortadas.delete(masVieja);
  }
}

/** La foto como data URL JPEG, o null si no se pudo leer. */
async function fotoJpeg(src: string, origen: string): Promise<string | null> {
  try {
    let url: string;
    if (/^\/(demo|muestra)\/[\w./-]+\.(webp|png|jpe?g)$/.test(src) && !src.includes('..')) {
      // Fotos de la demo y de muestra: archivos estáticos de este mismo servidor.
      url = new URL(src, origen).toString();
    } else {
      if (!isAllowedAssetUrl(src)) return null;
      url = src;
    }
    const res = await fetch(url, { signal: AbortSignal.timeout(6000), next: { revalidate: 3600 } });
    if (!res.ok) return null;
    const bytes = Buffer.from(await res.arrayBuffer());
    const jpg = await sharp(bytes).rotate().resize(540, 630, { fit: 'cover' }).jpeg({ quality: 78 }).toBuffer();
    return `data:image/jpeg;base64,${jpg.toString('base64')}`;
  } catch {
    return null;
  }
}

/**
 * Convierte el PNG sin compresión de next/og a JPEG liviano (<150 KB).
 * WhatsApp descarta en silencio las portadas og:image que pasan de ~300 KB
 * (una tarjeta 1200×630 con foto en PNG pesa 600–950 KB).
 */
async function renderizarJpeg(imagen: ImageResponse): Promise<Uint8Array> {
  const png = Buffer.from(await imagen.arrayBuffer());
  const jpg = await sharp(png).jpeg({ quality: 80 }).toBuffer();
  return new Uint8Array(jpg);
}

async function generarPortada(slug: string, platoId: string | null, codigo: string | null, codigoGrupo: string | null, reqUrl: string): Promise<Uint8Array | null> {
  const data = await getRestaurantBySlugCached(slug).catch(() => null);
  if (!data) return null;

  const cfg = data.resolved.config;
  const vars = buildThemeVars(cfg);
  const fondo = cfg.colorBg;
  const tinta = vars['--brand-text'] ?? '#ffffff';
  const acento = cfg.colorAccent;
  const sobreAcento = cfg.onAccent;
  const nombre = data.restaurant.name;

  /* ── Un pedido entre amigos (migración 223): de quién es y su platillo.
     La hora va en el texto del enlace, no aquí: puede alargarse. ── */
  const grupo = codigoGrupo ? await tarjetaDeGrupo(data.restaurant.id, codigoGrupo).catch(() => null) : null;
  if (grupo) {
    const menu = grupo.productId ? await getMenuDataCached(data.restaurant.id).catch(() => null) : null;
    const suyo = menu?.products.find((p) => p.id === grupo.productId)?.image_url;
    const foto = suyo ? await fotoJpeg(suyo, reqUrl) : null;
    const titulo = `Pedido de ${grupo.anfitrion}`;
    const img = new ImageResponse(
      (
        <div style={{ width: '100%', height: '100%', display: 'flex', background: fondo, color: tinta }}>
          <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 56px 64px 72px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 28, opacity: 0.72 }}>
              <div style={{ width: 14, height: 14, borderRadius: 999, background: acento }} />
              {nombre}
            </div>
            <div style={{ fontSize: titulo.length > 18 ? 72 : 88, fontWeight: 700, lineHeight: 1.04, letterSpacing: -1.5 }}>{titulo}</div>
            <div style={{ display: 'flex' }}>
              <div style={{ display: 'flex', alignItems: 'center', padding: '16px 30px', borderRadius: 999, background: acento, color: sobreAcento, fontSize: 30, fontWeight: 700 }}>
                Agrega lo tuyo →
              </div>
            </div>
          </div>
          {foto && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={foto} width={530} height={630} alt="" style={{ width: 530, height: 630, objectFit: 'cover' }} />
          )}
        </div>
      ),
      { width: 1200, height: 630 },
    );
    return renderizarJpeg(img);
  }

  /* ── Un platillo ── */
  if (platoId) {
    const menu = await getMenuDataCached(data.restaurant.id).catch(() => null);
    const plato = resolverPlatillo(platoId, menu?.products ?? []);
    if (plato) {
      const foto = plato.image_url ? await fotoJpeg(plato.image_url, reqUrl) : null;
      const oferta = codigo ? (await leerCartel(data.restaurant.id, codigo).catch(() => null))?.oferta : null;
      const vale = oferta && oferta.productId === plato.id && estadoOferta(oferta, Date.now()) !== 'terminada' ? oferta : null;
      const zona = data.restaurant.timezone || 'America/Guatemala';
      const precio = formatPriceCarta(vale ? vale.precio : Number(plato.price), cfg);
      const horas = vale ? `Hoy, de ${horaDe(vale.desde, zona)} a ${horaDe(vale.hasta, zona)}` : null;
      const tam = plato.name.length > 30 ? 56 : plato.name.length > 18 ? 68 : 84;
      const img = new ImageResponse(
        (
          <div style={{ width: '100%', height: '100%', display: 'flex', background: fondo, color: tinta }}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '64px 56px 64px 72px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 28, opacity: 0.72 }}>
                <div style={{ width: 14, height: 14, borderRadius: 999, background: acento }} />
                {nombre}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div style={{ fontSize: tam, fontWeight: 700, lineHeight: 1.04, letterSpacing: -1.5 }}>{plato.name}</div>
                <div style={{ fontSize: 44, fontWeight: 700 }}>{precio}</div>
                {horas && <div style={{ fontSize: 30, opacity: 0.85 }}>{horas}</div>}
              </div>
              <div style={{ display: 'flex' }}>
                <div style={{ display: 'flex', alignItems: 'center', padding: '16px 30px', borderRadius: 999, background: acento, color: sobreAcento, fontSize: 30, fontWeight: 700 }}>
                  Pídelo aquí →
                </div>
              </div>
            </div>
            {foto && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={foto} width={530} height={630} alt="" style={{ width: 530, height: 630, objectFit: 'cover' }} />
            )}
          </div>
        ),
        { width: 1200, height: 630 },
      );
      return renderizarJpeg(img);
    }
  }

  /* ── La carta en general ── */
  const frase = data.restaurant.tagline ?? '';
  const largo = nombre.length;
  // Con foto del platillo estrella (F4-9) el texto ocupa la mitad izquierda.
  const estrella = await platilloEstrella(data.restaurant.id).catch(() => null);
  const fotoEstrella = estrella ? await fotoJpeg(estrella.image_url, reqUrl) : null;
  const tamNombre = fotoEstrella
    ? (largo > 22 ? 56 : largo > 14 ? 68 : 84)
    : (largo > 28 ? 64 : largo > 18 ? 80 : 104);

  const img = new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', background: fondo, color: tinta }}>
        <div
          style={{
            flex: 1, display: 'flex', flexDirection: 'column',
            justifyContent: 'space-between', padding: fotoEstrella ? '64px 56px 64px 72px' : '72px 80px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 28, opacity: 0.72 }}>
            <div style={{ width: 14, height: 14, borderRadius: 999, background: acento }} />
            Menú en línea
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div style={{ fontSize: tamNombre, fontWeight: 700, lineHeight: 1.02, letterSpacing: -2 }}>{nombre}</div>
            {frase && <div style={{ fontSize: 36, lineHeight: 1.3, opacity: 0.78, maxWidth: 960 }}>{frase}</div>}
          </div>
          <div style={{ display: 'flex' }}>
            <div
              style={{
                display: 'flex', alignItems: 'center', padding: '18px 34px', borderRadius: 999,
                background: acento, color: sobreAcento, fontSize: 32, fontWeight: 700,
              }}
            >
              Ver el menú →
            </div>
          </div>
        </div>
        {fotoEstrella && estrella && (
          <div style={{ width: 520, height: 630, display: 'flex', position: 'relative' }}>
            {/* eslint-disable-next-line @next/next/no-img-element -- next/og dibuja <img>, no next/image */}
            <img src={fotoEstrella} alt="" width={520} height={630} style={{ width: 520, height: 630, objectFit: 'cover' }} />
            <div style={{
              position: 'absolute', left: 24, bottom: 24, display: 'flex', padding: '10px 18px', borderRadius: 999,
              background: fondo, color: tinta, fontSize: 24, fontWeight: 700, maxWidth: 472,
            }}>
              {estrella.name}
            </div>
          </div>
        )}
      </div>
    ),
    { width: 1200, height: 630 },
  );
  return renderizarJpeg(img);
}

async function obtenerPortada(slug: string, req: Request): Promise<Uint8Array | null> {
  const params = new URL(req.url).searchParams, c = params.get('c');
  const platoId = valorPlatillo(params.get('platillo'));
  const codigo = platoId && esCodigo(c) ? c : null;
  const g = params.get('g');
  const codigoGrupo = esCodigoGrupo(g) ? g : null;
  const clave = `${slug}:${platoId ?? ''}:${codigo ?? ''}:${codigoGrupo ?? ''}`;
  const enCache = leerCache(clave);
  if (enCache) return enCache;

  const pendiente = enVuelo.get(clave);
  if (pendiente) return pendiente;

  const promesa = encolarRender(() => generarPortada(slug, platoId, codigo, codigoGrupo, req.url))
    .then((bytes) => {
      if (bytes) guardarCache(clave, bytes);
      return bytes;
    })
    .finally(() => {
      enVuelo.delete(clave);
    });

  enVuelo.set(clave, promesa);
  return promesa;
}

function respuestaBytes(bytes: Uint8Array, soloCabeceras: boolean): Response {
  return new Response(soloCabeceras ? null : new Uint8Array(bytes), {
    status: 200,
    headers: {
      'Content-Type': 'image/jpeg',
      'Content-Length': String(bytes.byteLength),
      'Cache-Control': CACHE_CONTROL,
    },
  });
}

export async function GET(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const bytes = await obtenerPortada(slug, req);
  if (!bytes) return new Response('No encontrado', { status: 404 });
  return respuestaBytes(bytes, false);
}

export async function HEAD(req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const bytes = await obtenerPortada(slug, req);
  if (!bytes) return new Response(null, { status: 404 });
  return respuestaBytes(bytes, true);
}
