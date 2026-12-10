'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/components/icons';

/**
 * Leogin Escritorio hoy solo compila para Windows (bundle.targets: ["nsis"] en
 * leogin-desktop/src-tauri/tauri.conf.json). En vez de fingir que el botón
 * sirve para cualquiera, avisamos con antelación a quien claramente no está
 * en Windows. Superficie sólida (sin vidrio translúcido).
 */
export function DesktopPlatformNotice({ variante = 'pr' }: { variante?: 'pr' | 'legacy' }) {
  const [platform, setPlatform] = useState<'windows' | 'other' | null>(null);

  useEffect(() => {
    const ua = navigator.userAgent || '';
    if (/Windows/i.test(ua)) {
      setPlatform('windows');
    } else if (/Mac|iPhone|iPad|Android|Linux/i.test(ua)) {
      setPlatform('other');
    }
  }, []);

  if (platform !== 'other') return null;

  if (variante === 'pr') {
    return (
      <p className="ed-so-aviso" role="status">
        <Icon name="alertCircle" size={16} aria-hidden />
        <span>
          Parece que no estás en Windows. Leogin Escritorio es solo para Windows 10/11; en tu equipo puedes usar tu panel completo desde el navegador.
        </span>
      </p>
    );
  }

  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        marginTop: 14,
        padding: '10px 16px',
        borderRadius: 12,
        fontSize: 13,
        color: 'var(--u-text-2)',
        background: 'var(--adm-card, #ffffff)',
        border: '1px solid var(--adm-border, rgba(23,22,26,0.14))',
      }}
    >
      <Icon name="alertCircle" size={15} style={{ color: 'var(--brand-accent-ink)', flexShrink: 0 }} />
      Parece que no estás en Windows — Leogin Escritorio todavía es solo para Windows. En tu equipo, usa tu panel desde el navegador normalmente.
    </div>
  );
}
