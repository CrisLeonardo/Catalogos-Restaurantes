'use client';

/* ============================================================
   VIDEO DE PRESENTACIÓN · «Todo Leogin» (3 min 43 s)
   ------------------------------------------------------------
   Mismo lenguaje visual de «La comanda viva»: escenario oscuro sobre
   tinta, plato coral asomando al fondo, bucle silencioso con pausa
   (WCAG 2.2.2) y una comanda térmica al costado que sirve como índice
   interactivo para saltar a cualquier bloque del video.

   Al abrir, elige `/todo-leogin/vertical.mp4` en pantallas verticales
   y `/todo-leogin/horizontal.mp4` en escritorio/horizontal.
   ============================================================ */

import { getImageProps } from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';

const RUTA = 'todo-leogin';
const CUADRADA = '(max-width: 560px)';
const CLAVE_PAUSA = 'leogin-bucle-pausado';
const ALT = 'Del caos de cinco canales a un solo lugar: recorrido completo por Leogin en 3 minutos y 43 segundos';

interface Capitulo {
  tiempo: string;
  segundo: number;
  titulo: string;
}

const CAPITULOS: Capitulo[] = [
  { tiempo: '0:00', segundo: 0, titulo: 'De cinco canales a un solo lugar' },
  { tiempo: '0:16', segundo: 16, titulo: 'Tu carta con QR y pedidos' },
  { tiempo: '0:57', segundo: 57, titulo: 'Meseros, mesas y cocina' },
  { tiempo: '1:32', segundo: 92, titulo: 'Caja que cuadra e inventario' },
  { tiempo: '1:58', segundo: 118, titulo: 'Puntos, cupones y reservas' },
  { tiempo: '2:35', segundo: 155, titulo: 'Analítica, sin internet y 0 %' },
];

export function VideoPresentacion({ abrirAlEntrar = false }: { abrirAlEntrar?: boolean } = {}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const previewRef = useRef<HTMLVideoElement>(null);
  const playerRef = useRef<HTMLVideoElement>(null);
  const inicioPendiente = useRef<number>(0);
  const autoAbiertoRef = useRef(false);

  const [src, setSrc] = useState<string | null>(null);
  const [enVertical, setEnVertical] = useState(false);
  const [capituloActivo, setCapituloActivo] = useState(0);
  const [enMovimiento, setEnMovimiento] = useState(false);
  const [pausado, setPausado] = useState<boolean | null>(null);
  const [necesitaToque, setNecesitaToque] = useState(false);
  const pausadoRef = useRef(false);
  const empezarRef = useRef<() => void>(() => {});

  /* Bucle silencioso de portada: solo carga cuando entra en vista, respeta
     «reducir movimiento» y ahorro de datos, y recuerda si la persona lo pausó. */
  useEffect(() => {
    const v = previewRef.current;
    if (!v) return;
    const ahorro = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || ahorro) return;

    let guardado = false;
    try { guardado = localStorage.getItem(CLAVE_PAUSA) === '1'; } catch { /* sin almacenamiento */ }
    pausadoRef.current = guardado;
    setPausado(guardado);

    let visible = false;
    const empezar = () => {
      if (pausadoRef.current) return;
      if (!v.src) {
        v.src = window.matchMedia(CUADRADA).matches
          ? `/${RUTA}/bucle-cuadrado.webm`
          : `/${RUTA}/bucle.webm`;
      }
      if (visible) v.play().catch(() => {});
    };
    empezarRef.current = empezar;

    const io = new IntersectionObserver(
      ([e]) => {
        visible = e.isIntersecting;
        if (visible && !v.src && !pausadoRef.current) {
          empezar();
          return;
        }
        if (!v.src || pausadoRef.current) return;
        if (visible) v.play().catch(() => {});
        else v.pause();
      },
      { rootMargin: '120px 0px' },
    );
    io.observe(v);

    return () => { io.disconnect(); };
  }, []);

  /* Cierre limpio del <dialog> + fallback de light-dismiss para navegadores
     sin soporte de `closedby="any"` (Safari). */
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const onClose = () => {
      setSrc(null);
      setNecesitaToque(false);
      inicioPendiente.current = 0;
      if (window.location.pathname === '/video') {
        window.history.replaceState(null, '', '/');
      }
    };
    dialog.addEventListener('close', onClose);

    const sinClosedBy = typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype);
    const onBackdropClick = (e: MouseEvent) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      const dentro = e.clientY >= r.top && e.clientY <= r.bottom && e.clientX >= r.left && e.clientX <= r.right;
      if (!dentro) dialog.close();
    };
    if (sinClosedBy) dialog.addEventListener('click', onBackdropClick);

    return () => {
      dialog.removeEventListener('close', onClose);
      if (sinClosedBy) dialog.removeEventListener('click', onBackdropClick);
    };
  }, []);

  const abrir = useCallback((segundo = 0) => {
    previewRef.current?.pause();
    const vertical = window.matchMedia('(max-aspect-ratio: 4/5)').matches;
    inicioPendiente.current = segundo;
    setEnVertical(vertical);
    setNecesitaToque(false);
    setCapituloActivo(CAPITULOS.reduce((acc, c, i) => (segundo >= c.segundo ? i : acc), 0));
    setSrc(`/${RUTA}/${vertical ? 'vertical' : 'horizontal'}.mp4`);
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);

  useEffect(() => {
    if (!abrirAlEntrar || autoAbiertoRef.current) return;
    autoAbiertoRef.current = true;
    abrir(0);
  }, [abrirAlEntrar, abrir]);

  const cerrar = useCallback(() => {
    dialogRef.current?.close();
  }, []);

  const reproducirConSonido = useCallback(() => {
    const v = playerRef.current;
    if (!v) return;
    v.muted = false;
    v.play()
      .then(() => setNecesitaToque(false))
      .catch(() => {});
  }, []);

  const saltarEnModal = useCallback((segundo: number, idx: number) => {
    setCapituloActivo(idx);
    const v = playerRef.current;
    if (!v) return;
    v.currentTime = segundo;
    v.play()
      .then(() => setNecesitaToque(false))
      .catch(() => setNecesitaToque(true));
  }, []);

  const alCargarMeta = useCallback(() => {
    const v = playerRef.current;
    if (!v) return;
    if (inicioPendiente.current > 0) {
      v.currentTime = inicioPendiente.current;
      inicioPendiente.current = 0;
    }
    v.play()
      .then(() => setNecesitaToque(false))
      .catch(() => setNecesitaToque(true));
  }, []);

  const alAvanzar = useCallback(() => {
    const v = playerRef.current;
    if (!v) return;
    const t = v.currentTime;
    const idx = CAPITULOS.reduce((acc, c, i) => (t >= c.segundo ? i : acc), 0);
    setCapituloActivo((prev) => (prev === idx ? prev : idx));
  }, []);

  const alternarPausa = () => {
    const nuevo = !pausadoRef.current;
    pausadoRef.current = nuevo;
    setPausado(nuevo);
    try { localStorage.setItem(CLAVE_PAUSA, nuevo ? '1' : '0'); } catch { /* sin almacenamiento */ }
    if (nuevo) previewRef.current?.pause();
    else empezarRef.current();
  };

  return (
    <section id="video" className="pr-sec pr-vid" aria-labelledby="video-titulo">
      <div className="pr-vid-plato" aria-hidden />
      <div className="pr-in pr-vid-in">
        <div className="pr-vid-cab">
          <div>
            <p className="pr-etiqueta pr-etiqueta-claro">Recorrido en video · 3 min 43 s</p>
            <h2 id="video-titulo" className="pr-h2 pr-h2-claro" data-pr-titulo>
              <span><i>Míralo todo</i></span>{' '}
              <span className="pr-vid-acento"><i>en acción.</i></span>
            </h2>
          </div>
          <p className="pr-lead pr-lead-claro pr-vid-lead">
            De cinco canales sueltos a un solo lugar. Recorre el salón, la cocina, la caja, los puntos y tu negocio
            con pantallas reales de Leogin.
          </p>
        </div>

        <div className="pr-vid-grid" data-pr-papeles>
          {/* ── Escenario del video ───────────────────────────── */}
          <div className="pr-vid-escenario">
            <div className="pr-vid-marco">
              <button
                type="button"
                className="pr-vid-disparador"
                onClick={() => abrir(0)}
                aria-haspopup="dialog"
              >
                <PortadaVideo />
                <video
                  ref={previewRef}
                  className="pr-vid-bucle"
                  data-on={enMovimiento ? '1' : '0'}
                  muted
                  loop
                  playsInline
                  preload="none"
                  aria-hidden
                  tabIndex={-1}
                  onTimeUpdate={(e) => {
                    const v = e.currentTarget;
                    // Solo se revela cuando el bucle ya pasó su entrada oscura y tiene cuadro listo.
                    if (!enMovimiento && !v.paused && v.readyState >= 3 && v.currentTime >= 2.2) {
                      setEnMovimiento(true);
                    }
                  }}
                />
                <span className="pr-vid-velo" aria-hidden />
                <span className="pr-vid-centro">
                  <span className="pr-vid-play" aria-hidden>
                    <svg viewBox="0 0 24 24" width="26" height="26"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
                  </span>
                  <span className="pr-vid-play-txt">
                    Ver presentación completa
                    <span className="sr-only"> de Leogin (3 minutos y 43 segundos)</span>
                  </span>
                </span>
              </button>

              <span className="pr-vid-sello" aria-hidden>
                <i />
                TODO LEOGIN · 3:43
              </span>

              {pausado !== null && (
                <button
                  type="button"
                  className="pr-vid-pausa"
                  onClick={alternarPausa}
                  aria-label={pausado ? 'Reanudar la vista previa animada' : 'Pausar la vista previa animada'}
                  title={pausado ? 'Reanudar la vista previa animada' : 'Pausar la vista previa animada'}
                >
                  {pausado ? (
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
                  ) : (
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden><path d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" fill="currentColor" /></svg>
                  )}
                </button>
              )}
            </div>
            <p className="pr-vid-pie">
              <span>Con voz y pantallas reales de Rincón 502</span>
              <span>Formato adaptado a tu pantalla</span>
            </p>
          </div>

          {/* ── Comanda térmica interactiva: salta a cada bloque ── */}
          <aside className="pr-vid-programa" aria-label="Capítulos del video">
            <div className="pr-vid-ticket">
              <div className="pr-vid-ticket-papel">
                <header className="pr-vid-ticket-cab">
                  <span>PROGRAMA</span>
                  <span>03:43</span>
                </header>
                <p className="pr-vid-ticket-tit">Salta directo a lo que quieres ver</p>
                <ol className="pr-vid-caps">
                  {CAPITULOS.map((c) => (
                    <li key={c.tiempo}>
                      <button
                        type="button"
                        className="pr-vid-cap"
                        onClick={() => abrir(c.segundo)}
                        aria-haspopup="dialog"
                      >
                        <span className="pr-vid-cap-t">{c.tiempo}</span>
                        <span className="pr-vid-cap-n">{c.titulo}</span>
                        <span className="pr-vid-cap-ir" aria-hidden>
                          <svg viewBox="0 0 24 24" width="14" height="14"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
                <p className="pr-vid-ticket-pie">
                  <span className="pr-barcode" aria-hidden />
                  Toca cualquier línea para verla
                </p>
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* ── Sala de proyección (modal nativo con light-dismiss) ── */}
      <dialog
        ref={dialogRef}
        className={`pr-vid-dialog${enVertical ? ' is-vertical' : ''}`}
        aria-label={ALT}
        {...({ closedby: 'any' } as Record<string, string>)}
      >
        <div className="pr-vid-modal-caja">
          <header className="pr-vid-modal-cab">
            <span className="pr-vid-modal-tit">
              <i aria-hidden />
              Todo Leogin · {CAPITULOS[capituloActivo]?.titulo}
            </span>
            <button type="button" className="pr-vid-cerrar" onClick={cerrar} aria-label="Cerrar el video">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden>
                <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
              </svg>
            </button>
          </header>

          {src && (
            <div className="pr-vid-player-wrap">
              <video
                ref={playerRef}
                key={src}
                src={src}
                poster={`/${RUTA}/${enVertical ? 'portada-cuadrada' : 'portada'}.jpg`}
                className="pr-vid-player"
                controls
                autoPlay
                playsInline
                onLoadedMetadata={alCargarMeta}
                onPlay={() => setNecesitaToque(false)}
                onTimeUpdate={alAvanzar}
                aria-label={ALT}
              />
              {necesitaToque && (
                <button
                  type="button"
                  className="pr-vid-auto-play"
                  onClick={reproducirConSonido}
                  aria-label="Reproducir presentación de Leogin con sonido"
                >
                  <span className="pr-vid-play" aria-hidden>
                    <svg viewBox="0 0 24 24" width="28" height="28"><path d="M8 5.5v13l11-6.5z" fill="currentColor" /></svg>
                  </span>
                  <span className="pr-vid-play-txt">Toca para reproducir con sonido</span>
                </button>
              )}
            </div>
          )}

          {!enVertical && (
            <nav className="pr-vid-modal-caps" aria-label="Saltar a capítulo">
              {CAPITULOS.map((c, i) => (
                <button
                  key={c.tiempo}
                  type="button"
                  data-activo={i === capituloActivo ? '' : undefined}
                  onClick={() => saltarEnModal(c.segundo, i)}
                >
                  <b>{c.tiempo}</b>
                  <span>{c.titulo}</span>
                </button>
              ))}
            </nav>
          )}
        </div>
      </dialog>
    </section>
  );
}

function PortadaVideo() {
  const {
    props: { srcSet: telefono },
  } = getImageProps({
    alt: ALT,
    src: `/${RUTA}/portada-cuadrada.jpg`,
    width: 1080,
    height: 1080,
    sizes: '94vw',
  });
  const {
    props: { srcSet: ancha, ...resto },
  } = getImageProps({
    alt: ALT,
    src: `/${RUTA}/portada.jpg`,
    width: 1920,
    height: 1080,
    sizes: '(max-width: 900px) 94vw, 760px',
  });

  return (
    <picture>
      <source media={CUADRADA} srcSet={telefono} sizes="94vw" />
      <img {...resto} srcSet={ancha} alt="" className="pr-vid-img" loading="eager" decoding="async" />
    </picture>
  );
}
