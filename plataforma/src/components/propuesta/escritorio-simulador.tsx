'use client';

/* ============================================================
   SIMULADOR INTERACTIVO · «Tu estación en Windows»
   ------------------------------------------------------------
   Muestra los cuatro comportamientos reales de Leogin Escritorio
   (leogin-desktop/src-tauri/src/main.rs y ui/):
     1. En caja (nube 🟢) — panel en vivo + prueba de comanda térmica
     2. Sin internet (local 🟡) — respaldo en PC principal + reconexión
     3. Modo cocina (--kds) — pantalla completa sin barras; toca para avanzar
     4. En bandeja — cerrar ≠ salir + toast discreto de actualización

   Patrón accesible de pestañas (role="tablist" + flechas + indicador
   no dependiente solo del color) con anuncio en vivo.
   ============================================================ */

import { useCallback, useRef, useState } from 'react';
import { LeoginMark } from '@/components/leogin-logo';
import { LEOGIN_CORAL, LEOGIN_CREMA } from '@/lib/marca/trazos.mjs';

type ModoId = 'caja' | 'offline' | 'kds' | 'bandeja';

interface Modo {
  id: ModoId;
  etiqueta: string;
  punto: 'verde' | 'ambar' | 'coral';
  subtitulo: string;
}

const MODOS: Modo[] = [
  { id: 'caja', etiqueta: 'En caja', punto: 'verde', subtitulo: 'Nube conectada · Impresora lista' },
  { id: 'offline', etiqueta: 'Sin internet', punto: 'ambar', subtitulo: 'Modo local activo · PC principal' },
  { id: 'kds', etiqueta: 'Modo cocina', punto: 'coral', subtitulo: 'Pantalla completa (--kds)' },
  { id: 'bandeja', etiqueta: 'En bandeja', punto: 'verde', subtitulo: 'Cerrar no apaga · Actualiza sin cortar' },
];

type FaseKds = 'nuevo' | 'cocina' | 'listo';

interface TicketKds {
  id: string;
  mesa: string;
  items: string[];
  tiempo: string;
  fase: FaseKds;
}

const KDS_INICIAL: TicketKds[] = [
  { id: '#128', mesa: 'Mesa 4', items: ['2× Rincón Clásica', '1× Papas con Queso'], tiempo: '04:12', fase: 'cocina' },
  { id: '#129', mesa: 'Para llevar', items: ['1× Doble Bacon', '1× Limonada'], tiempo: '01:45', fase: 'nuevo' },
  { id: '#127', mesa: 'Mesa 1', items: ['3× Alitas BBQ'], tiempo: '06:08', fase: 'listo' },
];

const SIGUIENTE_FASE: Record<FaseKds, FaseKds> = {
  nuevo: 'cocina',
  cocina: 'listo',
  listo: 'nuevo',
};

const ETIQUETA_FASE: Record<FaseKds, string> = {
  nuevo: 'NUEVO',
  cocina: 'EN COCINA',
  listo: 'LISTO',
};

const PEDIDOS_IMPRESION = [
  { num: 131, mesa: 'Mesa 6', detalle: '2× Doble Bacon · 1× Papas', total: 'Q171' },
  { num: 132, mesa: 'Mostrador', detalle: '1× Rincón Clásica · 1× Volcán', total: 'Q84' },
  { num: 133, mesa: 'Mesa 2', detalle: '3× Alitas BBQ · 2× Limonada', total: 'Q189' },
];

export function EscenarioEscritorio() {
  const [modo, setModo] = useState<ModoId>('caja');
  const [indiceImpresion, setIndiceImpresion] = useState(0);
  const [impresiones, setImpresiones] = useState(1);
  const [reconectado, setReconectado] = useState(false);
  const [colaLocal, setColaLocal] = useState(3);
  const [ticketsKds, setTicketsKds] = useState<TicketKds[]>(KDS_INICIAL);
  const [toastEstado, setToastEstado] = useState<'visible' | 'pospuesto' | 'reiniciado'>('visible');
  const [anuncio, setAnuncio] = useState('');
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const seleccionarModo = useCallback((nuevo: ModoId) => {
    setModo(nuevo);
    if (nuevo === 'offline') {
      setReconectado(false);
      setColaLocal(3);
    }
    if (nuevo === 'bandeja') {
      setToastEstado('visible');
    }
    const info = MODOS.find((m) => m.id === nuevo);
    if (info) setAnuncio(`Vista cambiada a ${info.etiqueta}: ${info.subtitulo}`);
  }, []);

  const alTeclaTab = (e: React.KeyboardEvent, idx: number) => {
    let destino = idx;
    if (e.key === 'ArrowRight') destino = (idx + 1) % MODOS.length;
    else if (e.key === 'ArrowLeft') destino = (idx - 1 + MODOS.length) % MODOS.length;
    else if (e.key === 'Home') destino = 0;
    else if (e.key === 'End') destino = MODOS.length - 1;
    else return;

    e.preventDefault();
    seleccionarModo(MODOS[destino].id);
    tabRefs.current[destino]?.focus();
  };

  const imprimirPrueba = () => {
    const siguiente = (indiceImpresion + 1) % PEDIDOS_IMPRESION.length;
    setIndiceImpresion(siguiente);
    setImpresiones((n) => n + 1);
    const p = PEDIDOS_IMPRESION[siguiente];
    setAnuncio(`Comanda #${p.num} de ${p.mesa} enviada a la impresora térmica.`);
  };

  const agregarPedidoLocal = () => {
    setReconectado(false);
    setColaLocal((c) => c + 1);
    setAnuncio('Pedido guardado en la PC principal del local.');
  };

  const reconectarNube = () => {
    setReconectado(true);
    setAnuncio(`Internet restablecido. ${colaLocal} pedidos sincronizados con la nube.`);
  };

  const avanzarTicket = (id: string) => {
    setTicketsKds((prev) =>
      prev.map((t) => {
        if (t.id !== id) return t;
        const nueva = SIGUIENTE_FASE[t.fase];
        setAnuncio(`Pedido ${t.id} de ${t.mesa} movido a ${ETIQUETA_FASE[nueva]}.`);
        return { ...t, fase: nueva };
      }),
    );
  };

  const pedidoActual = PEDIDOS_IMPRESION[indiceImpresion];
  const estadoBandeja: 'verde' | 'ambar' = modo === 'offline' && !reconectado ? 'ambar' : 'verde';
  const etiquetaBandeja =
    estadoBandeja === 'ambar'
      ? 'Modo local activo · PC principal'
      : 'Nube conectada · Rincón 502';

  return (
    <div className="ed-sim" data-modo={modo}>
      <div className="ed-sim-plato" aria-hidden />

      {/* Selector de 4 escenarios reales */}
      <div className="ed-tabs" role="tablist" aria-label="Escenarios de Leogin Escritorio">
        {MODOS.map((m, i) => {
          const activo = modo === m.id;
          return (
            <button
              key={m.id}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              id={`ed-tab-${m.id}`}
              type="button"
              role="tab"
              aria-selected={activo}
              tabIndex={activo ? 0 : -1}
              className="ed-tab"
              onClick={() => seleccionarModo(m.id)}
              onKeyDown={(e) => alTeclaTab(e, i)}
            >
              <span className={`ed-dot ed-dot-${m.punto}`} aria-hidden />
              <span>{m.etiqueta}</span>
            </button>
          );
        })}
      </div>

      {/* Monitor / pantalla de Windows */}
      <div className="ed-monitor">
        <div
          className="ed-pantalla"
          role="tabpanel"
          aria-labelledby={`ed-tab-${modo}`}
          data-pantalla={modo}
        >
          {/* ── MODO 1 · EN CAJA (NUBE 🟢 + IMPRESORA TÉRMICA) ── */}
          {modo === 'caja' && (
            <div className="ed-esc-caja">
              <div className="ed-ventana">
                <header className="ed-win-bar">
                  <span className="ed-win-ico" aria-hidden>
                    <LeoginMark size={11} color={LEOGIN_CREMA} decorativa />
                  </span>
                  <span className="ed-win-tit">Leogin — Rincón 502 · Caja</span>
                  <span className="ed-win-estado ed-win-estado-ok">
                    <i aria-hidden /> Nube conectada
                  </span>
                  <span className="ed-win-ctrl" aria-hidden>
                    <span>—</span>
                    <span>□</span>
                    <span>×</span>
                  </span>
                </header>

                <div className="ed-win-cuerpo">
                  <div className="ed-win-top">
                    <div>
                      <b className="ed-win-h">Pedidos en vivo</b>
                      <small className="ed-win-sub">PC principal · Impresora cocina USB lista</small>
                    </div>
                    <button type="button" className="ed-mini-btn" onClick={imprimirPrueba}>
                      Probar comanda
                    </button>
                  </div>

                  <div className="ed-caja-grid">
                    <ul className="ed-ordenes">
                      <li>
                        <span className="ed-ord-num">#128</span>
                        <span className="ed-ord-txt">
                          <b>Mesa 4</b>
                          <small>2× Rincón Clásica · Papas</small>
                        </span>
                        <span className="ed-tag ed-tag-warn">Cocina</span>
                      </li>
                      <li>
                        <span className="ed-ord-num">#129</span>
                        <span className="ed-ord-txt">
                          <b>Para llevar</b>
                          <small>1× Doble Bacon · Limonada</small>
                        </span>
                        <span className="ed-tag ed-tag-coral">Nuevo</span>
                      </li>
                      <li>
                        <span className="ed-ord-num">#127</span>
                        <span className="ed-ord-txt">
                          <b>Mesa 1</b>
                          <small>3× Alitas BBQ</small>
                        </span>
                        <span className="ed-tag ed-tag-ok">Listo</span>
                      </li>
                    </ul>

                    {/* Mini impresora térmica sacando comanda */}
                    <div className="ed-impresora" aria-live="polite">
                      <div className="ed-imp-ranura" aria-hidden>
                        <span>IMPRESORA COCINA</span>
                        <i />
                      </div>
                      <div className="ed-imp-ticket" key={impresiones}>
                        <div className="ed-imp-papel">
                          <div className="ed-imp-cab">
                            <b>#{pedidoActual.num}</b>
                            <span>{pedidoActual.mesa}</span>
                          </div>
                          <p>{pedidoActual.detalle}</p>
                          <div className="ed-imp-pie">
                            <span>IMPRESA SOLA</span>
                            <b>{pedidoActual.total}</b>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── MODO 2 · SIN INTERNET (RESPALDO LOCAL 🟡) ── */}
          {modo === 'offline' && (
            <div className="ed-esc-offline">
              <div className="ed-ventana">
                <header className="ed-win-bar">
                  <span className="ed-win-ico" aria-hidden>
                    <LeoginMark size={11} color={LEOGIN_CREMA} decorativa />
                  </span>
                  <span className="ed-win-tit">Leogin — Respaldo local</span>
                  <span
                    className={`ed-win-estado ${reconectado ? 'ed-win-estado-ok' : 'ed-win-estado-warn'}`}
                  >
                    <i aria-hidden />
                    {reconectado ? 'Nube reconectada' : 'Sin internet · Red local'}
                  </span>
                  <span className="ed-win-ctrl" aria-hidden>
                    <span>—</span>
                    <span>□</span>
                    <span>×</span>
                  </span>
                </header>

                <div className="ed-off-cuerpo">
                  <div className={`ed-off-banner ${reconectado ? 'is-ok' : ''}`}>
                    <span className="ed-off-badge">
                      {reconectado ? 'SINCRONIZADO' : 'MODO LOCAL ACTIVO'}
                    </span>
                    <b>
                      {reconectado
                        ? `Volvió el internet: ${colaLocal} pedidos enviados a la nube`
                        : 'Internet caído — tu restaurante sigue tomando pedidos'}
                    </b>
                    <p>
                      {reconectado
                        ? 'La ventana vuelve sola a tu panel en la nube sin perder ninguna comanda ni cierre.'
                        : 'La PC principal recibe los pedidos por tu Wi-Fi local y sigue imprimiendo en cocina.'}
                    </p>
                  </div>

                  <div className="ed-off-metricas">
                    <div className="ed-off-caja">
                      <span>Cola local</span>
                      <b>{reconectado ? '0 pendientes' : `${colaLocal} guardados`}</b>
                    </div>
                    <div className="ed-off-caja">
                      <span>Impresora cocina</span>
                      <b className="ed-txt-ok">Activa en red local</b>
                    </div>
                    <div className="ed-off-caja">
                      <span>Nube</span>
                      <b className={reconectado ? 'ed-txt-ok' : 'ed-txt-warn'}>
                        {reconectado ? 'Sincronizada ✓' : 'Esperando señal…'}
                      </b>
                    </div>
                  </div>

                  <div className="ed-off-acciones">
                    {!reconectado ? (
                      <>
                        <button type="button" className="ed-mini-btn ed-mini-btn-sec" onClick={agregarPedidoLocal}>
                          + Simular pedido sin red
                        </button>
                        <button type="button" className="ed-mini-btn" onClick={reconectarNube}>
                          Reconectar internet
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="ed-mini-btn ed-mini-btn-sec"
                        onClick={() => {
                          setReconectado(false);
                          setColaLocal(3);
                        }}
                      >
                        Simular otro corte de internet
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* ── MODO 3 · MODO COCINA (--kds PANTALLA COMPLETA) ── */}
          {modo === 'kds' && (
            <div className="ed-esc-kds">
              <header className="ed-kds-cab">
                <div className="ed-kds-marca">
                  <span className="ed-win-ico" aria-hidden>
                    <LeoginMark size={11} color={LEOGIN_CREMA} decorativa />
                  </span>
                  <b>Cocina · Pantalla completa</b>
                  <span className="ed-kds-flag">--kds</span>
                </div>
                <span className="ed-kds-hint">Toca una comanda para moverla</span>
              </header>

              <div className="ed-kds-grid">
                {ticketsKds.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className="ed-kds-card"
                    data-fase={t.fase}
                    onClick={() => avanzarTicket(t.id)}
                  >
                    <span className="ed-kds-card-top">
                      <b>
                        {t.id} · {t.mesa}
                      </b>
                      <span className="ed-kds-chip">{ETIQUETA_FASE[t.fase]}</span>
                    </span>
                    <span className="ed-kds-items">
                      {t.items.map((it) => (
                        <span key={it}>{it}</span>
                      ))}
                    </span>
                    <span className="ed-kds-pie">
                      <span>{t.tiempo}</span>
                      <span>Tocar para avanzar →</span>
                    </span>
                  </button>
                ))}
              </div>

              <footer className="ed-kds-barra">
                <span>Sin barra de Windows · Sin pestañas · Sin distracciones</span>
                <span>3 comandas activas</span>
              </footer>
            </div>
          )}

          {/* ── MODO 4 · EN BANDEJA + TOAST DE ACTUALIZACIÓN ── */}
          {modo === 'bandeja' && (
            <div className="ed-esc-bandeja">
              <div className="ed-fondo-win">
                <div className="ed-desk-nota">
                  <span className="ed-desk-tag">CERRAR VENTANA ≠ SALIR</span>
                  <b>Cerraste la ventana, pero Leogin sigue cuidando el local</b>
                  <p>
                    Corre en segundo plano desde la bandeja del sistema, arranca con Windows y te avisa cuando hay mejoras sin cortar tu turno.
                  </p>
                </div>

                <div className="ed-bandeja-grid">
                  {/* Toast de actualización (esquina inferior izquierda, igual que ui/toast.html) */}
                  <div className="ed-toast-box">
                    {toastEstado === 'visible' && (
                      <div className="ed-toast">
                        <div className="ed-toast-top">
                          <span className="ed-win-ico" aria-hidden>
                            <LeoginMark size={11} color={LEOGIN_CREMA} decorativa />
                          </span>
                          <div>
                            <b>Actualización lista</b>
                            <small>Leogin Escritorio se descargó en segundo plano.</small>
                          </div>
                        </div>
                        <div className="ed-toast-btns">
                          <button
                            type="button"
                            className="ed-toast-pri"
                            onClick={() => {
                              setToastEstado('reiniciado');
                              setAnuncio('Actualización aplicada al instante.');
                            }}
                          >
                            Reiniciar ahora
                          </button>
                          <button
                            type="button"
                            className="ed-toast-sec"
                            onClick={() => {
                              setToastEstado('pospuesto');
                              setAnuncio('Actualización pospuesta para después del turno.');
                            }}
                          >
                            Después
                          </button>
                        </div>
                      </div>
                    )}
                    {toastEstado === 'pospuesto' && (
                      <div className="ed-toast ed-toast-ok">
                        <b>Tu turno sigue sin interrupciones</b>
                        <small>Se aplicará cuando cierres el día o cuando tú elijas.</small>
                        <button type="button" className="ed-toast-link" onClick={() => setToastEstado('visible')}>
                          Ver aviso otra vez
                        </button>
                      </div>
                    )}
                    {toastEstado === 'reiniciado' && (
                      <div className="ed-toast ed-toast-ok">
                        <b>¡Actualizado en segundos!</b>
                        <small>Tu sesión, tus impresoras y tu PC principal siguen intactas.</small>
                        <button type="button" className="ed-toast-link" onClick={() => setToastEstado('visible')}>
                          Ver aviso otra vez
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Menú real de la bandeja del sistema (main.rs) */}
                  <div className="ed-tray-menu" aria-label="Menú de la bandeja del sistema">
                    <div className="ed-tray-item ed-tray-item-hi">
                      <b>Abrir Leogin</b>
                    </div>
                    <div className="ed-tray-sep" />
                    <div className="ed-tray-item">
                      <span className="ed-dot ed-dot-verde" aria-hidden />
                      <span>Nube conectada</span>
                    </div>
                    <div className="ed-tray-item">Estado del modo local</div>
                    <div className="ed-tray-item">Buscar actualizaciones</div>
                    <div className="ed-tray-item">Cambiar de cuenta o restaurante</div>
                    <div className="ed-tray-sep" />
                    <div className="ed-tray-item ed-tray-mute">Salir de Leogin</div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Barra de tareas de Windows (desaparece en Modo cocina --kds) */}
          {modo !== 'kds' && (
            <div className="ed-taskbar" aria-hidden>
              <div className="ed-tb-izq">
                <span className="ed-tb-win">
                  <span /><span /><span /><span />
                </span>
                <span className={`ed-tb-app ${modo !== 'bandeja' ? 'is-activa' : ''}`}>
                  <span style={{ background: LEOGIN_CORAL }} className="ed-tb-app-ico">
                    <LeoginMark size={10} color={LEOGIN_CREMA} decorativa />
                  </span>
                  <span>Leogin</span>
                </span>
              </div>

              <div className="ed-tb-der">
                <span className="ed-tb-estado">
                  <span className={`ed-dot ed-dot-${estadoBandeja}`} />
                  <span>{etiquetaBandeja}</span>
                </span>
                <span className="ed-tb-reloj">20:42</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Pie descriptivo del escenario actual */}
      <p className="ed-sim-pie">
        <span className={`ed-dot ed-dot-${MODOS.find((m) => m.id === modo)?.punto ?? 'verde'}`} aria-hidden />
        <span>
          <b>{MODOS.find((m) => m.id === modo)?.etiqueta}:</b>{' '}
          {MODOS.find((m) => m.id === modo)?.subtitulo}
        </span>
      </p>

      <p className="pr-vivo" role="status" aria-live="polite">
        {anuncio}
      </p>
    </div>
  );
}
