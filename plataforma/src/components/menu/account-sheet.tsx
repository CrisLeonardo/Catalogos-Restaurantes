'use client';

/* ============================================================
   MI CUENTA — Perfil limpio del comensal
   ------------------------------------------------------------
   Solo lo personal: sesión con Google (sin cuenta Leogin /
   billetera) y filas «tocar para editar» para datos de contacto
   y ubicación de entrega (el mapa se monta dentro de una hoja
   operativa solo al tocarlo, evitando trampas de scroll).
   ============================================================ */

import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Icon } from '@/components/icons-carta';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { getLocalProfile, saveLocalProfile, type LocalCustomerProfile } from '@/lib/customer-local';
import { getMyAccount } from '@/lib/actions/loyalty';
import GoogleSignInButton from '@/components/menu/google-signin';
import RecuperarPedidos from './recuperar-pedidos';
import OverlayBackground from '@/components/menu/overlay-background';
import type { MyAccount } from '@/lib/actions/loyalty';

const loadDinerClient = () => import('@/lib/supabase/client').then((m) => m.createDinerClient());

const DeliveryMap = dynamic(() => import('@/components/delivery-map'), {
  ssr: false,
  loading: () => (
    <div style={{
      height: 220, borderRadius: 'var(--radius-lg)',
      background: 'var(--surface-1)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      color: 'var(--u-text-4)', fontSize: 'var(--m-fs-sm)',
    }}>
      Cargando mapa…
    </div>
  ),
});

interface Props {
  restaurantId: string;
  loyaltyOn: boolean;
  googleAuthEnabled: boolean;
  whatsappNumber?: string | null;
  restaurantLat?: number | null;
  restaurantLng?: number | null;
  deliveryRadiusKm?: number | null;
  googleReviewUrl?: string | null;
  /** Dentro de la pestaña nativa del menú: sin cortina fixed ni flecha redundante. */
  embed?: boolean;
  onClose: () => void;
  /** Atajo discreto a la hoja ⓘ del restaurante (horarios, mapa, WhatsApp). */
  onOpenInfo?: () => void;
  demoMode?: boolean;
}

const inputStyle: React.CSSProperties = {
  background: 'var(--surface-2)',
  border: '1px solid var(--u-hair-2)',
  borderRadius: 'var(--m-r-md)',
  padding: '11px 13px',
  minHeight: 'var(--m-tap)',
  color: 'var(--u-text)',
  fontSize: 'max(16px, var(--m-fs-md))',
  outline: 'none',
  width: '100%',
  boxSizing: 'border-box',
};

const CARD_RADIUS: React.CSSProperties = { borderRadius: 20 };

export default function AccountSheet({
  restaurantId,
  loyaltyOn,
  googleAuthEnabled,
  restaurantLat = null,
  restaurantLng = null,
  deliveryRadiusKm = null,
  embed = false,
  onClose,
  onOpenInfo,
  demoMode = false,
}: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [lat, setLat] = useState<number | undefined>(undefined);
  const [lng, setLng] = useState<number | undefined>(undefined);
  const [hojaActiva, setHojaActiva] = useState<'contacto' | 'ubicacion' | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  const [account, setAccount] = useState<MyAccount | null>(null);
  const [accountLoading, setAccountLoading] = useState(!demoMode);
  const [signingOut, setSigningOut] = useState(false);

  const loadAccount = useCallback(async () => {
    const local = getLocalProfile(restaurantId);

    if (demoMode) {
      setName(local?.name || 'Sofía Morales');
      setPhone(local?.phone || '5512 3489');
      setAddress(local?.address || '4a calle 12-45, Zona 14 · Portón gris');
      if (local?.lat != null && local?.lng != null) {
        setLat(local.lat);
        setLng(local.lng);
      }
      return;
    }

    const acc = await getMyAccount(restaurantId).catch(() => null);
    setAccount(acc);

    if (acc?.checkout) {
      setName(acc.checkout.name);
      setPhone(acc.checkout.phone);
      setAddress(acc.checkout.address ?? '');
      if (acc.checkout.lat != null && acc.checkout.lng != null) {
        setLat(acc.checkout.lat);
        setLng(acc.checkout.lng);
      }
      return;
    }
    if (local) {
      setName(local.name || acc?.name || '');
      setPhone(local.phone);
      setAddress(local.address ?? '');
      if (local.lat != null && local.lng != null) {
        setLat(local.lat);
        setLng(local.lng);
      }
      return;
    }
    if (acc?.name) setName(acc.name);
  }, [restaurantId, demoMode]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      await loadAccount();
      if (!cancelled) setAccountLoading(false);
    })();
    return () => { cancelled = true; };
  }, [loadAccount]);

  useEffect(() => {
    if (embed) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = prev; };
  }, [embed]);

  function handleSave(label: string) {
    const profile: LocalCustomerProfile = {
      name: name.trim(),
      phone: phone.trim(),
      address: address.trim() || undefined,
      lat,
      lng,
    };
    saveLocalProfile(restaurantId, profile);
    setHojaActiva(null);
    setMsg(null);
    setSavedNotice(label);
    setTimeout(() => setSavedNotice(null), 2600);
  }

  async function handleSignOut() {
    setSigningOut(true);
    try { await (await loadDinerClient()).auth.signOut({ scope: 'local' }); } catch { /* ignore */ }
    await loadAccount();
    setSigningOut(false);
  }

  async function getLocation() {
    if (!navigator.geolocation) { setMsg('Tu dispositivo no soporta geolocalización.'); return; }
    setLocating(true);
    setMsg(null);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const { latitude: posLat, longitude: posLon } = pos.coords;
        setLat(posLat);
        setLng(posLon);
        try {
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${posLat}&lon=${posLon}&accept-language=es`,
            { headers: { 'Accept-Language': 'es' } },
          );
          const data = await res.json() as { display_name?: string };
          setAddress(data.display_name ?? `${posLat.toFixed(6)}, ${posLon.toFixed(6)}`);
        } catch {
          setAddress(`${posLat.toFixed(6)}, ${posLon.toFixed(6)}`);
        } finally {
          setLocating(false);
        }
      },
      () => { setMsg('No pudimos leer tu ubicación. Revisa los permisos del navegador.'); setLocating(false); },
      { timeout: 10000 },
    );
  }

  const loggedIn = !!account?.loggedIn;
  const identified = !!account?.identified;
  const geoActive = restaurantLat != null && restaurantLng != null;

  const contactoResumen = [name.trim(), phone.trim()].filter(Boolean).join(' · ');
  const ubicacionResumen = address.trim() || (lat != null && lng != null ? 'Ubicación guardada en mapa' : '');

  const Wrapper = embed ? 'section' : 'main';
  const wrapStyle: React.CSSProperties = embed
    ? { width: '100%', padding: '4px 0 36px', display: 'flex', flexDirection: 'column', gap: 16 }
    : {
        position: 'relative', zIndex: 1,
        width: '100%', maxWidth: 460, boxSizing: 'border-box', margin: '0 auto',
        padding: `calc(16px + env(safe-area-inset-top, 0px)) 16px calc(92px + env(safe-area-inset-bottom, 0px))`,
        display: 'flex', flexDirection: 'column', gap: 16,
      };

  const inner = (
    <Wrapper className="anim-fade-up themed-type" style={wrapStyle} aria-label="Mi cuenta">
      {/* Cabecera */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {!embed && (
          <button
            type="button"
            onClick={onClose}
            className="press m-tap"
            style={{ borderRadius: 'var(--m-r-md)', border: '1px solid var(--u-hair)', background: 'var(--surface-2)', display: 'grid', placeItems: 'center', color: 'var(--u-text)', cursor: 'pointer' }}
            aria-label="Volver al menú"
          >
            <Icon name="chevronLeft" size={20} />
          </button>
        )}
        <div>
          <div className="t-kicker" style={{ fontSize: 'var(--m-fs-xs)' }}>Tu perfil</div>
          <h1 className="t-display" style={{ fontSize: 'var(--m-fs-2xl)', lineHeight: 1.05, margin: 0 }}>Cuenta</h1>
        </div>
      </div>

      {/* Identidad / Google Sign-In (sin cuenta Leogin ni billetera) */}
      {googleAuthEnabled && !demoMode ? (
        <div className="m-card-surface" style={{ ...CARD_RADIUS, padding: '16px 18px' }}>
          {accountLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, opacity: 0.6 }}>
              <div style={{ width: 42, height: 42, borderRadius: 999, background: 'var(--surface-2)', flexShrink: 0 }} />
              <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ width: '55%', height: 12, borderRadius: 6, background: 'var(--surface-2)' }} />
                <div style={{ width: '35%', height: 10, borderRadius: 6, background: 'var(--surface-2)' }} />
              </div>
            </div>
          ) : loggedIn ? (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {account?.avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={account.avatarUrl} alt="" style={{ width: 44, height: 44, borderRadius: 999, flexShrink: 0 }} />
                ) : (
                  <span style={{ width: 44, height: 44, borderRadius: 999, background: 'var(--u-text)', color: 'var(--brand-bg)', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 16, flexShrink: 0 }}>
                    {(account?.name || account?.email || 'U').charAt(0).toUpperCase()}
                  </span>
                )}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 'var(--m-fs-md)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: 'var(--u-text)' }}>
                    {account?.name ?? account?.email}
                  </div>
                  <div className="t-mute" style={{ fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {account?.email || 'Sesión con Google'}
                  </div>
                </div>
              </div>
              {!identified && <RecuperarPedidos restaurantId={restaurantId} onLinked={loadAccount} />}
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 'var(--m-fs-md)', color: 'var(--u-text)' }}>
                  Guarda tus datos y pedidos
                </div>
                <p className="t-mute" style={{ fontSize: 'var(--m-fs-sm)', margin: '4px 0 0', lineHeight: 1.45 }}>
                  {loyaltyOn
                    ? 'Inicia sesión con Google para conservar tus puntos e historial en cualquier dispositivo.'
                    : 'Inicia sesión con Google para tener tus datos y pedidos en cualquier dispositivo.'}
                </p>
              </div>
              <GoogleSignInButton full returnTab="cuenta" />
            </div>
          )}
        </div>
      ) : demoMode ? (
        <div className="m-card-surface" style={{ ...CARD_RADIUS, padding: '16px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
          <span
            style={{
              width: 44, height: 44, borderRadius: 999, flexShrink: 0,
              background: 'var(--u-text)', color: 'var(--brand-bg)',
              display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 16,
            }}
          >
            {(name || 'S').charAt(0).toUpperCase()}
          </span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <div style={{ fontWeight: 700, fontSize: 'var(--m-fs-md)', color: 'var(--u-text)' }}>
              {name || 'Invitado'}
            </div>
            <div className="t-mute" style={{ fontSize: 12.5 }}>
              Tus datos agilizan cada pedido en un toque
            </div>
          </div>
        </div>
      ) : null}

      {/* Aviso breve al guardar */}
      {savedNotice && (
        <div
          role="status"
          style={{
            display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px',
            borderRadius: 13, background: 'var(--c-ok-bg)', color: 'var(--c-ok)',
            fontSize: 13, fontWeight: 700,
          }}
        >
          <Icon name="checkCircle" size={16} /> {savedNotice}
        </div>
      )}

      {/* Filas «Tocar para editar» (sin formularios abiertos ni mapas trampa) */}
      <div className="m-card-surface" style={{ ...CARD_RADIUS, overflow: 'hidden' }}>
        <ProfileRow
          icon="user"
          label="Datos de contacto"
          value={contactoResumen || 'Agregar nombre y teléfono'}
          empty={!contactoResumen}
          onClick={() => { setMsg(null); setHojaActiva('contacto'); }}
        />
        <div style={{ height: 1, background: 'var(--u-hair)', marginLeft: 58 }} />
        <ProfileRow
          icon="mapPin"
          label="Dirección de entrega"
          value={ubicacionResumen || 'Configurar dirección para domicilio'}
          empty={!ubicacionResumen}
          onClick={() => { setMsg(null); setHojaActiva('ubicacion'); }}
        />
      </div>

      {/* Un solo atajo discreto a la hoja ⓘ del local */}
      {onOpenInfo && (
        <button
          type="button"
          onClick={onOpenInfo}
          className="press m-card-surface"
          style={{
            ...CARD_RADIUS,
            width: '100%', padding: '14px 16px', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left',
            color: 'var(--u-text)', fontFamily: 'inherit',
          }}
        >
          <span style={{ width: 38, height: 38, borderRadius: 11, background: 'var(--surface-2)', color: 'var(--u-text-2)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
            <Icon name="clock" size={18} />
          </span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontWeight: 700, fontSize: 'var(--m-fs-sm)' }}>Horarios, mapa y contacto</span>
            <span className="t-mute" style={{ display: 'block', fontSize: 12, marginTop: 1 }}>Información del restaurante</span>
          </span>
          <Icon name="chevronRight" size={16} style={{ color: 'var(--u-text-4)', flexShrink: 0 }} />
        </button>
      )}

      {/* Nota + Cerrar sesión */}
      <p className="t-mute" style={{ fontSize: 12, textAlign: 'center', lineHeight: 1.5, margin: '2px 8px 0' }}>
        {loggedIn && identified
          ? 'Estos datos se completan solos al pedir y se actualizan con tu próximo pedido.'
          : 'Tus datos se guardan en este dispositivo para pedir más rápido.'}
      </p>

      {loggedIn && (
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="press"
          style={{
            minHeight: 44, padding: '0 18px', borderRadius: 13,
            border: '1px solid var(--u-hair-2)', background: 'transparent',
            color: 'var(--u-text-3)', fontWeight: 600, fontSize: 13.5,
            cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 7,
            alignSelf: 'center', fontFamily: 'inherit',
          }}
        >
          <Icon name="logOut" size={15} /> {signingOut ? 'Cerrando sesión…' : 'Cerrar sesión'}
        </button>
      )}

      {/* Hoja 1: Editar contacto */}
      {hojaActiva === 'contacto' && (
        <HojaOperativa
          label="Datos de contacto"
          title={<span className="t-display" style={{ fontSize: 19 }}>Datos de contacto</span>}
          closeLabel="Cerrar"
          className="hoja-platillo"
          deslizarParaCerrar
          onClose={() => setHojaActiva(null)}
          footer={
            <button
              type="button"
              onClick={() => handleSave('Contacto guardado')}
              className="press btn-accent"
              style={{ width: '100%', minHeight: 48, borderRadius: 13, border: 'none', fontWeight: 700, fontSize: 15, cursor: 'pointer', fontFamily: 'inherit' }}
            >
              Guardar cambios
            </button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <label htmlFor="acc-name" className="t-mute" style={{ fontSize: 12.5, fontWeight: 600 }}>Nombre</label>
              <input
                id="acc-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="¿Cómo te llamas?"
                autoComplete="name"
                style={inputStyle}
              />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <label htmlFor="acc-phone" className="t-mute" style={{ fontSize: 12.5, fontWeight: 600 }}>Teléfono / WhatsApp</label>
              <input
                id="acc-phone"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="5xxx xxxx"
                autoComplete="tel"
                style={inputStyle}
              />
            </div>
          </div>
        </HojaOperativa>
      )}

      {/* Hoja 2: Editar dirección (el mapa solo se monta aquí) */}
      {hojaActiva === 'ubicacion' && (
        <HojaOperativa
          label="Dirección de entrega"
          title={<span className="t-display" style={{ fontSize: 19 }}>Dirección de entrega</span>}
          closeLabel="Cerrar"
          className="hoja-platillo"
          deslizarParaCerrar
          onClose={() => setHojaActiva(null)}
          footer={
            <button
              type="button"
              onClick={() => handleSave('Dirección guardada')}
              className="press btn-accent"
              style={{ width: '100%', minHeight: 48, borderRadius: 13, border: 'none', fontWeight: 700, fontSize: 15, cursor: 'pointer', fontFamily: 'inherit' }}
            >
              Guardar dirección
            </button>
          }
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {geoActive && (
              <DeliveryMap
                initialLat={lat}
                initialLng={lng}
                restaurantLat={restaurantLat}
                restaurantLng={restaurantLng}
                radiusKm={deliveryRadiusKm}
                onLocationChange={(newLat, newLng) => { setLat(newLat); setLng(newLng); }}
              />
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <label htmlFor="acc-address" className="t-mute" style={{ fontSize: 12.5, fontWeight: 600 }}>
                {geoActive ? 'Referencia de entrega' : 'Dirección completa'}
              </label>
              <div style={{ display: 'flex', gap: 8 }}>
                <input
                  id="acc-address"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder={geoActive ? 'Ej. Portón azul, casa 12, timbre izquierdo' : 'Calle, zona, referencia…'}
                  style={{ ...inputStyle, flex: 1 }}
                />
                {!geoActive && (
                  <button
                    type="button"
                    onClick={getLocation}
                    disabled={locating}
                    className="press m-surface"
                    style={{ width: 46, height: 46, flexShrink: 0, borderRadius: 'var(--m-r-md)', border: '1px solid var(--u-hair-2)', cursor: 'pointer', display: 'grid', placeItems: 'center', color: 'var(--u-text)' }}
                    aria-label="Usar mi ubicación actual"
                    title="Usar mi ubicación actual"
                  >
                    {locating ? <span style={{ fontSize: 13, fontWeight: 700 }}>…</span> : <Icon name="mapPin" size={18} />}
                  </button>
                )}
              </div>
            </div>
            {msg && <p role="alert" style={{ margin: 0, fontSize: 13, color: 'var(--c-danger)' }}>{msg}</p>}
          </div>
        </HojaOperativa>
      )}
    </Wrapper>
  );

  if (embed) return inner;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Mi cuenta"
      style={{ position: 'fixed', inset: 0, zIndex: 70, background: 'var(--brand-bg)', overflowY: 'auto', overflowX: 'hidden' }}
    >
      <OverlayBackground />
      {inner}
    </div>
  );
}

function ProfileRow({
  icon, label, value, empty, onClick,
}: {
  icon: string;
  label: string;
  value: string;
  empty: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="press"
      style={{
        width: '100%', padding: '14px 16px', minHeight: 62,
        background: 'transparent', border: 'none', cursor: 'pointer',
        display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left',
        color: 'var(--u-text)', fontFamily: 'inherit',
      }}
    >
      <span style={{ width: 38, height: 38, borderRadius: 11, background: 'var(--surface-2)', color: 'var(--u-text-2)', display: 'grid', placeItems: 'center', flexShrink: 0 }}>
        <Icon name={icon} size={18} />
      </span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ display: 'block', fontSize: 12, fontWeight: 600, color: 'var(--u-text-3)' }}>{label}</span>
        <span
          style={{
            display: 'block', fontSize: 14, fontWeight: empty ? 500 : 700,
            color: empty ? 'var(--u-text-3)' : 'var(--u-text)',
            overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', marginTop: 1,
          }}
        >
          {value}
        </span>
      </span>
      <Icon name="chevronRight" size={16} style={{ color: 'var(--u-text-4)', flexShrink: 0 }} />
    </button>
  );
}
