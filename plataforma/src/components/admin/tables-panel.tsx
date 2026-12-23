'use client';

import { useState, useTransition } from 'react';
import { Icon } from '@/components/icons';
import { saveOrdersAndCurrency } from '@/lib/actions/restaurant';
import { stableTableUrl } from '@/lib/tenant';
import { useToastManager } from '@/components/ui/toast';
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
import { MAX_NUMERO_MESA } from '@/lib/mesa-valida';

type Patch = Pick<ThemeConfig,
  'orderTypes' | 'dineInTableCount' | 'dineInCourseOptions' |
  'tipEnabled' | 'tipPercent' | 'acceptsCard' |
  'currencySymbol' | 'currencyPosition' | 'locale' | 'animations'
> & Partial<Pick<ThemeConfig, 'pedidoDeMesa' | 'pasoLimpieza'>>;

interface Props {
  restaurantId: string;
  /** Va en el QR de cada mesa: /m/<slug>/<mesa>. */
  slug: string;
  menuUrl: string | null;
  config: Patch;
  /** El plano guardado. Aquí solo se enseña: se acomoda en Pedidos › Mesas. */
  floorPlan?: ThemeConfig['floorPlan'];
  cupoMesas: number | 'unlimited';
  /** Para la hoja de QR imprimible. */
  restaurantName?: string;
  /** Mesas con cuenta abierta (ficha 2.8): no se quitan sin resolverlas. */
  ocupadas?: { n: number; total: number }[];
}

/** Cuántos QR se ven antes de «Ver los N»: el PDF cubre la descarga de todos. */
const QR_PREVIEW = 8;

function toggleIn<T>(arr: T[], val: T, on: boolean): T[] {
  const has = arr.includes(val);
  if (on && !has) return [...arr, val];
  if (!on && has) return arr.filter((x) => x !== val);
  return arr;
}

function TableQRCard({ tableNumber, slug }: { tableNumber: number; slug: string }) {
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const toast = useToastManager();
  // Link ESTABLE corto (/m/<slug>/<mesa>, no la URL del subdominio): sigue
  // funcionando aunque el restaurante cambie de slug — ver stableTableUrl.
  const tableUrl = stableTableUrl(slug, tableNumber);
  const qrSrc = `/api/qr?url=${encodeURIComponent(tableUrl)}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(tableUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback: seleccionar texto
    }
  }

  async function downloadPng() {
    setDownloading(true);
    let downloaded = false;
    try {
      const res = await fetch(qrSrc);
      const svgBlob = await res.blob();
      const svgUrl = URL.createObjectURL(svgBlob);
      await new Promise<void>((resolve) => {
        const img = new window.Image();
        img.onload = () => {
          const size = 480;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d')!;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, size, size);
          ctx.drawImage(img, 0, 0, size, size);
          canvas.toBlob((blob) => {
            if (blob) {
              const blobUrl = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = blobUrl;
              a.download = `mesa-${tableNumber}.png`;
              a.click();
              URL.revokeObjectURL(blobUrl);
              downloaded = true;
            }
            URL.revokeObjectURL(svgUrl);
            resolve();
          }, 'image/png');
        };
        img.onerror = () => { URL.revokeObjectURL(svgUrl); resolve(); };
        img.src = svgUrl;
      });
    } catch {
      const a = document.createElement('a');
      a.href = qrSrc;
      a.download = `mesa-${tableNumber}.png`;
      a.click();
      downloaded = true;
    } finally {
      setDownloading(false);
      toast.add(downloaded
        ? { title: 'QR descargado', type: 'success' }
        : { title: 'No se pudo descargar el QR', type: 'error' });
    }
  }

  return (
    <div style={{
      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 9,
      padding: '14px 10px 12px',
      background: 'color-mix(in srgb, var(--u-text) 3%, transparent)',
      borderRadius: 'var(--radius-lg)',
      border: '1px solid var(--u-hair)',
    }}>
      <div style={{ background: '#fff', borderRadius: 'var(--radius-sm)', padding: 7, boxShadow: '0 1px 8px rgba(0,0,0,0.28)' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={qrSrc} alt={`Mesa ${tableNumber}`} width={96} height={96} style={{ display: 'block' }} />
      </div>
      <span style={{ fontWeight: 700, fontSize: 13, color: 'var(--u-text)' }}>Mesa {tableNumber}</span>

      {/* El enlace para NFC ya no se escribe entero en la tarjeta (9,5 px
          partidos en cuatro renglones): «Copiar enlace» lo copia (AJU-05). */}

      <div style={{ display: 'flex', gap: 6 }}>
        <Button
          onClick={copyLink}
          title={tableUrl}
          variant="outline"
          size="sm"
          className="h-auto rounded-adm-full px-2.5 py-1 text-[11px]"
          style={copied ? { background: 'var(--c-ok-bg)', color: 'var(--c-ok)', borderColor: 'transparent' } : undefined}
        >
          {copied ? '✓ Copiado' : 'Copiar enlace'}
        </Button>
        <Button
          onClick={downloadPng}
          disabled={downloading}
          variant="outline"
          size="sm"
          className="h-auto rounded-adm-full px-2.5 py-1 text-[11px]"
        >
          {downloading ? '…' : '↓ PNG'}
        </Button>
      </div>
    </div>
  );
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

export default function TablesPanel({ restaurantId, slug, menuUrl, config: initial, floorPlan, cupoMesas, restaurantName, ocupadas = [] }: Props) {
  const [patch, setPatch] = useState<Patch>(initial);
  const [showAllQr, setShowAllQr] = useState(false);
  const [sheetBusy, setSheetBusy] = useState(false);
  const qrToast = useToastManager();

  /* Todos los QR en un PDF A4, seis por hoja y con línea de corte. Usa la
     cantidad de mesas GUARDADA: un QR de una mesa que aún no existe en el
     servidor no lleva a ningún lado. */
  async function downloadSheet() {
    setSheetBusy(true);
    try {
      const { downloadTableQrSheet } = await import('@/lib/documents/table-qr-sheet');
      await downloadTableQrSheet({
        slug,
        restaurantName: restaurantName?.trim() || 'Tu restaurante',
        tableCount: initial.dineInTableCount,
      });
      qrToast.add({ title: 'PDF con los QR descargado', type: 'success' });
    } catch {
      qrToast.add({ title: 'No se pudo armar el PDF', description: 'Revisa tu conexión e inténtalo otra vez.', type: 'error' });
    } finally {
      setSheetBusy(false);
    }
  }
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
    });
  }

  return (
    <div className="adm-w-read" style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* ── Configuración ── */}
      <Card className="flex flex-col gap-3.5 p-4.5">
        <div className="adm-label">Configuración</div>

        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14 }}>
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
        </div>

        {/* El pedido de la mesa (auditoría «La carta que vende», migración 190). */}
        {dineInEnabled && (
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 14, paddingTop: 12, borderTop: '1px solid var(--u-hair)' }}>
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
          </div>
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
                {cupoMesas === 'unlimited' ? 'Se generará un QR por cada mesa' : `Tu plan incluye hasta ${cupoMesas} mesas con QR`}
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

      {/* ── QR por mesa ── */}
      {dineInEnabled && menuUrl ? (
        <div>
          <div style={{ marginBottom: 14, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
            <div style={{ flex: '1 1 260px' }}>
              <div style={{ fontSize: 15, fontWeight: 600, color: 'var(--u-text)', marginBottom: 4 }}>
                Códigos QR por mesa
              </div>
              <div style={{ fontSize: 12, color: 'var(--u-text-4)', lineHeight: 1.5 }}>
                Cada QR lleva al cliente al menú con su mesa ya elegida para el pedido.
                Descárgalos todos en una hoja lista para imprimir y recortar.
              </div>
            </div>
            <Button type="button" onClick={downloadSheet} disabled={sheetBusy} className="shrink-0 rounded-adm-full">
              <Icon name="download" size={15} /> {sheetBusy ? 'Armando el PDF…' : 'Descargar todos (PDF)'}
            </Button>
          </div>

          <div style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
            gap: 10,
          }}>
            {Array.from({ length: showAllQr ? patch.dineInTableCount : Math.min(patch.dineInTableCount, QR_PREVIEW) }, (_, i) => i + 1).map((n) => (
              <TableQRCard key={n} tableNumber={n} slug={slug} />
            ))}
          </div>
          {patch.dineInTableCount > QR_PREVIEW && (
            <div style={{ display: 'flex', justifyContent: 'center', marginTop: 12 }}>
              <Button type="button" variant="secondary" size="sm" className="rounded-adm-full" onClick={() => setShowAllQr((v) => !v)}>
                {showAllQr ? 'Ver menos' : `Ver los ${patch.dineInTableCount} QR`}
              </Button>
            </div>
          )}
        </div>
      ) : !dineInEnabled ? (
        <Card className="flex flex-col items-center gap-2.5 p-7 text-center">
          <Icon name="utensils" size={28} style={{ color: 'var(--u-text-4)' }} />
          <div style={{ fontSize: 13, color: 'var(--u-text-3)', fontWeight: 500 }}>
            Activa “Comer en local” y guarda para generar los QR por mesa.
          </div>
        </Card>
      ) : null}
    </div>
  );
}
