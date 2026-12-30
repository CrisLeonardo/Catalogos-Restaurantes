'use client';

import { useState, useTransition } from 'react';
import { Icon } from '@/components/icons';
import { saveOrdersAndCurrency } from '@/lib/actions/restaurant';
import Link from '@/components/admin/panel-link';
import PlanoLocal from '@/components/admin/salon/plano/plano-local';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import type { ThemeConfig } from '@/lib/theme/defaults';
import { planoAutomatico } from '@/lib/plano-dibujo';
import { hayPlano, nivelesConMesas } from '@/lib/servicio/plano-salon';
import type { VistaEnPlano } from '@/lib/servicio/plano-estado';
import SaveBar, { type SaveStatus } from '@/components/admin/save-bar';
import { fmtMoney } from '@/lib/money';
import { useValueDirty } from '@/lib/use-form-dirty';
import { mesasEnPalabras } from '@/lib/impresos';
import { MAX_NUMERO_MESA } from '@/lib/mesa-valida';
import { ListRow } from '@/components/ui/list-row';

type Patch = Pick<ThemeConfig,
  'orderTypes' | 'dineInTableCount' | 'dineInCourseOptions' |
  'tipEnabled' | 'tipPercent' | 'acceptsCard' |
  'currencySymbol' | 'currencyPosition' | 'locale' | 'animations'
> & Partial<Pick<ThemeConfig, 'pedidoDeMesa' | 'pasoLimpieza'>>;

interface Props {
  restaurantId: string;
  config: Patch;
  /** El plano guardado. Aquí solo se enseña: se acomoda en Pedidos › Mesas. */
  floorPlan?: ThemeConfig['floorPlan'];
  cupoMesas: number | 'unlimited';
  /** Mesas con cuenta abierta (ficha 2.8): no se quitan sin resolverlas. */
  ocupadas?: { n: number; total: number }[];
}

function toggleIn<T>(arr: T[], val: T, on: boolean): T[] {
  const has = arr.includes(val);
  if (on && !has) return [...arr, val];
  if (!on && has) return arr.filter((x) => x !== val);
  return arr;
}

const MESA_LIBRE: VistaEnPlano = { tono: 'libre', dice: '', corto: '', tiempo: null, gente: 0, pide: false };

/** El plano tal como sale en Mesas. Mientras nadie lo acomode, se dibuja solo. */
function MuestraDelPlano({ floorPlan, mesas }: { floorPlan: ThemeConfig['floorPlan'] | null; mesas: number }) {
  const numeros = Array.from({ length: Math.max(0, mesas) }, (_, i) => i + 1);
  const propio = floorPlan && hayPlano(floorPlan) ? floorPlan : null;
  const plano = propio ?? planoAutomatico(numeros);
  const niveles = nivelesConMesas(plano);
  const sinLugar = propio ? numeros.filter((n) => !propio.tables.some((t) => t.n === n)).length : 0;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <div>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--u-text)', marginBottom: 3 }}>Plano del salón</div>
          <div style={{ fontSize: 12, color: 'var(--u-text-4)', lineHeight: 1.4 }}>
            {!propio ? 'Se dibujó solo. Acomódalo para que se parezca a tu local.'
              : sinLugar > 0 ? `${sinLugar === 1 ? 'Falta 1 mesa' : `Faltan ${sinLugar} mesas`} por poner en el plano.`
                : niveles.length > 1 ? niveles.map((l) => l.name).join(' · ') : 'Así se ve en Pedidos › Mesas.'}
          </div>
        </div>
        <Button render={<Link href="/admin/mesas?acomodar=1" />} nativeButton={false} variant="outline" className="shrink-0">
          Acomodar
        </Button>
      </div>
      <div style={{ height: 240, display: 'flex' }} className="adm-muestra-plano">
        <PlanoLocal
          plano={plano} nivel={niveles[0]?.id ?? plano.levels[0]?.id ?? ''} tamInicial={{ w: 600, h: 240 }}
          mesas={numeros.map((n) => ({ n, vista: MESA_LIBRE, descripcion: `Mesa ${n}` }))}
          etiqueta={`Plano con ${mesas} ${mesas === 1 ? 'mesa' : 'mesas'}`}
        />
      </div>
    </div>
  );
}

export default function TablesPanel({ restaurantId, config: initial, floorPlan, cupoMesas, ocupadas = [] }: Props) {
  const [patch, setPatch] = useState<Patch>(initial);
  /** Las que hay de verdad: solo esas tienen código que imprimir. */
  const [guardadas, setGuardadas] = useState({ total: initial.orderTypes.includes('dine_in') ? initial.dineInTableCount : 0, nuevas: [] as number[] });
  const [isPending, start] = useTransition();
  const [status, setStatus] = useState<SaveStatus>(null);
  const { dirty, markSaved } = useValueDirty(patch);

  const dineInEnabled = patch.orderTypes.includes('dine_in');

  function set<K extends keyof Patch>(k: K, v: Patch[K]) {
    setPatch((p) => ({ ...p, [k]: v }));
  }

  /* Ficha 2.8 (R27.2): bajar el número de mesas no puede dejar fuera una
     mesa con cuenta abierta, y los QR de las que salen dejan de servir. */
  const ocupadasFuera = ocupadas.filter((o) => o.n > patch.dineInTableCount);
  const qrQueSalen = patch.dineInTableCount < initial.dineInTableCount
    ? Array.from({ length: initial.dineInTableCount - patch.dineInTableCount }, (_, i) => patch.dineInTableCount + i + 1)
    : [];

  function save() {
    if (ocupadasFuera.length) {
      setStatus({ error: `La mesa ${ocupadasFuera.map((o) => o.n).join(', ')} tiene una cuenta abierta: ciérrala antes de quitarla.` });
      return;
    }
    setStatus(null);
    start(async () => {
      const res = await saveOrdersAndCurrency({ restaurantId, patch });
      if (res.error) { setStatus({ error: res.error }); return; }
      markSaved();
      setStatus({ saved: true });
      const total = dineInEnabled ? patch.dineInTableCount : 0;
      // Las que se acaban de agregar: son las que faltan por imprimir.
      setGuardadas((g) => ({ total, nuevas: g.total && total > g.total ? Array.from({ length: total - g.total }, (_, i) => g.total + i + 1) : [] }));
    });
  }

  return (
    <div className="adm-w-read" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* ── Configuración ── */}
      <Card className="flex flex-col gap-3.5 p-4.5">
        <div className="adm-label">Configuración</div>

        <ListRow className="min-h-0 p-0" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14 }}>
          <div>
            <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--u-text)', marginBottom: 3 }}>Comer en local</div>
            <div style={{ fontSize: 12, color: 'var(--u-text-4)', lineHeight: 1.4 }}>
              Activa el modo mesa para que los clientes pidan desde su mesa.
            </div>
          </div>
          <Switch
            aria-label="Comer en local"
            checked={dineInEnabled}
            onCheckedChange={(on) => { set('orderTypes', toggleIn(patch.orderTypes, 'dine_in', on)); }}
          />
        </ListRow>

        {/* El pedido de la mesa (auditoría «La carta que vende», migración 190). */}
        {dineInEnabled && (
          <ListRow className="min-h-0 p-0" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, paddingTop: 12, borderTop: '1px solid var(--u-hair)' }}>
            <div>
              <div style={{ fontSize: 13, color: 'var(--u-text-2)', fontWeight: 500 }}>Pedido de la mesa</div>
              <div style={{ fontSize: 12, color: 'var(--u-text-4)', marginTop: 2, lineHeight: 1.4 }}>
                Cada quien suma lo suyo desde su teléfono y uno lo manda a cocina como un solo pedido.
              </div>
            </div>
            <Switch
              aria-label="Pedido de la mesa"
              checked={patch.pedidoDeMesa === true}
              onCheckedChange={(on) => set('pedidoDeMesa', on)}
            />
          </ListRow>
        )}

        {/* El paso de limpieza se mudó a Ajustes › Pedidos y cobro › «¿Cómo
            trabaja tu equipo?» (2026-12-12): es parte de cómo se atiende,
            junto a quién entrega y si cocina tiene pantalla. */}
        {dineInEnabled && (
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
            paddingTop: 12, borderTop: '1px solid var(--u-hair)',
          }}>
            <div>
              <div style={{ fontSize: 13, color: 'var(--u-text-2)', fontWeight: 500 }}>Número de mesas</div>
              <div style={{ fontSize: 12, color: 'var(--u-text-4)', marginTop: 2 }}>
                {cupoMesas === 'unlimited' ? 'Cada mesa tiene su propio código QR' : `Tu plan incluye hasta ${cupoMesas} mesas con QR`}
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8.5 text-[18px]"
                aria-label="Quitar una mesa"
                disabled={patch.dineInTableCount <= 1}
                onClick={() => set('dineInTableCount', Math.max(1, patch.dineInTableCount - 1))}
              >
                −
              </Button>
              <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--u-text)', minWidth: 30, textAlign: 'center' }}>
                {patch.dineInTableCount}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                className="size-8.5 text-[18px]"
                aria-label="Agregar una mesa"
                disabled={patch.dineInTableCount >= (cupoMesas === 'unlimited' ? MAX_NUMERO_MESA : cupoMesas)}
                onClick={() => set('dineInTableCount', patch.dineInTableCount + 1)}
              >
                +
              </Button>
            </div>
          </div>
        )}
        {dineInEnabled && (ocupadasFuera.length > 0 || qrQueSalen.length > 0) && (
        <div role="alert" style={{
          padding: '10px 12px', borderRadius: 12, fontSize: 13, lineHeight: 1.45,
          background: 'var(--c-warn-bg)', color: 'var(--u-text-2)',
        }}>
          {ocupadasFuera.map((o) => (
            <p key={o.n} style={{ margin: '0 0 4px' }}>
              <strong style={{ color: 'var(--u-text)' }}>La mesa {o.n} tiene una cuenta abierta ({fmtMoney(o.total)}):</strong> ciérrala antes de quitarla.
            </p>
          ))}
          {qrQueSalen.length > 0 && (
            <p style={{ margin: 0 }}>
              {qrQueSalen.length === 1 ? `El QR de la mesa ${qrQueSalen[0]} dejará de servir.` : `Los QR de las mesas ${qrQueSalen[0]} a ${qrQueSalen[qrQueSalen.length - 1]} dejarán de servir.`}
            </p>
          )}
        </div>
      )}

        {dineInEnabled && (
          <div style={{ paddingTop: 14, borderTop: '1px solid var(--u-hair)' }}>
            <MuestraDelPlano floorPlan={floorPlan ?? null} mesas={patch.dineInTableCount} />
          </div>
        )}

      </Card>
      <SaveBar dirty={dirty} pending={isPending} status={status} onSave={save} />

      {/* Los códigos se imprimen en su lugar, con diseño y tamaño (2026-12-28). */}
      {dineInEnabled && guardadas.total > 0 && (
        <Link
          href={`/admin/ajustes/salon/codigos${guardadas.nuevas.length ? `?mesas=${guardadas.nuevas.join(',')}` : ''}`}
          className="press flex min-h-14 items-center gap-3 rounded-[18px] border border-adm-border bg-adm-card px-4 py-3 text-adm-text no-underline hover:bg-adm-card-hover"
        >
          <span className="min-w-0 flex-1">
            <span className="block text-[14px] font-semibold">
              {guardadas.nuevas.length === 0 ? 'Códigos QR de tus mesas'
                : `Imprimir ${guardadas.nuevas.length === 1 ? 'el código de la mesa' : 'los códigos de las mesas'} ${mesasEnPalabras(guardadas.nuevas)}`}
            </span>
            <span className="mt-0.5 block text-[12px] text-adm-text-3">Cada uno con su número, en el tamaño que quieras</span>
          </span>
          <Icon name="chevronRight" size={16} className="text-adm-text-3" />
        </Link>
      )}
    </div>
  );
}
