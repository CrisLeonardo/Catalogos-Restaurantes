'use client';

/* ============================================================
   HOJA DEL LOCAL («ⓘ» en la cabecera del menú)
   ------------------------------------------------------------
   Separa la información del restaurante (horarios, dirección,
   Cómo llegar, WhatsApp, reseñas de Google e idioma) del Perfil
   personal del comensal. Accesible en 1 toque desde la cabecera.
   ============================================================ */

import { useState } from 'react';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { Icon } from '@/components/icons-carta';
import GoogleG from '@/components/auth/google-g';
import { DAY_LABELS, DAY_ORDER, hasAnyHours, todayWindowLabel, type DayKey } from '@/lib/hours';
import { useLocale } from '@/lib/locale/context';
import type { RestaurantInfoData } from '@/lib/checkout-data';

function currentDayKey(timezone: string): DayKey {
  try {
    const wd = new Intl.DateTimeFormat('en-US', { timeZone: timezone, weekday: 'short' }).format(new Date());
    const idx = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(wd);
    if (idx >= 0) return String(idx) as DayKey;
  } catch { /* fallback local */ }
  return String(new Date().getDay()) as DayKey;
}

export default function InfoLocalSheet({
  info,
  onClose,
}: {
  info: RestaurantInfoData;
  onClose: () => void;
}) {
  const [showWeek, setShowWeek] = useState(false);
  const { locale, setLocale, available } = useLocale();
  const hasHours = hasAnyHours(info.hours);
  const todayWin = hasHours ? todayWindowLabel(info.hours, info.timezone, new Date()) : null;
  const todayKey = currentDayKey(info.timezone);

  const mapsHref = info.restaurantLat != null && info.restaurantLng != null
    ? `https://www.google.com/maps?q=${info.restaurantLat.toFixed(6)},${info.restaurantLng.toFixed(6)}`
    : info.address
      ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(info.address)}`
      : null;

  const waDigits = info.whatsappNumber ? info.whatsappNumber.replace(/\D/g, '') : '';

  const statusTone = !info.isOpen
    ? { bg: 'var(--c-danger-bg)', fg: 'var(--c-danger)', dot: 'var(--c-danger-solid)', text: 'Cerrado ahora' }
    : info.pausado
      ? { bg: 'var(--c-warn-bg)', fg: 'var(--c-warn)', dot: 'var(--c-warn-solid)', text: 'Pedidos en pausa' }
      : info.cierraEn != null && info.cierraEn <= 60
        ? { bg: 'var(--c-warn-bg)', fg: 'var(--c-warn)', dot: 'var(--c-warn-solid)', text: `Cierra en ${info.cierraEn} min` }
        : { bg: 'var(--c-ok-bg)', fg: 'var(--c-ok)', dot: 'var(--c-ok-solid)', text: 'Abierto ahora' };

  return (
    <HojaOperativa
      label={`Información de ${info.name}`}
      title={<span className="t-display" style={{ fontSize: 20 }}>{info.name}</span>}
      closeLabel="Cerrar"
      className="hoja-platillo"
      deslizarParaCerrar
      onClose={onClose}
      footer={
        <button
          type="button"
          onClick={onClose}
          className="press"
          style={{
            width: '100%', minHeight: 46, borderRadius: 'var(--m-r-md)', border: '1px solid var(--u-hair-2)',
            background: 'var(--surface-2)', color: 'var(--u-text)', fontWeight: 700, fontSize: 'var(--m-fs-sm)', cursor: 'pointer',
          }}
        >
          Volver al menú
        </button>
      }
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {/* Estado y horario de hoy */}
        <section
          className="m-surface"
          style={{ borderRadius: 'var(--m-r-lg)', padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
            <span
              style={{
                display: 'inline-flex', alignItems: 'center', gap: 7, padding: '5px 11px',
                borderRadius: 'var(--m-r-pill)', background: statusTone.bg, color: statusTone.fg,
                fontSize: 'var(--m-fs-xs)', fontWeight: 700,
              }}
            >
              <span style={{ width: 7, height: 7, borderRadius: 99, background: statusTone.dot }} />
              {statusTone.text}
            </span>
            {todayWin && (
              <span className="t-mono" style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-2)' }}>
                Hoy {todayWin}
              </span>
            )}
          </div>

          {!info.isOpen && info.reopenHint && (
            <p style={{ margin: 0, fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-2)' }}>
              Abrimos {info.reopenHint}.
            </p>
          )}

          {info.address && (
            <p style={{ margin: 0, fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-2)', lineHeight: 1.45, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
              <Icon name="mapPin" size={16} style={{ color: 'var(--u-text-3)', flexShrink: 0, marginTop: 2 }} />
              <span>{info.address}</span>
            </p>
          )}

          {hasHours && info.hours && (
            <div style={{ borderTop: '1px solid var(--u-hair)', paddingTop: 10 }}>
              <button
                type="button"
                className="press"
                onClick={() => setShowWeek((v) => !v)}
                aria-expanded={showWeek}
                style={{
                  width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                  minHeight: 36, padding: 0, background: 'none', border: 'none', cursor: 'pointer',
                  color: 'var(--u-text)', fontSize: 'var(--m-fs-sm)', fontWeight: 600, fontFamily: 'inherit',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                  <Icon name="clock" size={15} style={{ color: 'var(--u-text-3)' }} />
                  Ver horario de la semana
                </span>
                <Icon
                  name="chevronDown"
                  size={16}
                  style={{ color: 'var(--u-text-3)', transform: showWeek ? 'rotate(180deg)' : undefined, transition: 'transform 160ms var(--ease-out)' }}
                />
              </button>
              {showWeek && (
                <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {DAY_ORDER.map((day) => {
                    const ranges = info.hours?.[day] ?? [];
                    const isToday = day === todayKey;
                    const label = ranges.length > 0 ? ranges.map(([a, b]) => `${a} – ${b}`).join(', ') : 'Cerrado';
                    return (
                      <li
                        key={day}
                        style={{
                          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                          fontSize: 'var(--m-fs-xs)',
                          fontWeight: isToday ? 700 : 400,
                          color: isToday ? 'var(--u-text)' : 'var(--u-text-2)',
                        }}
                      >
                        <span>{DAY_LABELS[day]}{isToday ? ' (hoy)' : ''}</span>
                        <span className="t-mono" style={{ color: ranges.length === 0 ? 'var(--u-text-3)' : undefined }}>{label}</span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Acciones directas del local */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {mapsHref && (
            <a
              href={mapsHref}
              target="_blank"
              rel="noopener noreferrer"
              className="press m-surface"
              style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '13px 14px',
                borderRadius: 'var(--m-r-lg)', textDecoration: 'none', color: 'var(--u-text)',
              }}
            >
              <span style={{ width: 40, height: 40, borderRadius: 'var(--m-r-md)', display: 'grid', placeItems: 'center', flexShrink: 0, background: 'var(--surface-3)', color: 'var(--u-text)' }}>
                <Icon name="mapPin" size={19} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 700, fontSize: 'var(--m-fs-md)' }}>Cómo llegar</span>
                <span style={{ display: 'block', fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)' }}>Abrir ubicación en Google Maps</span>
              </span>
              <Icon name="chevronRight" size={16} style={{ color: 'var(--u-text-3)', flexShrink: 0 }} />
            </a>
          )}

          {waDigits && (
            <a
              href={`https://wa.me/${waDigits}`}
              target="_blank"
              rel="noopener noreferrer"
              className="press"
              style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '13px 14px',
                borderRadius: 'var(--m-r-lg)', textDecoration: 'none', color: 'var(--u-text)',
                background: 'rgba(37, 211, 102, 0.10)', border: '1px solid rgba(37, 211, 102, 0.28)',
              }}
            >
              <span style={{ width: 40, height: 40, borderRadius: 'var(--m-r-md)', display: 'grid', placeItems: 'center', flexShrink: 0, background: 'rgba(37, 211, 102, 0.18)', color: '#16a34a' }}>
                <Icon name="whatsapp" size={20} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 700, fontSize: 'var(--m-fs-md)' }}>Escribir por WhatsApp</span>
                <span style={{ display: 'block', fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)' }}>Dudas o pedidos especiales</span>
              </span>
              <Icon name="chevronRight" size={16} style={{ color: 'var(--u-text-3)', flexShrink: 0 }} />
            </a>
          )}

          {info.googleReviewUrl && (
            <a
              href={info.googleReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="press m-surface"
              style={{
                display: 'flex', alignItems: 'center', gap: 12, padding: '13px 14px',
                borderRadius: 'var(--m-r-lg)', textDecoration: 'none', color: 'var(--u-text)',
              }}
            >
              <span style={{ width: 40, height: 40, borderRadius: 'var(--m-r-md)', display: 'grid', placeItems: 'center', flexShrink: 0, background: 'var(--surface-3)' }}>
                <GoogleG size={19} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 700, fontSize: 'var(--m-fs-md)' }}>Déjanos una reseña</span>
                <span style={{ display: 'block', fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)' }}>Tu opinión en Google nos ayuda mucho</span>
              </span>
              <Icon name="chevronRight" size={16} style={{ color: 'var(--u-text-3)', flexShrink: 0 }} />
            </a>
          )}
        </div>

        {/* Idioma del menú (solo si el local activó más de uno) */}
        {available.length > 1 && (
          <div
            className="m-surface"
            style={{
              borderRadius: 'var(--m-r-lg)', padding: '12px 14px',
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
            }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 'var(--m-fs-sm)', fontWeight: 600, color: 'var(--u-text)' }}>
              <Icon name="globe" size={17} style={{ color: 'var(--u-text-3)' }} />
              Idioma de la carta
            </span>
            <div style={{ display: 'inline-flex', gap: 4, padding: 3, borderRadius: 'var(--m-r-pill)', background: 'var(--surface-2)', border: '1px solid var(--u-hair)' }}>
              {available.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLocale(l)}
                  aria-pressed={locale === l}
                  className="press"
                  style={{
                    minHeight: 36, minWidth: 44, padding: '0 12px', borderRadius: 'var(--m-r-pill)', border: 'none', cursor: 'pointer',
                    fontSize: 'var(--m-fs-xs)', fontWeight: 700,
                    background: locale === l ? 'var(--u-text)' : 'transparent',
                    color: locale === l ? 'var(--brand-bg)' : 'var(--u-text-2)',
                  }}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </HojaOperativa>
  );
}
