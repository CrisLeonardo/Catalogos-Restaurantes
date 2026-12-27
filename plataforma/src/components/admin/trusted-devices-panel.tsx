'use client';

/* Dispositivos de confianza del local (migración 112).
   El dueño ve qué aparatos reconoce su restaurante, autoriza el que tiene en
   la mano y decide si el PIN del personal vale SOLO en ellos. */

import { useActionState, useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { Card } from '@/components/ui/card';
import { Section } from '@/components/ui/section';
import { Button } from '@/components/ui/button';
import { getDeviceId, describeThisDevice } from '@/lib/device-id';
import { trustCurrentDevice, forgetDevice, setTrustedDevicePolicy, type DeviceState } from '@/lib/actions/devices';
import type { TrustedDevice } from '@/lib/auth/trusted-device';
import { haceTiempo } from '@/lib/dates';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useReauth } from '@/components/auth/reauth';

const timeAgo = (iso: string): string => haceTiempo(iso);

export default function TrustedDevicesPanel({ restaurantId, devices, requiresTrusted, direccion }: {
  restaurantId: string;
  devices: TrustedDevice[];
  requiresTrusted: boolean;
  /** Dónde se entra: lo que se abre en una tablet nueva. */
  direccion: string | null;
}) {
  const [thisDeviceId, setThisDeviceId] = useState<string | null>(null);
  const [thisDeviceLabel, setThisDeviceLabel] = useState('Este dispositivo');
  const { confirmSubmit, dialog } = useConfirm();
  // ACC-09: APAGAR el candado pide confirmar identidad (encenderlo no).
  const { reauthSubmit, dialog: reauthDialog } = useReauth();

  const [trustState, trustAction, trusting] = useActionState<DeviceState, FormData>(trustCurrentDevice, null);
  const [policyState, policyAction, savingPolicy] = useActionState<DeviceState, FormData>(setTrustedDevicePolicy, null);

  // El id vive en localStorage: solo se puede leer ya montado en el navegador.
  useEffect(() => {
    setThisDeviceId(getDeviceId());
    setThisDeviceLabel(describeThisDevice());
  }, []);


  const isThisTrusted = !!thisDeviceId && devices.some((d) => d.device_id === thisDeviceId);
  const error = (trustState && 'error' in trustState && trustState.error)
    || (policyState && 'error' in policyState && policyState.error)
    || null;

  return (
    <Section
      title="Dispositivos del local"
      aside={requiresTrusted ? (
        <span className="chip chip-ok" style={{ flexShrink: 0 }}>
          <Icon name="key" size={11} /> PIN protegido
        </span>
      ) : undefined}
    >
      <Card className="p-4.5 flex flex-col gap-3.5">
      <p style={{ fontSize: 12, color: 'var(--u-text-3)', margin: 0, lineHeight: 1.5 }}>
        En estos aparatos tu personal toca su nombre y marca su PIN.
        {!requiresTrusted && direccion && (
          <> Para agregar una tablet o una PC, abre ahí <strong style={{ color: 'var(--u-text)', overflowWrap: 'anywhere' }}>{direccion.replace(/^https?:\/\//, '')}</strong>,
            entra con cualquier PIN del equipo y marca «Es la tablet o la PC del local».</>
        )}
      </p>

      {/* Este aparato */}
      <div
        style={{
          display: 'flex', alignItems: 'center', gap: 11,
          padding: '11px 13px', borderRadius: 'var(--radius-lg)',
          border: '1px solid var(--u-hair)',
          background: 'color-mix(in srgb, var(--u-text) 3%, transparent)',
        }}
      >
        <span
          style={{
            width: 32, height: 32, borderRadius: 'var(--radius-md)', flexShrink: 0, display: 'grid', placeItems: 'center',
            background: isThisTrusted ? 'var(--c-ok-bg)' : 'color-mix(in srgb, var(--u-text) 7%, transparent)',
            color: isThisTrusted ? 'var(--c-ok)' : 'var(--u-text-3)',
          }}
        >
          <Icon name="monitor" size={16} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--u-text)' }}>{thisDeviceLabel}</div>
          <div style={{ fontSize: 11, color: 'var(--u-text-4)', marginTop: 1 }}>
            {thisDeviceId === null
              ? 'Este navegador no permite recordar el aparato'
              : isThisTrusted ? 'Ya está autorizado' : 'Todavía no autorizado'}
          </div>
        </div>
        {!isThisTrusted && thisDeviceId && (
          <form action={trustAction} style={{ flexShrink: 0 }}>
            <input type="hidden" name="restaurantId" value={restaurantId} />
            <input type="hidden" name="label" value={thisDeviceLabel} />
            <Button type="submit" size="sm" disabled={trusting}>
              {trusting ? 'Autorizando…' : 'Autorizar'}
            </Button>
          </form>
        )}
      </div>

      {/* Lista */}
      {devices.length === 0 ? (
        /* Primer acceso con PIN (auditoría 26-nov, hallazgo 6): sin aparatos
           del local, nadie ve la lista de nombres. */
        <p style={{ fontSize: 13, color: 'var(--u-text-3)', margin: 0 }}>Todavía no hay ninguno.</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {devices.map((d) => (
            <div
              key={d.device_id}
              style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '9px 0', borderTop: '1px solid var(--u-hair)',
              }}
            >
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, color: 'var(--u-text)', fontWeight: 500 }}>
                  {d.label || 'Dispositivo sin nombre'}
                  {d.uso && <span style={{ color: 'var(--u-text-3)', fontWeight: 400 }}> · {d.uso}</span>}
                  {d.device_id === thisDeviceId && (
                    <span style={{ fontSize: 11, color: 'var(--u-text-4)', fontWeight: 400 }}> · este</span>
                  )}
                </div>
                <div style={{ fontSize: 11, color: 'var(--u-text-4)', marginTop: 1 }}>
                  Última vez {timeAgo(d.last_seen_at)}
                  {d.auto ? ' · registrado al entrar con PIN' : ' · autorizado desde el panel'}
                </div>
              </div>
              <form
                action={forgetDevice}
                onSubmit={confirmSubmit({
                  title: '¿Quitar este aparato?',
                  description: 'Si el PIN está protegido, ya no se podrá entrar desde ahí.',
                  confirmLabel: 'Quitar',
                })}
                style={{ flexShrink: 0 }}
              >
                <input type="hidden" name="restaurantId" value={restaurantId} />
                <input type="hidden" name="deviceId" value={d.device_id} />
                <input type="hidden" name="label" value={d.label ?? ''} />
                <Button type="submit" variant="ghost" size="sm" aria-label="Quitar dispositivo">
                  <Icon name="x" size={15} />
                </Button>
              </form>
            </div>
          ))}
        </div>
      )}

      {/* El candado */}
      <form action={policyAction} onSubmit={requiresTrusted ? reauthSubmit() : undefined} style={{ borderTop: '1px solid var(--u-hair)', paddingTop: 13 }}>
        <input type="hidden" name="restaurantId" value={restaurantId} />
        <input type="hidden" name="enabled" value={requiresTrusted ? 'false' : 'true'} />
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--u-text)' }}>
              El PIN solo funciona en estos aparatos
            </div>
            <p style={{ fontSize: 12, color: 'var(--u-text-3)', margin: '3px 0 0', lineHeight: 1.5 }}>
              {requiresTrusted
                ? 'Encendido. Desde cualquier otro aparato hay que entrar con correo.'
                : 'Apagado. Tu personal también entra con su PIN desde su propio teléfono. La lista de nombres solo se ve en los aparatos de aquí arriba.'}
            </p>
          </div>
          <Button
            type="submit"
            size="sm"
            variant={requiresTrusted ? 'secondary' : 'primary'}
            disabled={savingPolicy}
            className="whitespace-nowrap"
          >
            {savingPolicy ? 'Guardando…' : requiresTrusted ? 'Apagar' : 'Encender'}
          </Button>
        </div>
      </form>

      {error && <div style={{ fontSize: 12, color: 'var(--c-danger)' }}>{error}</div>}
      </Card>
      {dialog}
      {reauthDialog}
    </Section>
  );
}
