'use client';

/* ============================================================
   SEGUIMIENTO DE ENCARGO EN VIVO — /encargo/[token]
   ------------------------------------------------------------
   Comparte el mismo sistema visual, proporciones y línea de tiempo
   que `OrderTracker` (`/pedido/[token]`): cabecera editorial con
   folio en cifra monoespaciada, tarjetas sólidas del tema, pasos
   reales con hora y actualización automática en segundo plano.
   ============================================================ */

import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import AssetImage from '@/components/asset-image';
import { Icon } from '@/components/icons-carta';
import { PrimaryButton } from '@/components/menu/ui';
import { useThemeConfig, useText } from '@/lib/theme/context';
import { buildThemeVars, formatPriceCarta } from '@/lib/theme/resolve';
import { useTenantPrefix } from '@/lib/tenant-client';
import { confirmarPropuestaCliente, leerEncargoPublico } from '@/lib/actions/encargos';
import { formatearFechaEncargo, limpiarTelefonoWa } from '@/lib/encargos/fechas';
import type { EncargoPublico } from '@/lib/db/encargos';

const SOLIDA: React.CSSProperties = {
  background: 'color-mix(in srgb, var(--u-text) 6%, var(--brand-bg))',
  border: '1px solid var(--u-hair-2)',
  borderRadius: 18,
};

const hhmm = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('es-GT', { hour: '2-digit', minute: '2-digit', hour12: false }) : null;

export default function EncargoTracker({
  token,
  restaurantId,
  initialEncargo,
  whatsapp,
}: {
  token: string;
  restaurantId: string;
  initialEncargo: EncargoPublico;
  whatsapp: string | null;
}) {
  const config = useThemeConfig();
  const vars = buildThemeVars(config);
  const backHref = useTenantPrefix('/?vista=encargos');
  const titleT = useText('heading', 'trackingTitle');
  const [encargo, setEncargo] = useState<EncargoPublico>(initialEncargo);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  // Sondeo ligero cada 10 s mientras siga abierto (sin terminar ni descartarse).
  useEffect(() => {
    if (encargo.estado === 'ENTREGADO' || encargo.estado === 'DESCARTADO') return;
    let cancelado = false;
    const tick = async () => {
      if (cancelado || document.hidden) return;
      const fresco = await leerEncargoPublico(token, restaurantId).catch(() => null);
      if (!cancelado && fresco) setEncargo(fresco);
    };
    const id = setInterval(tick, 10_000);
    const alVolver = () => {
      if (!document.hidden) void tick();
    };
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      cancelado = true;
      clearInterval(id);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, [token, restaurantId, encargo.estado]);

  const folioStr = `#E-${String(encargo.folio).padStart(3, '0')}`;
  const fechaFmt = formatearFechaEncargo(encargo.fechaEntrega);
  const waNum = limpiarTelefonoWa(whatsapp);
  const waHref = waNum
    ? `https://wa.me/${waNum}?text=${encodeURIComponent(
        `Hola, escribo por mi encargo ${folioStr} (${encargo.tituloReferencia}) para el ${fechaFmt.larga}.`,
      )}`
    : null;

  function confirmar() {
    setError(null);
    startTransition(async () => {
      const res = await confirmarPropuestaCliente({ token, restaurantId, cotizadoAt: encargo.cotizadoAt });
      if (!res.ok) {
        // Lo más probable es que la propuesta cambiara: se enseña la vigente.
        const fresco = await leerEncargoPublico(token, restaurantId).catch(() => null);
        if (fresco) setEncargo(fresco);
        setError(res.error);
        return;
      }
      setEncargo((prev) => ({
        ...prev,
        estado: 'CONFIRMADO',
        confirmadoAt: new Date().toISOString(),
      }));
    });
  }

  const pasos: Array<{
    clave: string;
    icono: string;
    label: string;
    detalle?: string;
    hora: string | null;
    estado: 'hecho' | 'activo' | 'pendiente';
  }> = [
    {
      clave: 'solicitud',
      icono: 'receipt',
      label: 'Solicitud recibida',
      detalle:
        encargo.estado === 'POR_COTIZAR'
          ? `${config.brandName || 'El local'} está revisando disponibilidad e importe.`
          : undefined,
      hora: encargo.createdAt,
      estado: encargo.estado === 'POR_COTIZAR' ? 'activo' : 'hecho',
    },
    {
      clave: 'propuesta',
      icono: 'tag',
      label:
        encargo.precioAcordado != null
          ? `Propuesta: ${formatPriceCarta(encargo.precioAcordado, config)}`
          : 'Cotización del establecimiento',
      detalle:
        encargo.estado === 'COTIZADO'
          ? 'Revisa abajo las condiciones y confirma para apartar tu fecha.'
          : undefined,
      hora: encargo.cotizadoAt,
      estado:
        encargo.estado === 'POR_COTIZAR'
          ? 'pendiente'
          : encargo.estado === 'COTIZADO'
            ? 'activo'
            : 'hecho',
    },
    {
      clave: 'confirmado',
      icono: 'checkCircle',
      label: `Agendado para el ${fechaFmt.corta}`,
      detalle:
        encargo.estado === 'CONFIRMADO'
          ? encargo.anticipoRecibido
            ? 'Fecha apartada · anticipo registrado.'
            : `Apartado${encargo.horaEntrega ? ` para las ${encargo.horaEntrega.replace(/\.$/, '')}` : ''}.`
          : undefined,
      hora: encargo.confirmadoAt,
      estado:
        encargo.estado === 'CONFIRMADO'
          ? 'activo'
          : encargo.estado === 'ENTREGADO'
            ? 'hecho'
            : 'pendiente',
    },
    {
      clave: 'entregado',
      icono: 'bag',
      label: 'Entregado',
      hora: encargo.entregadoAt,
      estado: encargo.estado === 'ENTREGADO' ? 'activo' : 'pendiente',
    },
  ];

  return (
    <div style={{ ...vars, minHeight: '100dvh', background: 'var(--brand-bg)', color: 'var(--u-text)' }}>
      <main
        className="anim-fade-up themed-type"
        style={{ width: '100%', maxWidth: 440, margin: '0 auto', padding: '24px 16px 80px' }}
      >
        <div style={{ marginBottom: 20 }}>
          <Link
            href={backHref}
            className="press t-mute"
            style={{
              fontSize: 13,
              textDecoration: 'none',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
              marginBottom: 4,
              minHeight: 'var(--m-tap, 44px)',
            }}
          >
            <Icon name="chevronLeft" size={16} /> Volver a la galería
          </Link>

          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <h1 className="t-display" style={{ ...titleT.vars, fontSize: 28 * titleT.size, margin: 0 }}>
              Tu encargo
            </h1>
            <span className="t-mono" style={{ fontSize: 15, fontWeight: 700, color: 'var(--u-text-2)' }}>
              {folioStr}
            </span>
          </div>

          {encargo.estado !== 'ENTREGADO' && encargo.estado !== 'DESCARTADO' && (
            <p className="t-serif" style={{ fontStyle: 'italic', fontSize: 15, color: 'var(--u-text-2)', margin: '6px 0 0' }}>
              Esta página se actualiza sola cuando {config.brandName || 'el local'} responda.
            </p>
          )}
        </div>

        {/* Propuesta destacada lista para confirmar */}
        {encargo.estado === 'COTIZADO' && encargo.precioAcordado != null && (
          <section
            style={{
              ...SOLIDA,
              borderColor: 'var(--brand-accent)',
              padding: '16px 18px',
              marginBottom: 18,
              display: 'flex',
              flexDirection: 'column',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: 'var(--u-text)' }}>Importe propuesto</span>
              <span className="ct-price" style={{ fontSize: 22, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                {formatPriceCarta(encargo.precioAcordado, config)}
              </span>
            </div>

            {encargo.notaRestaurante && (
              <p style={{ margin: 0, fontSize: 13, lineHeight: 1.5, color: 'var(--u-text-2)' }}>
                {encargo.notaRestaurante}
              </p>
            )}

            {error && (
              <p role="alert" style={{ margin: 0, fontSize: 13, fontWeight: 600, color: 'var(--c-danger)' }}>
                {error}
              </p>
            )}

            <PrimaryButton disabled={pendiente} onClick={confirmar}>
              {pendiente
                ? 'Confirmando…'
                : `Confirmar encargo · ${formatPriceCarta(encargo.precioAcordado, config)}`}
            </PrimaryButton>
          </section>
        )}

        {/* Estado descartado */}
        {encargo.estado === 'DESCARTADO' ? (
          <div style={{ ...SOLIDA, padding: '22px 20px', textAlign: 'center', marginBottom: 18 }}>
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: '50%',
                margin: '0 auto 12px',
                display: 'grid',
                placeItems: 'center',
                background: 'var(--c-danger-bg)',
                color: 'var(--c-danger)',
              }}
            >
              <Icon name="x" size={24} />
            </div>
            <div style={{ fontWeight: 700, fontSize: 17 }}>Encargo sin confirmar</div>
            <p style={{ fontSize: 13, color: 'var(--u-text-3)', lineHeight: 1.5, margin: '8px auto 0', maxWidth: 300 }}>
              Si quieres consultar otra fecha o ajustar tu idea, escríbenos por WhatsApp.
            </p>
          </div>
        ) : (
          /* Línea de tiempo idéntica al seguimiento de pedidos */
          <ol
            style={{
              ...SOLIDA,
              listStyle: 'none',
              margin: '0 0 18px',
              padding: '20px 18px',
              display: 'flex',
              flexDirection: 'column',
            }}
            aria-label="Estado del encargo"
          >
            {pasos.map((paso, i) => {
              const done = paso.estado === 'hecho';
              const active = paso.estado === 'activo';
              const last = i === pasos.length - 1;
              const hora = hhmm(paso.hora);
              return (
                <li key={paso.clave} aria-current={active ? 'step' : undefined} style={{ display: 'flex', gap: 14 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 13,
                        display: 'grid',
                        placeItems: 'center',
                        flexShrink: 0,
                        background: active ? 'var(--u-text)' : done ? 'var(--surface-strong, var(--surface-2))' : 'var(--brand-bg)',
                        color: active ? 'var(--brand-bg)' : done || active ? 'var(--u-text)' : 'var(--u-text-4)',
                        border: `1px solid ${active ? 'transparent' : 'var(--u-hair)'}`,
                      }}
                    >
                      <Icon name={done ? 'check' : paso.icono} size={17} strokeWidth={done ? 2.6 : 1.5} />
                    </div>
                    {!last && (
                      <div
                        style={{
                          width: 2,
                          flex: 1,
                          minHeight: 22,
                          margin: '4px 0',
                          borderRadius: 2,
                          background: done ? 'var(--u-text-3)' : 'var(--u-hair)',
                        }}
                      />
                    )}
                  </div>
                  <div style={{ paddingTop: 8, paddingBottom: last ? 0 : 14, flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                      <span
                        style={{
                          fontWeight: active ? 700 : 600,
                          fontSize: 14,
                          color: active ? 'var(--u-text)' : done ? 'var(--u-text-2)' : 'var(--u-text-4)',
                        }}
                      >
                        {paso.label}
                      </span>
                      {hora && (
                        <span className="t-mono" style={{ fontSize: 12, color: 'var(--u-text-3)' }}>
                          {hora}
                        </span>
                      )}
                    </div>
                    {paso.detalle && (
                      <div style={{ fontSize: 13, color: 'var(--u-text-2)', marginTop: 2, lineHeight: 1.45 }}>
                        {paso.detalle}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}

        {/* Resumen del encargo */}
        <section style={{ ...SOLIDA, padding: '14px 16px', marginBottom: 16 }}>
          <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
            {encargo.imagenReferencia && (
              <div
                style={{
                  position: 'relative',
                  width: 56,
                  height: 56,
                  borderRadius: 12,
                  overflow: 'hidden',
                  flexShrink: 0,
                  background: 'var(--surface-2)',
                  border: '1px solid var(--u-hair)',
                }}
              >
                <AssetImage src={encargo.imagenReferencia} alt={encargo.tituloReferencia} fill sizes="64px" style={{ objectFit: 'cover' }} />
              </div>
            )}
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ fontSize: 15, fontWeight: 700 }}>{encargo.tituloReferencia}</div>
              <div style={{ fontSize: 13, color: 'var(--u-text-2)', marginTop: 2 }}>
                {fechaFmt.larga}
                {encargo.horaEntrega ? ` · ${encargo.horaEntrega}` : ''} ·{' '}
                {encargo.tipoEntrega === 'DELIVERY' ? 'A domicilio' : 'Para recoger'}
              </div>
            </div>
          </div>

          {(encargo.porciones || encargo.detallesCliente || (encargo.notaRestaurante && encargo.estado !== 'COTIZADO')) && (
            <div
              style={{
                marginTop: 12,
                paddingTop: 12,
                borderTop: '1px solid var(--u-hair)',
                fontSize: 13,
                lineHeight: 1.5,
                color: 'var(--u-text-2)',
                display: 'flex',
                flexDirection: 'column',
                gap: 4,
              }}
            >
              {encargo.porciones && (
                <div>
                  <strong style={{ color: 'var(--u-text)' }}>Porciones:</strong> {encargo.porciones}
                </div>
              )}
              {encargo.detallesCliente && (
                <div>
                  <strong style={{ color: 'var(--u-text)' }}>Detalles:</strong> {encargo.detallesCliente}
                </div>
              )}
              {encargo.notaRestaurante && encargo.estado !== 'COTIZADO' && (
                <div>
                  <strong style={{ color: 'var(--u-text)' }}>Condiciones:</strong> {encargo.notaRestaurante}
                </div>
              )}
            </div>
          )}
        </section>

        {waHref && (
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="press"
            style={{
              ...SOLIDA,
              minHeight: 48,
              padding: '0 16px',
              borderRadius: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              fontSize: 14,
              fontWeight: 600,
              color: 'var(--u-text)',
              textDecoration: 'none',
            }}
          >
            <Icon name="whatsapp" size={17} /> Consultar por WhatsApp
          </a>
        )}
      </main>
    </div>
  );
}
