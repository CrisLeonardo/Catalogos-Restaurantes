import { notFound } from 'next/navigation';
import { CobrosDelCliente, NuevoCobro } from '@/components/super/control/cobro';
import PlanDelCliente, { Acuerdos } from '@/components/super/control/plan';
import { AvisoDeLectura, Eti } from '@/components/super/control/piezas';
import { computeSuggestedFee, getBillingConfig, getEffectivePlanPricing, getInvoices, getPricingSettings } from '@/lib/db/billing';
import { comprobantesPorRevisar } from '@/lib/db/comprobantes';
import { getControl } from '@/lib/db/control';
import { getRestaurantFullById } from '@/lib/db/super-admin';
import { cobroEnFila } from '@/lib/super/cobros';

export const dynamic = 'force-dynamic';
export const metadata = { title: 'Plan y cobro — Leogin' };

export default async function FichaCobroPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [row, { clientes }, cobro, cobros, vigente, ajustes, precios, revisar] = await Promise.all([
    getRestaurantFullById(id), getControl(), getBillingConfig(id), getInvoices(id), computeSuggestedFee(id), getPricingSettings(), getEffectivePlanPricing(), comprobantesPorRevisar(),
  ]);
  const c = clientes.find((x) => x.id === id);
  if (!row || !c) notFound();
  const local = { id, nombre: c.nombre, whatsapp: c.whatsapp };
  const enviados = new Map(revisar.items.filter((x) => x.restaurantId === id).flatMap((x) => x.invoiceIds.map((i) => [i, x.createdAt] as const)));
  // Los formularios guardan lo que se escribió: si el dato cambia, se rearman.
  const version = `${cobro?.updated_at ?? ''}-${c.plan}`;

  return (
    <>
      <AvisoDeLectura fallos={revisar.estado === 'error' ? ['si mandó comprobante'] : []} />
      <Eti accion={<NuevoCobro local={local} mensualidad={cobro?.monthly_fee ?? 0} implementacion={cobro?.setup_fee ?? 0} moneda={c.moneda} />}>Cobros</Eti>
      <CobrosDelCliente
        local={local} cobros={cobros.map((i) => cobroEnFila(i, enviados))}
        vacio={c.etapa === 'prueba' ? 'El primero sale cuando confirme su plan.' : c.etapa === 'gratis' ? 'Su plan no se paga.' : undefined}
      />
      <Eti>Plan</Eti>
      <PlanDelCliente key={version} id={id} nombre={c.nombre} plan={c.plan} modulos={(row.modules as Record<string, boolean> | null) ?? {}} precios={precios} cobro={cobro} />
      <Eti>Acuerdos con este cliente</Eti>
      <Acuerdos key={`a-${version}`} id={id} cobro={cobro} vigente={vigente} planNombre={c.planNombre} plan={c.plan} gracia={ajustes.graceDays} />
    </>
  );
}
