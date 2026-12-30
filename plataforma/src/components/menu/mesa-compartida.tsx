'use client';

/* ============================================================
   EL PEDIDO DE LA MESA · carrito (auditoría «La carta que vende»)
   ------------------------------------------------------------
   Dentro del carrito, con el QR de la mesa y el restaurante con
   `pedidoDeMesa` encendido. Cada quien llena su carrito como siempre y
   toca «Sumar lo mío a la mesa»; la lista compartida dice qué lleva
   cada persona y cuánto, y cualquiera la manda a cocina como UN pedido
   (dos toques: no se manda lo de los demás por error). Se consulta cada
   4 s mientras el carrito está abierto. Pedir solo lo propio sigue
   funcionando igual que siempre, con el botón de abajo.
   ============================================================ */

import { useCallback, useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons-carta';
import { useCart } from '@/lib/cart-context';
import { useThemeConfig } from '@/lib/theme/context';
import { computeTip, formatPrice } from '@/lib/theme/resolve';
import { getVisitorId } from '@/lib/customer-local';
import { useTenantPrefix } from '@/lib/tenant-client';
import { enviarMesa, estadoMesa, quitarDeMesa, sumarAMesa, type EstadoMesa, type LineaMesa } from '@/lib/actions/mesa-compartida';

const CLAVE_PERSONA = 'mesa-persona';
const CADA_MS = 4000;

export default function MesaCompartida({ restaurantId, mesa }: { restaurantId: string; mesa: number }) {
  const { items, removeItem } = useCart();
  const config = useThemeConfig();
  const [estado, setEstado] = useState<EstadoMesa | null>(null);
  const [persona, setPersona] = useState('');
  /* Cuánto le toca a cada quien (fase 4, F4-7; «Al centro» de ChatGPT):
     lo de cada uno o el total en partes iguales. Solo informa; cobra la caja. */
  const [vista, setVista] = useState<'persona' | 'iguales'>('persona');
  const [error, setError] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const intento = useRef<{ firma: string; id: string } | null>(null);
  const [pendiente, start] = useTransition();
  const visitorId = typeof window !== 'undefined' ? getVisitorId() : null;
  const seguir = useTenantPrefix('/pedido/');

  useEffect(() => { try { setPersona(localStorage.getItem(CLAVE_PERSONA) ?? ''); } catch { /* sin almacenamiento */ } }, []);

  const leer = useCallback(async () => {
    if (!visitorId) return;
    setEstado(await estadoMesa(restaurantId, mesa, visitorId).catch(() => null));
  }, [restaurantId, mesa, visitorId]);

  useEffect(() => {
    void leer();
    const t = setInterval(() => { if (document.visibilityState === 'visible') void leer(); }, CADA_MS);
    return () => clearInterval(t);
  }, [leer]);

  if (!estado || estado.estado === 'apagada' || estado.estado === 'sin-tabla') return null;

  const propios = items.filter((i) => !i.rewardId);

  if (estado.estado === 'enviada') {
    return (
      <section className="m-surface" style={{ borderRadius: 'var(--m-r-lg)', padding: 14, display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 12 }}>
        <strong style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--c-ok)' }}><Icon name="checkCircle" size={18} /> La mesa {mesa} ya se mandó a cocina</strong>
        {estado.token && (
          <Link href={`${seguir}${estado.token}`} style={{ fontWeight: 600, color: 'var(--brand-accent-ink, var(--u-text))' }}>
            {estado.orderNumber ? `${estado.orderNumber} · ` : ''}Seguir el pedido →
          </Link>
        )}
      </section>
    );
  }

  const lineas = estado.estado === 'abierta' ? estado.lineas : [];
  const porPersona = agrupar(lineas);
  const consumo = lineas.reduce((s, l) => s + l.precio * l.quantity, 0);
  /* La misma propina que cobrará el servidor: el total no puede crecer después. */
  const propina = computeTip(config, 'DINE_IN', consumo);
  const totalMesa = consumo + propina;

  function sumar() {
    const nombre = persona.trim();
    if (!nombre) { setError('Escribe tu nombre para que la mesa sepa qué es tuyo.'); return; }
    if (!visitorId || propios.length === 0) return;
    setError(null);
    try { localStorage.setItem(CLAVE_PERSONA, nombre); } catch { /* sin almacenamiento */ }
    const enviar = propios.map((i) => ({ productId: i.productId, name: i.name, price: i.price, quantity: i.quantity, options: i.options }));
    /* Mismo carrito → mismo intento (H50): si la respuesta se perdió y se
       vuelve a tocar «Sumar», el servidor reconoce lo que ya entró y la mesa
       no queda con la sopa dos veces. Si el carrito cambió, es otro intento. */
    const firma = JSON.stringify(enviar);
    if (intento.current?.firma !== firma) intento.current = { firma, id: crypto.randomUUID() };
    const intentoId = intento.current.id;
    start(async () => {
      let r: Awaited<ReturnType<typeof sumarAMesa>>;
      try {
        r = await sumarAMesa({ restaurantId, mesa, visitorId, persona: nombre, items: enviar, intentoId });
      } catch {
        setError('No se pudo confirmar si se sumó. Vuelve a tocar «Sumar lo mío a la mesa»: no se repetirá.');
        return;
      }
      if (!r.ok) { setError(r.error); return; }
      intento.current = null;
      for (const i of propios) removeItem(i.lineId);
      await leer();
    });
  }

  function quitar(l: LineaMesa) {
    if (!visitorId) return;
    start(async () => { await quitarDeMesa({ restaurantId, mesa, visitorId, lineaId: l.id }); await leer(); });
  }

  function enviar() {
    if (estado?.estado !== 'abierta') return;
    if (!confirmar) { setConfirmar(true); return; }
    setError(null);
    start(async () => {
      const r = await enviarMesa({ restaurantId, mesa, cuentaId: estado.cuentaId });
      setConfirmar(false);
      if (!r.ok) { setError(r.error); return; }
      await leer();
    });
  }

  return (
    <section aria-labelledby="mesa-t" className="m-surface" style={{ borderRadius: 'var(--m-r-lg)', padding: 14, display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 12 }}>
      <div>
        <h3 id="mesa-t" style={{ margin: 0, fontSize: 'var(--m-fs-md)', fontWeight: 700 }}>Pedido de la mesa {mesa}</h3>
        <p style={{ margin: '2px 0 0', fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)' }}>
          Cada quien suma lo suyo desde su teléfono; uno lo manda a cocina.
        </p>
      </div>

      {porPersona.length > 1 && (
        <div role="group" aria-label="Cómo ver la cuenta" className="m-segmento">
          <button type="button" aria-pressed={vista === 'persona'} onClick={() => setVista('persona')}>Por persona</button>
          <button type="button" aria-pressed={vista === 'iguales'} onClick={() => setVista('iguales')}>Partes iguales</button>
        </div>
      )}

      {porPersona.length > 1 && vista === 'iguales' && (
        <div role="status" style={{ textAlign: 'center', padding: '6px 0 2px' }}>
          <div className="ct-price" style={{ fontSize: 28, fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
            {formatPrice(Math.round((totalMesa / porPersona.length) * 100) / 100, config)}
          </div>
          <div style={{ fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)', marginTop: 2 }}>
            por persona · {formatPrice(totalMesa, config)} entre {porPersona.length}. El total final lo da la caja.
          </div>
        </div>
      )}

      {porPersona.length > 0 && (porPersona.length < 2 || vista === 'persona') && (
        <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 10 }}>
          {porPersona.map(([quien, suyas]) => (
            <li key={quien}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700, fontSize: 'var(--m-fs-sm)' }}>
                <span>{quien}</span>
                <span className="ct-price">{formatPrice(suyas.reduce((s, l) => s + l.precio * l.quantity, 0), config)}</span>
              </div>
              {suyas.map((l) => (
                <div key={l.id} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-2)', minHeight: 32 }}>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    {l.quantity}× {l.nombre}{l.opciones.length ? <span style={{ color: 'var(--u-text-3)' }}> · {l.opciones.join(', ')}</span> : null}
                  </span>
                  {l.mia && (
                    <button type="button" onClick={() => quitar(l)} disabled={pendiente} aria-label={`Quitar ${l.nombre}`}
                      className="press" style={{ minWidth: 44, minHeight: 44, border: 'none', background: 'none', color: 'var(--u-text-3)', cursor: 'pointer' }}>
                      <Icon name="x" size={15} />
                    </button>
                  )}
                </div>
              ))}
            </li>
          ))}
        </ul>
      )}

      {propios.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)' }}>
            Tu nombre en la mesa
            <input value={persona} maxLength={24} onChange={(e) => setPersona(e.target.value)} placeholder="Ej. Ana"
              style={{ minHeight: 44, padding: '0 12px', borderRadius: 'var(--m-r-md)', border: '1px solid var(--u-hair-2)', background: 'var(--surface-2)', color: 'var(--u-text)', fontSize: 16 }} />
          </label>
          <button type="button" onClick={sumar} disabled={pendiente} className="press"
            style={{ minHeight: 48, borderRadius: 'var(--m-r-lg)', border: '1px solid var(--u-hair-2)', background: 'var(--surface-3)', color: 'var(--u-text)', fontWeight: 700, cursor: 'pointer' }}>
            {pendiente ? 'Sumando…' : 'Sumar lo mío a la mesa'}
          </button>
        </div>
      )}

      {propina > 0 && (
        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--m-fs-sm)', color: 'var(--u-text-3)' }}>
          <span>Propina ({config.tipPercent}%)</span>
          <span className="ct-price">{formatPrice(propina, config)}</span>
        </div>
      )}

      {lineas.length > 0 && (
        <button type="button" onClick={enviar} disabled={pendiente}
          className={`press ${config.ctaStyle === 'accent' ? 'btn-accent' : 'btn-white'}`}
          style={{ minHeight: 52, borderRadius: 'var(--m-r-lg)', border: 'none', fontWeight: 700, fontSize: 'var(--m-fs-md)', cursor: 'pointer' }}>
          {pendiente ? 'Mandando…' : confirmar ? `Sí, mandar todo a cocina · ${formatPrice(totalMesa, config)}` : `Mandar la mesa a cocina · ${formatPrice(totalMesa, config)}`}
        </button>
      )}
      {confirmar && !pendiente && (
        <p style={{ margin: 0, fontSize: 'var(--m-fs-xs)', color: 'var(--u-text-3)' }}>
          Se manda lo de todos ({porPersona.map(([q]) => q).join(', ')}). <button type="button" onClick={() => setConfirmar(false)} style={{ background: 'none', border: 'none', padding: 0, textDecoration: 'underline', color: 'inherit', cursor: 'pointer' }}>Todavía no</button>
        </p>
      )}
      {error && <p role="alert" style={{ margin: 0, fontSize: 'var(--m-fs-sm)', color: 'var(--c-danger)' }}>{error}</p>}
    </section>
  );
}

function agrupar(lineas: LineaMesa[]): Array<[string, LineaMesa[]]> {
  const m = new Map<string, LineaMesa[]>();
  for (const l of lineas) m.set(l.persona, [...(m.get(l.persona) ?? []), l]);
  return [...m.entries()];
}
