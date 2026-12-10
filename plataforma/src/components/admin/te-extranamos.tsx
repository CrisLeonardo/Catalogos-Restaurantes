'use client';

import { useCallback, useEffect, useState } from 'react';
import { Icon } from '@/components/icons';
import { Card } from '@/components/ui/card';
import { waDigits } from '@/lib/reminder';
import {
  claveEnviados, DIAS_TE_EXTRANAMOS, diasSin, leerEnviados, mensajeTeExtranamos, pendientes,
  type Extranado, type PremioCercano,
} from '@/lib/te-extranamos';

/* Clientes › Te extrañamos (maqueta 2026-12-08, I2). Uno por uno, desde el
   teléfono del restaurante; al tocar WhatsApp sale de la lista 30 días en
   este aparato. */
export default function TeExtranamos({ restaurantId, restaurantName, lista, premios, enlace }: {
  restaurantId: string;
  restaurantName: string;
  lista: Extranado[];
  premios: PremioCercano[];
  enlace: string;
}) {
  const [enviados, setEnviados] = useState<Record<string, number> | null>(null);
  const [ahora, setAhora] = useState(0);

  useEffect(() => {
    const t = Date.now();
    setAhora(t);
    try { setEnviados(leerEnviados(JSON.parse(localStorage.getItem(claveEnviados(restaurantId)) ?? '{}'), t)); } catch { setEnviados({}); }
  }, [restaurantId]);

  const marcar = useCallback((id: string) => {
    setEnviados((prev) => {
      const sig = { ...(prev ?? {}), [id]: Date.now() };
      try { localStorage.setItem(claveEnviados(restaurantId), JSON.stringify(sig)); } catch { /* sin almacenamiento */ }
      return sig;
    });
  }, [restaurantId]);

  if (!enviados) return <div aria-busy="true" style={{ minHeight: 120 }} />;

  const visibles = pendientes(lista, enviados, ahora);
  const yaEscritos = lista.length - visibles.length;


  return (
    <div style={{ display: 'grid', gap: 12 }}>
      <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--u-text-2)' }}>
        Tienen puntos y no piden desde hace un mes o más. Escríbeles uno por uno: el mensaje ya dice cuántos puntos tienen y cuánto les falta para un premio.
      </p>

      {visibles.length === 0 ? (
        <Card className="p-6 text-center" style={{ fontSize: 14, color: 'var(--u-text-3)' }}>
          {yaEscritos > 0 ? 'Ya les escribiste a todos. Vuelven a salir en 30 días si no piden.' : 'Nadie con puntos lleva un mes sin pedir. Buena señal.'}
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
        <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
          {visibles.map((c, i) => {
            const tel = waDigits(c.telefono);
            const dias = diasSin(c.ultimoPedido, ahora);
            const texto = mensajeTeExtranamos({ nombre: c.nombre, restaurante: restaurantName, puntos: c.puntos, premios, enlace });
            return (
              <li key={c.customerId} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderTop: i ? '1px solid var(--adm-border)' : 'none' }}>
                <span aria-hidden style={{
                  display: 'grid', placeItems: 'center', width: 40, height: 40, flexShrink: 0, borderRadius: 999,
                  background: 'var(--adm-bg-2)', color: 'var(--u-text-2)', fontSize: 13, fontWeight: 700,
                }}>
                  {iniciales(c.nombre)}
                </span>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ display: 'block', fontSize: 15, fontWeight: 600, color: 'var(--u-text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.nombre}</b>
                  <span style={{ fontSize: 12, color: 'var(--u-text-3)' }}>
                    <span className="tabular-nums">{c.puntos}</span> {c.puntos === 1 ? 'punto' : 'puntos'} · hace {dias} {dias === 1 ? 'día' : 'días'}
                  </span>
                </span>
                {tel && (
                  <a
                    href={`https://wa.me/${tel}?text=${encodeURIComponent(texto)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => marcar(c.customerId)}
                    aria-label={`Escribirle a ${c.nombre} por WhatsApp`}
                    title="Escribir por WhatsApp"
                    className="press"
                    style={{
                      display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, padding: '0 14px',
                      flexShrink: 0, borderRadius: 999, background: '#25D366', color: '#0B3D1F', fontSize: 14, fontWeight: 700, textDecoration: 'none',
                    }}
                  >
                    <Icon name="whatsapp" size={16} />
                    <span className="max-sm:hidden">Escribir</span>
                  </a>
                )}
              </li>
            );
          })}
        </ul>
        </Card>
      )}

      {yaEscritos > 0 && visibles.length > 0 && (
        <p style={{ margin: 0, fontSize: 12, color: 'var(--u-text-3)' }}>
          {yaEscritos === 1 ? 'A 1 ya le escribiste' : `A ${yaEscritos} ya les escribiste`}: vuelven a salir en {DIAS_TE_EXTRANAMOS} días si no piden.
        </p>
      )}
      <p style={{ margin: 0, fontSize: 12, color: 'var(--u-text-3)' }}>
        Nada se manda solo: WhatsApp castiga los envíos masivos desde un número normal.
      </p>
    </div>
  );
}

function iniciales(nombre: string): string {
  const p = nombre.trim().split(/\s+/).filter(Boolean);
  return ((p[0]?.[0] ?? '') + (p[1]?.[0] ?? '')).toUpperCase() || '·';
}
