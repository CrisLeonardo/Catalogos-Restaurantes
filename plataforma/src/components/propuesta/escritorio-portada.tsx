import type { CSSProperties } from 'react';
import Link from 'next/link';
import { Icon } from '@/components/icons';
import { LeoginMark } from '@/components/leogin-logo';
import { LEOGIN_CORAL, LEOGIN_CREMA } from '@/lib/marca/trazos.mjs';
import { nombrePlanMinimo } from '@/lib/planes-comparativa';
import { lineasEjemplo, totalEjemplo } from '@/lib/ejemplos-rincon502';

/* ============================================================
   ESCAPARATE EN PORTADA · «Leogin Escritorio»
   ------------------------------------------------------------
   Presenta la app de escritorio para Windows dentro del recorrido
   de la portada («La comanda viva»), conectando con `/descargas`.
   Server component puro: cero JS adicional en la portada.
   ============================================================ */

const DOWNLOAD_HREF = '/api/desktop/download-exe';

const PUNTOS = [
  {
    titulo: 'Siempre lista en la bandeja',
    texto: 'Ícono propio en Windows con punto de estado vivo. Cerrar la ventana no apaga tu restaurante.',
  },
  {
    titulo: 'Cocina a pantalla completa',
    texto: 'Un acceso directo abre el tablero de cocina sin barras ni pestañas que distraigan.',
  },
  {
    titulo: 'Imprime sola y aguanta sin red',
    texto: `En la PC principal del local: comandas automáticas desde ${nombrePlanMinimo('printing')} y respaldo local si se corta internet.`,
  },
];

export function EscritorioPortada() {
  return (
    <section id="escritorio" className="pr-sec pr-esc" aria-labelledby="escritorio-titulo">
      <div className="pr-in">
        <div className="pr-esc-grid">
          {/* ── Columna editorial ─────────────────────────────── */}
          <div className="pr-esc-copy">
            <p className="pr-etiqueta">Leogin Escritorio · Windows 10 / 11</p>
            <h2 id="escritorio-titulo" className="pr-h2" data-pr-titulo>
              <span><i>¿Tienes PC en caja</i></span>{' '}
              <span><i>o cocina?</i></span>{' '}
              <span className="pr-esc-acento"><i>Instálalo.</i></span>
            </h2>
            <p className="pr-lead">
              Tu panel siempre funciona en el navegador sin instalar nada. Pero si tienes una computadora fija en el
              local, <b>Leogin Escritorio</b> la convierte en tu estación de trabajo: ventana propia, modo cocina,
              impresión de comandas y respaldo si se va el internet.
            </p>

            <ul className="pr-esc-lista" data-pr-papeles>
              {PUNTOS.map((p, i) => (
                <li key={p.titulo} style={{ '--k': i } as CSSProperties}>
                  <span className="pr-esc-num" aria-hidden>{`0${i + 1}`}</span>
                  <div>
                    <b>{p.titulo}</b>
                    <p>{p.texto}</p>
                  </div>
                </li>
              ))}
            </ul>

            <div className="pr-hero-ctas">
              <Link href="/descargas" className="pr-btn pr-btn-coral pr-btn-lg">
                Conocer Leogin Escritorio
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
              <a href={DOWNLOAD_HREF} className="pr-btn pr-btn-linea pr-btn-lg">
                <Icon name="download" size={18} />
                Descargar para Windows
              </a>
            </div>
            <p className="pr-micro">
              Incluido desde {nombrePlanMinimo('escritorio')} · Instalador liviano (~10 MB) · Sin permisos de administrador.
            </p>
          </div>

          {/* ── Vista previa de la estación en Windows ─────────── */}
          <div className="pr-esc-visual" data-pr-papeles>
            <div className="pr-esc-plato" aria-hidden />

            <div className="pr-esc-marco" aria-hidden>
              {/* Barra de título Windows */}
              <div className="pr-esc-bar">
                <span className="pr-esc-ico" style={{ background: LEOGIN_CORAL }}>
                  <LeoginMark size={11} color={LEOGIN_CREMA} decorativa />
                </span>
                <span className="pr-esc-win-tit">Leogin Escritorio · Rincón 502</span>
                <span className="pr-esc-vivo">
                  <i />
                  PC principal
                </span>
              </div>

              {/* Interior del panel */}
              <div className="pr-esc-cuerpo">
                <div className="pr-esc-cols">
                  <div className="pr-esc-pedidos">
                    <div className="pr-esc-head">
                      <b>Pedidos en vivo</b>
                      <span>3 activos</span>
                    </div>
                    <div className="pr-esc-fila">
                      <b>#128</b>
                      <span>Mesa 4 · {lineasEjemplo(128, true).join(' · ')}</span>
                      <em data-est="cocina">COCINA</em>
                    </div>
                    <div className="pr-esc-fila">
                      <b>#129</b>
                      <span>Para llevar · {lineasEjemplo(129, true).join(' · ')}</span>
                      <em data-est="nuevo">NUEVO</em>
                    </div>
                    <div className="pr-esc-fila">
                      <b>#127</b>
                      <span>Mesa 1 · {lineasEjemplo(127, true).join(' · ')}</span>
                      <em data-est="listo">LISTO</em>
                    </div>
                  </div>

                  {/* Mini comanda impresa */}
                  <div className="pr-esc-ticket">
                    <div className="pr-esc-ticket-slot">IMPRESORA</div>
                    <div className="pr-esc-ticket-papel">
                      <b>#129 · LLEVAR</b>
                      {lineasEjemplo(129, true).map((l) => <span key={l}>{l}</span>)}
                      <hr />
                      <em>{totalEjemplo(129)} · IMPRESA</em>
                    </div>
                  </div>
                </div>

                {/* Estados en vivo de la bandeja */}
                <div className="pr-esc-estados">
                  <span>
                    <i data-dot="ok" />
                    Nube conectada
                  </span>
                  <span>
                    <i data-dot="warn" />
                    Respaldo sin internet
                  </span>
                  <span>
                    <i data-dot="coral" />
                    Modo cocina --kds
                  </span>
                </div>
              </div>

              {/* Barra de tareas Windows */}
              <div className="pr-esc-taskbar">
                <span className="pr-esc-tb-app">
                  <span className="pr-esc-ico" style={{ background: LEOGIN_CORAL }}>
                    <LeoginMark size={10} color={LEOGIN_CREMA} decorativa />
                  </span>
                  Leogin
                </span>
                <span className="pr-esc-tb-tray">
                  <i />
                  <span>En línea</span>
                  <b>20:42</b>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
