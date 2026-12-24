'use client';

/* Escanear el QR de la mesa sin salir de la carta: abrirlo con la cámara del
   teléfono cambia de dirección y se pierde el pedido armado. El lector
   (jsqr) solo se descarga al tocar «Escanear». Es un <dialog> propio para
   quedar encima de la hoja del carrito. */

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { mesaDeQr } from '@/lib/mesa-qr';
import { mesaExiste } from '@/lib/mesa-valida';

export default function EscanerMesa({ local, totalMesas, onMesa, onCerrar }: {
  local: { restaurantId: string; slug?: string | null };
  totalMesas: number;
  onMesa: (mesa: number) => void;
  onCerrar: () => void;
}) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [aviso, setAviso] = useState('');
  const [sinCamara, setSinCamara] = useState(false);
  const ultimo = useRef({ local, totalMesas, onMesa });
  useLayoutEffect(() => { ultimo.current = { local, totalMesas, onMesa }; });

  useLayoutEffect(() => {
    const d = dialogo.current;
    d?.showModal();
    return () => d?.close();
  }, []);

  useEffect(() => {
    let vivo = true;
    let camara: MediaStream | null = null;
    let espera: ReturnType<typeof setTimeout> | undefined;
    const apagar = () => camara?.getTracks().forEach((t) => t.stop());
    (async () => {
      try {
        camara = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (!vivo) { apagar(); return; }
        const { default: jsQR } = await import('jsqr');
        const v = video.current;
        if (!vivo || !v) return;
        v.srcObject = camara;
        await v.play();
        const lienzo = document.createElement('canvas');
        const ctx = lienzo.getContext('2d', { willReadFrequently: true });
        if (!ctx) throw new Error('sin lienzo');
        const mirar = () => {
          if (!vivo) return;
          if (v.videoWidth) {
            const escala = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
            const ancho = Math.round(v.videoWidth * escala);
            const alto = Math.round(v.videoHeight * escala);
            lienzo.width = ancho;
            lienzo.height = alto;
            ctx.drawImage(v, 0, 0, ancho, alto);
            const leido = jsQR(ctx.getImageData(0, 0, ancho, alto).data, ancho, alto, { inversionAttempts: 'dontInvert' });
            if (leido?.data) {
              const { local, totalMesas, onMesa } = ultimo.current;
              const mesa = mesaDeQr(leido.data, local);
              if (mesa !== null && mesaExiste(mesa, totalMesas)) { onMesa(mesa); return; }
              setAviso('Ese código no es de una mesa de este local.');
            }
          }
          espera = setTimeout(mirar, 180);
        };
        mirar();
      } catch {
        apagar();
        if (vivo) setSinCamara(true);
      }
    })();
    return () => { vivo = false; clearTimeout(espera); apagar(); };
  }, []);

  return (
    <dialog
      ref={dialogo}
      aria-label="Escanear el QR de la mesa"
      /* Que Escape, el toque y el Tab no le lleguen a la hoja de abajo. */
      onCancel={(e) => { e.preventDefault(); e.stopPropagation(); onCerrar(); }}
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => e.stopPropagation()}
      style={{ position: 'fixed', inset: 0, width: '100%', height: '100%', maxWidth: '100%', maxHeight: '100%', margin: 0, padding: 0, border: 'none', background: '#000', color: '#fff', overflow: 'hidden' }}
    >
      <video ref={video} muted playsInline aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', display: sinCamara ? 'none' : 'block' }} />
      <div style={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24, textAlign: 'center' }}>
        {!sinCamara && (
          <div aria-hidden style={{ width: 'min(64vw, 240px)', aspectRatio: '1', borderRadius: 24, border: '3px solid #fff', boxShadow: '0 0 0 100vmax rgb(0 0 0 / 0.5)' }} />
        )}
        <p role="status" style={{ position: 'relative', margin: 0, fontWeight: 600, fontSize: 16, maxWidth: 300 }}>
          {sinCamara ? 'No pudimos abrir la cámara. Escribe el número de tu mesa.' : (aviso || 'Apunta al QR de tu mesa')}
        </p>
        <button type="button" className="press" onClick={onCerrar}
          style={{ position: 'relative', minHeight: 48, padding: '0 20px', borderRadius: 999, border: 'none', background: '#fff', color: '#17161A', font: 'inherit', fontWeight: 700, fontSize: 14, cursor: 'pointer' }}>
          {sinCamara ? 'Escribir el número' : 'Mejor escribo el número'}
        </button>
      </div>
    </dialog>
  );
}
