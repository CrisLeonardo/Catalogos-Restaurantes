import { redirect } from 'next/navigation';
import { headers } from 'next/headers';
import { fmtMoney } from '@/lib/money';
/* `Link` es aqui `PanelLink`: traduce las rutas del panel al origen desde el
   que se sirve la pagina. Lo que no es del panel pasa de largo sin tocarse.
   Ver components/admin/panel-link.tsx. */
import Link from '@/components/admin/panel-link';
import { getAdminContext } from '@/lib/db/admin';
import { getRestaurantBySlug } from '@/lib/db/restaurants';
import { getCustomers, getCustomersSummary, getCustomerOrders } from '@/lib/db/customers';
import { Icon } from '@/components/icons';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import ClientesExportButton from '@/components/admin/clientes-export-button';
import ClientesFiltros from '@/components/admin/clientes-filtros';
import TeExtranamos from '@/components/admin/te-extranamos';
import { getPublicRewards, getTeExtranamos, loyaltyActive } from '@/lib/db/loyalty';
import { conOrigen } from '@/lib/atrae-clientes';
import { subdomainUrl } from '@/lib/tenant';
import { parseCustomerSort } from '@/lib/customer-sort';
import { waDigits } from '@/lib/reminder';
import type { Customer, Order } from '@/types';

export const metadata = { title: 'Clientes – Panel admin' };

/* ============================================================
   /admin/clientes — registro de clientes del restaurante
   ------------------------------------------------------------
   Los clientes se crean SOLOS cuando alguien hace un pedido
   (clave: teléfono). El dueño ve quiénes son, cuánto piden,
   cada cuánto vuelven y su historial al seleccionar uno.
   ============================================================ */

function fmtQ(n: number): string {
  return fmtMoney(Number(n));
}

function fmtDate(iso: string | null, tz: string): string {
  if (!iso) return '–';
  try {
    return new Date(iso).toLocaleDateString('es-GT', { day: 'numeric', month: 'short', year: '2-digit', timeZone: tz });
  } catch {
    return '–';
  }
}

/** "Pide cada N días" a partir del primer y último pedido. */
function frequencyLabel(c: Customer): string {
  if (c.total_orders <= 1 || !c.first_order_at || !c.last_order_at) return 'Primera vez';
  const days =
    (new Date(c.last_order_at).getTime() - new Date(c.first_order_at).getTime()) /
    (1000 * 60 * 60 * 24) /
    (c.total_orders - 1);
  if (days < 1.5) return 'Casi a diario';
  if (days < 10) return `Cada ${Math.round(days)} días`;
  if (days < 45) return `Cada ${Math.round(days / 7)} semanas`;
  return `Cada ${Math.round(days / 30)} meses`;
}

const STATUS_ES: Record<string, string> = {
  NEW: 'Recibido', PREP: 'En preparación', READY: 'Listo',
  TRANSIT: 'En camino', DELIVERED: 'Entregado', CANCEL: 'Cancelado',
};

/** Más de 30 días sin pedir: a quién vale la pena escribirle. */
function sinVenir(ultimo: string | null | undefined): boolean {
  return !!ultimo && Date.now() - new Date(ultimo).getTime() > 30 * 86_400_000;
}

export default async function AdminClientesPage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; page?: string; q?: string; orden?: string; inactivos?: string; extranamos?: string }>;
}) {
  const ctx = await getAdminContext();
  if (!ctx) redirect('/admin/login');

  let restaurantId: string | null = null;
  let timezone = 'America/Guatemala';
  let restaurantName = '';
  let restaurantSlug = '';

  if (ctx.profile.role === 'SUPER_ADMIN') {
    const headersList = await headers();
    const slug = headersList.get('x-tenant-slug');
    if (slug) {
      const tenantData = await getRestaurantBySlug(slug);
      restaurantId = tenantData?.restaurant.id ?? null;
      timezone = tenantData?.restaurant.timezone ?? timezone;
      restaurantName = tenantData?.restaurant.name ?? '';
      restaurantSlug = slug;
    }
  } else {
    restaurantId = ctx.profile.restaurant_id;
    timezone = ctx.restaurant?.timezone ?? timezone;
    restaurantName = ctx.restaurant?.name ?? '';
    restaurantSlug = ctx.restaurant?.slug ?? '';
  }

  if (!restaurantId) redirect('/admin/login');

  const sp = await searchParams;
  const pageNum = Math.max(1, parseInt(sp.page ?? '1', 10) || 1);
  const q = (sp.q ?? '').slice(0, 60);
  const sort = parseCustomerSort(sp.orden);
  const inactivos = sp.inactivos === '30';
  const [{ customers, page, totalPages }, summary, conLealtad] = await Promise.all([
    getCustomers(restaurantId, pageNum, undefined, { q, sort, inactiveDays: inactivos ? 30 : undefined }),
    getCustomersSummary(restaurantId),
    loyaltyActive(restaurantId).catch(() => false),
  ]);
  /* «Te extrañamos» (maqueta 2026-12-08, I2): solo con Lealtad y alguien en la lista. */
  const [extranados, premios] = conLealtad && restaurantSlug
    ? await Promise.all([getTeExtranamos(restaurantId), getPublicRewards(restaurantId).catch(() => [])])
    : [[], []];
  const verExtranamos = sp.extranamos === '1' && extranados.length > 0;
  const selected = sp.c ? customers.find((c) => c.id === sp.c) ?? null : null;
  const selectedOrders: Order[] = selected
    ? await getCustomerOrders(restaurantId, selected.id)
    : [];

  const recurrent = summary.recurrentCount;

  /* Cuántos vuelven, en porcentaje, y cuánto más gasta el que vuelve.
     El denominador son los que HAN PEDIDO, no los registrados: quien se dio
     de alta y nunca pidió no decidió no volver — todavía no ha venido, y
     meterlo en el reparto hunde el porcentaje sin querer decir nada.
     Y por debajo de cinco compradores no se enseña: "vuelve el 0%" calculado
     sobre una persona no es un dato, es una coincidencia con forma de dato. */
  const vuelvenPct = summary.buyersCount >= 5
    ? Math.round((recurrent / summary.buyersCount) * 100)
    : null;
  const { avgTicketRecurrent, avgTicketOneTime } = summary;
  /* Los enlaces conservan la búsqueda y el orden: abrir un cliente o pasar
     de página no debe tirar lo que se escribió en el buscador. */
  const href = (extra: Record<string, string | number | undefined>) => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (sort !== 'recientes') p.set('orden', sort);
    if (inactivos) p.set('inactivos', '30');
    for (const [k, v] of Object.entries(extra)) if (v !== undefined && v !== '') p.set(k, String(v));
    const s = p.toString();
    return s ? `/admin/clientes?${s}` : '/admin/clientes';
  };
  const pageHref = (p: number) => href({ page: p });
  const buscando = q.trim() !== '' || inactivos;

  return (
    <div className="anim-fade-up" style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* NADA SATURADO (2026-11-11, maqueta MAQUETA_NADA_SATURADO_2): quien
          entra busca a una persona o quiere ver quién dejó de venir. Primero
          el buscador; el resumen dejó de ser una tarjeta y es un renglón.
          «Total histórico» es un dato de ventas: vive en Negocio. */}
      {summary.totalCustomers > 0 && (
        <ClientesFiltros q={q} sort={sort} inactive={inactivos} total={summary.totalCustomers}
          exportSlot={<ClientesExportButton restaurantId={restaurantId} />}
          extranamos={extranados.length > 0 ? { n: extranados.length, on: verExtranamos } : null} />
      )}
      {verExtranamos ? (
        <TeExtranamos
          restaurantId={restaurantId}
          restaurantName={restaurantName}
          lista={extranados}
          premios={premios.filter((p) => p.stock === null || p.stock > 0).map((p) => ({ titulo: p.title, puntos: p.points_cost }))}
          enlace={conOrigen(subdomainUrl(restaurantSlug), 'mensaje')}
        />
      ) : <>
      {summary.totalCustomers > 0 && !buscando && recurrent > 0 && (
        <p style={{ margin: '-6px 0 0', fontSize: 13, color: 'var(--u-text-3)' }}>
          {recurrent === 1 ? '1 recurrente' : `${recurrent} recurrentes`}
          {vuelvenPct !== null && ` · de los que piden, vuelve el ${vuelvenPct} %`}
          {avgTicketRecurrent !== null && avgTicketOneTime !== null
            && ` · quien vuelve gasta ${fmtQ(avgTicketRecurrent)} por pedido; quien vino una vez, ${fmtQ(avgTicketOneTime)}`}
        </p>
      )}

      {customers.length === 0 && buscando ? (
        <Card className="flex flex-col items-center gap-3 p-10 text-center" style={{ color: 'var(--u-text-3)', fontSize: 14 }}>
          {q.trim() ? `Ningún cliente coincide con «${q.trim()}».` : 'Nadie lleva más de 30 días sin pedir. Buena señal.'}
          <Button render={<Link href="/admin/clientes" />} variant="secondary" size="sm" className="rounded-adm-full">
            Ver todos
          </Button>
        </Card>
      ) : customers.length === 0 ? (
        <EmptyState
          icon="users"
          title="Aún no tienes clientes"
          desc="Se registran solos cuando alguien hace su primer pedido — no hace falta darlos de alta a mano."
          action={{ href: '/admin/qr', label: 'Comparte tu código QR' }}
        />
      ) : (
        <Card className="overflow-hidden p-0">
          {/* Header */}
          <div className="customers-head" style={{ padding: '10px 18px', borderBottom: '1px solid var(--u-hair)' }}>
            {['Cliente', 'Pedidos', 'Total', 'Frecuencia', 'Último'].map((h) => (
              <div key={h} className="adm-label">{h}</div>
            ))}
          </div>

          {customers.map((c, i) => {
            const isSel = selected?.id === c.id;
            return (
              <div key={c.id} style={{ borderBottom: i < customers.length - 1 ? '1px solid var(--u-hair)' : 'none' }}>
                <Link
                  href={isSel ? href({ page: page > 1 ? page : undefined }) : href({ page: page > 1 ? page : undefined, c: c.id })}
                  scroll={false}
                  className="customers-row press"
                  style={{
                    padding: '13px 18px', textDecoration: 'none',
                    background: isSel ? 'color-mix(in srgb, var(--u-text) 5%, transparent)' : 'transparent',
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 600, fontSize: 14, color: 'var(--u-text)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {c.name}
                    </div>
                    <div className="t-mono" style={{ fontSize: 11, color: 'var(--u-text-4)', marginTop: 2 }}>{c.phone}</div>
                    {/* En el teléfono las columnas se esconden y quedaban dos
                        números sueltos («1  Q88.50»): aquí van con su palabra
                        (auditoría 2026-10-02, CLI-01). */}
                    <div className="customers-meta" style={{ fontSize: 12, marginTop: 4, color: sinVenir(c.last_order_at) ? 'var(--c-warn)' : 'var(--u-text-3)', fontWeight: sinVenir(c.last_order_at) ? 600 : 400 }}>
                      {c.total_orders === 1 ? '1 pedido' : `${c.total_orders} pedidos`}
                      {c.last_order_at ? ` · último ${fmtDate(c.last_order_at, timezone)}` : ''}
                    </div>
                  </div>
                  <div className="t-mono" style={{ fontSize: 13, color: 'var(--u-text)' }}>{c.total_orders}</div>
                  <div className="t-mono" style={{ fontSize: 13, color: 'var(--u-text)' }}>{fmtQ(Number(c.total_spent))}</div>
                  <div style={{ fontSize: 12, color: 'var(--u-text-2)' }}>{frequencyLabel(c)}</div>
                  <div style={{ fontSize: 12, color: 'var(--u-text-3)' }}>{fmtDate(c.last_order_at, timezone)}</div>
                </Link>

                {/* Detalle: historial del cliente seleccionado */}
                {isSel && (
                  <div style={{ padding: '4px 18px 16px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {/* Volver a traer al cliente: un toque abre WhatsApp con un
                        saludo ya escrito (auditoría 2026-10-02, CLI-06). */}
                    {waDigits(c.phone) && (
                      <div>
                        <Button
                          render={
                            <a
                              href={`https://wa.me/${waDigits(c.phone)}?text=${encodeURIComponent(
                                `¡Hola ${c.name.split(' ')[0]}! Te escribimos de ${restaurantName || 'tu restaurante de confianza'}.`,
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                            />
                          }
                          variant="secondary"
                          size="sm"
                          className="rounded-adm-full"
                        >
                          <Icon name="whatsapp" size={14} /> Escribir por WhatsApp
                        </Button>
                      </div>
                    )}
                    {c.default_address && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontSize: 12, color: 'var(--u-text-3)' }}>
                        <Icon name="mapPin" size={13} />
                        {c.default_address}{c.default_zone ? ` · ${c.default_zone}` : ''}
                      </div>
                    )}
                    {selectedOrders.length === 0 ? (
                      <div style={{ fontSize: 12, color: 'var(--u-text-4)' }}>
                        Sin pedidos enlazados aún (los anteriores a esta función no se enlazan).
                      </div>
                    ) : (
                      selectedOrders.map((o) => (
                        <Card key={o.id} className="flex flex-wrap items-center gap-3 p-3">
                          <span className="t-mono" style={{ fontSize: 12, fontWeight: 600, color: 'var(--u-text)' }}>{o.order_number}</span>
                          <span style={{ fontSize: 11, color: 'var(--u-text-3)' }}>{fmtDate(o.created_at, timezone)}</span>
                          <span style={{ fontSize: 11, color: 'var(--u-text-3)' }}>
                            {o.order_type === 'DELIVERY' ? `A domicilio${o.delivery_zone ? ` · ${o.delivery_zone}` : ''}` : 'Para llevar'}
                          </span>
                          <span
                            style={{
                              fontSize: 11, fontWeight: 700, padding: '2px 8px', borderRadius: 'var(--radius-full)',
                              background: o.status === 'CANCEL' ? 'var(--c-danger-bg)' : 'color-mix(in srgb, var(--u-text) 6%, transparent)',
                              color: o.status === 'CANCEL' ? 'var(--c-danger)' : 'var(--u-text-3)',
                            }}
                          >
                            {STATUS_ES[o.status] ?? o.status}
                          </span>
                          <span className="t-mono" style={{ marginLeft: 'auto', fontSize: 13, fontWeight: 600, color: 'var(--u-text)' }}>
                            {fmtQ(Number(o.total))}
                          </span>
                        </Card>
                      ))
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </Card>
      )}

      {/* Exportar: en el teléfono, al pie; en escritorio va en la fila. */}
      {customers.length > 0 && (
        <div className="flex justify-center md:hidden"><ClientesExportButton restaurantId={restaurantId} /></div>
      )}

      {totalPages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 14, paddingTop: 4 }}>
          {page > 1 ? (
            <Button render={<Link href={pageHref(page - 1)} />} variant="secondary" size="sm" className="rounded-adm-full">← Anteriores</Button>
          ) : (
            <Button variant="secondary" size="sm" className="rounded-adm-full" disabled>← Anteriores</Button>
          )}
          <span style={{ fontSize: 12, color: 'var(--u-text-3)' }}>Página {page} de {totalPages}</span>
          {page < totalPages ? (
            <Button render={<Link href={pageHref(page + 1)} />} variant="secondary" size="sm" className="rounded-adm-full">Siguientes →</Button>
          ) : (
            <Button variant="secondary" size="sm" className="rounded-adm-full" disabled>Siguientes →</Button>
          )}
        </div>
      )}
      </>}
    </div>
  );
}
