'use client';

/* ============================================================
   DEL CHAT AL PEDIDO · Escena interactiva para /vende-en-linea
   ------------------------------------------------------------
   Compara el caos de contestar preguntas sueltas por chat con un
   solo pedido completo que entra ordenado a tu celular. Quien
   visita puede alternar entre ambas vistas y aceptar la comanda.
   ============================================================ */

import { useRef, useState } from 'react';
import { Icon } from '@/components/icons';

type Vista = 'chat' | 'pedido';

const BURBUJAS = [
  { de: 'Andrea', t: '¿Precio de la docena de cupcakes?' },
  { de: 'Luis', t: '¿Hacen envíos a zona 10?' },
  { de: 'Andrea', t: 'Mándame el menú porfa' },
  { de: 'Sofía', t: '¿Me repites cuánto era mi cuenta?' },
  { de: 'Luis', t: '¿Ya viene mi pedido?' },
];

export function ChatAPedidoInteractivo() {
  const [vista, setVista] = useState<Vista>('pedido');
  const [aceptado, setAceptado] = useState(false);
  const [anuncio, setAnuncio] = useState('');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const cambiarVista = (v: Vista) => {
    setVista(v);
    setAnuncio(
      v === 'chat'
        ? 'Vista de chat sin sistema: 47 mensajes sin leer con preguntas repetidas.'
        : 'Vista con Leogin: pedido completo #034 de Andrea López listo para aceptar.',
    );
  };

  const alTecla = (e: React.KeyboardEvent, idx: number) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const siguiente: Vista =
      e.key === 'Home' ? 'chat' : e.key === 'End' ? 'pedido' : idx === 0 ? 'pedido' : 'chat';
    cambiarVista(siguiente);
    tabRefs.current[siguiente === 'chat' ? 0 : 1]?.focus();
  };

  return (
    <div className="vl-sim">
      <div className="vl-plato" aria-hidden />

      <div className="vl-tabs" role="tablist" aria-label="Comparar chat sin sistema y pedido con Leogin">
        <button
          ref={(el) => {
            tabRefs.current[0] = el;
          }}
          id="vl-tab-chat"
          type="button"
          role="tab"
          aria-selected={vista === 'chat'}
          tabIndex={vista === 'chat' ? 0 : -1}
          className="vl-tab"
          onClick={() => cambiarVista('chat')}
          onKeyDown={(e) => alTecla(e, 0)}
        >
          Hoy · 47 mensajes
        </button>
        <button
          ref={(el) => {
            tabRefs.current[1] = el;
          }}
          id="vl-tab-pedido"
          type="button"
          role="tab"
          aria-selected={vista === 'pedido'}
          tabIndex={vista === 'pedido' ? 0 : -1}
          className="vl-tab"
          onClick={() => cambiarVista('pedido')}
          onKeyDown={(e) => alTecla(e, 1)}
        >
          Con Leogin · 1 pedido
        </button>
      </div>

      <div className="vl-escena-box">
        <div
          className="vl-tel"
          role="tabpanel"
          aria-labelledby={vista === 'chat' ? 'vl-tab-chat' : 'vl-tab-pedido'}
        >
          <div className="vl-tel-pant">
            {vista === 'chat' ? (
              <>
                <header className="vl-chat-bar">
                  <span className="vl-chat-av" aria-hidden>D</span>
                  <div>
                    <b>Dulce Antojo</b>
                    <small>47 mensajes sin leer</small>
                  </div>
                </header>
                <div className="vl-chat-mensajes">
                  {BURBUJAS.map((b, i) => (
                    <div key={i} className="vl-burbuja">
                      <small>{b.de}</small>
                      {b.t}
                    </div>
                  ))}
                </div>
                <div className="vl-chat-pie">
                  <button type="button" className="vl-chat-cta" onClick={() => cambiarVista('pedido')}>
                    Ver cómo llega con Leogin →
                  </button>
                </div>
              </>
            ) : (
              <>
                <header className="vl-ped-cab">
                  <b>
                    <i aria-hidden />
                    PEDIDO NUEVO
                  </b>
                  <span>A domicilio · #034</span>
                </header>

                <div className="vl-ped-cuerpo">
                  <article className="vl-ped-ticket">
                    <div className="vl-ped-meta">
                      <span className={`vl-ped-chip ${aceptado ? 'is-ok' : ''}`}>
                        {aceptado ? 'ACEPTADO ✓' : 'NUEVO'}
                      </span>
                      <span>Dulce Antojo</span>
                    </div>

                    <strong>Andrea López</strong>

                    <ul className="vl-ped-items">
                      <li>2× Caja de 6 cupcakes</li>
                      <li>1× Pastel de chocolate</li>
                    </ul>

                    <p className="vl-ped-dato">
                      <Icon name="mapPin" size={14} aria-hidden />
                      <span>Zona 10 · casa verde, portón negro (pin en mapa)</span>
                    </p>
                    <p className="vl-ped-dato">
                      <Icon name="banknote" size={14} aria-hidden />
                      <span>Efectivo · paga con Q200 (llevar Q15 de cambio)</span>
                    </p>

                    <div className="vl-ped-pie">
                      <b>Q185</b>
                      <button
                        type="button"
                        className={`vl-aceptar-btn ${aceptado ? 'is-ok' : ''}`}
                        onClick={() => {
                          const sig = !aceptado;
                          setAceptado(sig);
                          setAnuncio(
                            sig
                              ? 'Pedido #034 aceptado. Andrea ya ve que lo estás preparando.'
                              : 'Pedido #034 vuelto a estado nuevo.',
                          );
                        }}
                      >
                        {aceptado ? 'Preparando ✓' : 'Aceptar pedido'}
                      </button>
                    </div>
                  </article>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <p className="pr-vivo" role="status" aria-live="polite">
        {anuncio}
      </p>
    </div>
  );
}
