'use client';

import { useState } from 'react';
import { Icon } from '@/components/icons';

/* «Tu carta, lista para compartir» — acceso rápido al enlace del menú
   digital para quien acaba de crear su restaurante (2026-12-08).

   Antes el enlace solo se podía copiar entrando a Atrae clientes, que
   además estaba dentro de Ajustes. Aquí el dueño lo tiene en la primera
   pantalla: el enlace, «Copiar» y «WhatsApp». Dos toques como mucho. */

export function EnlaceCarta({ url, nombre }: { url: string; nombre: string }) {
  const [copiado, setCopiado] = useState(false);
  const [error, setError] = useState(false);
  const visible = url.replace(/^https?:\/\//, '');
  const mensaje = `Mira el menú de ${nombre}: ${url}`;

  async function copiar() {
    try {
      await navigator.clipboard.writeText(url);
      setError(false);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2200);
    } catch {
      setError(true);
    }
  }

  return (
    <section aria-label="Enlace de tu menú" className="rounded-adm-xl border border-adm-border bg-adm-card px-4 py-3.5 shadow-adm-sm md:px-5">
      <p className="m-0 text-[13px] font-medium text-adm-text-3">Tu menú digital ya tiene enlace</p>
      <p className="mt-0.5 mb-0 truncate text-[16px] font-bold tracking-[-0.01em] text-adm-text">{visible}</p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={copiar}
          className="btn-accent inline-flex min-h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-adm-lg border-0 px-4 text-[14px] font-semibold"
        >
          {copiado ? <><Icon name="check" size={15} strokeWidth={2.6} /> Copiado</> : 'Copiar enlace'}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-adm-lg border border-adm-border bg-transparent px-4 text-[14px] font-semibold text-adm-text no-underline"
        >
          <Icon name="whatsapp" size={16} /> WhatsApp
        </a>
      </div>
      {error && (
        <p role="alert" className="mt-2 mb-0 text-[13px] font-medium" style={{ color: 'var(--c-danger)' }}>
          No se pudo copiar. Mantén presionado el enlace y elige «Copiar».
        </p>
      )}
    </section>
  );
}
