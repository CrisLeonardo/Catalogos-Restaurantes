'use client';

/* ============================================================
   HERO · «Pídelo tú mismo», dentro de la portada
   ------------------------------------------------------------
   La prueba de que Leogin funciona se ve en la primera pantalla: un cliente
   pide desde su celular, la comanda sale en la cocina, pasa a «lista» y la
   caja suma. Solo y en bucle al llegar; en cuanto alguien toca el celular,
   el control es suyo. Con «reducir movimiento» no hay bucle: se queda el
   pedido ya cobrado, quieto.

   Los platillos, fotos y precios son los de Rincón 502 (la demo, datos
   ficticios): lib/demo-menu.ts.
   ============================================================ */

import { useCallback, useEffect, useRef, useState } from 'react';

type Plato = { id: string; nombre: string; precio: number; foto: string };

const MENU: Plato[] = [
  { id: 'clasica', nombre: 'Rincón Clásica', precio: 52, foto: 'rincon-clasica' },
  { id: 'bacon', nombre: 'Doble Bacon', precio: 68, foto: 'doble-bacon' },
  { id: 'papas', nombre: 'Papas con Queso', precio: 35, foto: 'papas-con-queso' },
  { id: 'volcan', nombre: 'Volcán de Chocolate', precio: 32, foto: 'volcan-de-chocolate' },
];

type Fase = 'armando' | 'nuevo' | 'cocina' | 'listo' | 'cobrado';
type Carrito = Record<string, number>;

const CAJA_BASE = 1240;
const PASOS: { fase: Fase[]; nombre: string }[] = [
  { fase: ['nuevo'], nombre: 'Pedido' },
  { fase: ['cocina', 'listo'], nombre: 'Cocina' },
  { fase: ['cobrado'], nombre: 'Caja' },
];
const CHIP: Record<Exclude<Fase, 'armando'>, string> = {
  nuevo: 'NUEVO', cocina: 'EN COCINA', listo: 'LISTO', cobrado: 'COBRADO',
};
const AVISO: Record<Fase, string> = {
  armando: '',
  nuevo: 'Pedido enviado a la cocina.',
  cocina: 'La cocina lo está preparando.',
  listo: '¡Listo! Ya sale a tu mesa.',
  cobrado: 'Cobrado. La caja ya lo suma.',
};

const q = (n: number) => `Q${n.toLocaleString('en-US')}`;

/** El número sube hasta su valor nuevo en vez de saltar. */
function Contador({ valor }: { valor: number }) {
  const [mostrado, setMostrado] = useState(valor);
  const previo = useRef(valor);
  useEffect(() => {
    const desde = previo.current;
    previo.current = valor;
    if (desde === valor || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setMostrado(valor);
      return;
    }
    const t0 = performance.now();
    let id = 0;
    const paso = (t: number) => {
      const p = Math.min(1, (t - t0) / 800);
      const e = 1 - Math.pow(1 - p, 4);
      setMostrado(Math.round(desde + (valor - desde) * e));
      if (p < 1) id = requestAnimationFrame(paso);
    };
    id = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(id);
  }, [valor]);
  return <>{q(mostrado)}</>;
}

export function HeroPedido() {
  const [carrito, setCarrito] = useState<Carrito>({});
  const [fase, setFase] = useState<Fase>('armando');
  const [orden, setOrden] = useState(128);
  const [cobrado, setCobrado] = useState(0);
  const [manual, setManual] = useState(false);
  const [pausa, setPausa] = useState(false);
  const [enPantalla, setEnPantalla] = useState(true);
  const [sinMovimiento, setSinMovimiento] = useState(false);
  const raiz = useRef<HTMLDivElement>(null);
  const ejemploFijo = useRef(false); // el pedido ya cobrado que se muestra quieto no suma otra vez

  const lineas = MENU.filter((p) => (carrito[p.id] ?? 0) > 0);
  const total = lineas.reduce((s, p) => s + p.precio * (carrito[p.id] ?? 0), 0);
  const cantidad = lineas.reduce((s, p) => s + (carrito[p.id] ?? 0), 0);

  /* Visible en pantalla: el bucle solo corre mientras se mira. */
  useEffect(() => {
    const el = raiz.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setEnPantalla(e.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  /* «Reducir movimiento»: un pedido ya cobrado, quieto. */
  useEffect(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    setSinMovimiento(true);
    setManual(true);
    ejemploFijo.current = true;
    setCarrito({ clasica: 2, papas: 1 });
    setFase('cobrado');
    setCobrado(2 * 52 + 35);
  }, []);

  const cambiar = useCallback((id: string, delta: number) => {
    setCarrito((c) => {
      const n = Math.max(0, Math.min(9, (c[id] ?? 0) + delta));
      return { ...c, [id]: n };
    });
  }, []);

  const pedir = useCallback(() => setFase('nuevo'), []);
  const reiniciar = useCallback(() => {
    setCarrito({});
    setFase('armando');
    setOrden((o) => o + 1);
  }, []);

  /* El pedido avanza solo: nuevo → cocina → lista → cobrado. */
  useEffect(() => {
    const espera: Partial<Record<Fase, [Fase, number]>> = {
      nuevo: ['cocina', 1800],
      cocina: ['listo', 2800],
      listo: ['cobrado', 1700],
    };
    const paso = espera[fase];
    if (!paso) return; // avanzar de fase no es movimiento: también con «reducir movimiento»
    const t = setTimeout(() => setFase(paso[0]), paso[1]);
    return () => clearTimeout(t);
  }, [fase]);

  /* Al cobrar, la caja suma. */
  const totalCobrado = useRef(0);
  useEffect(() => {
    if (fase === 'nuevo') totalCobrado.current = total;
    if (fase === 'cobrado') {
      if (ejemploFijo.current) { ejemploFijo.current = false; return; }
      setCobrado((c) => c + totalCobrado.current);
    }
  }, [fase]); // eslint-disable-line react-hooks/exhaustive-deps

  /* El guion de bienvenida: arma un pedido, lo envía y, tras cobrarlo, vuelve a empezar. */
  useEffect(() => {
    if (manual || pausa || !enPantalla || sinMovimiento) return;
    const ts: ReturnType<typeof setTimeout>[] = [];
    const en = (ms: number, f: () => void) => ts.push(setTimeout(f, ms));
    if (fase === 'armando') {
      // Valores absolutos: si el guion se corta y vuelve a empezar, no suma de más.
      en(1100, () => setCarrito({ clasica: 1 }));
      en(1700, () => setCarrito({ clasica: 2 }));
      en(2500, () => setCarrito({ clasica: 2, papas: 1 }));
      en(3900, pedir);
    } else if (fase === 'cobrado') {
      en(3600, reiniciar);
    }
    return () => ts.forEach(clearTimeout);
  }, [fase, manual, pausa, enPantalla, sinMovimiento, pedir, reiniciar]);

  const tomarControl = () => setManual(true);
  const enviado = fase !== 'armando';
  const paso = PASOS.findIndex((p) => p.fase.includes(fase));
  const hayAuto = !manual && !sinMovimiento;

  return (
    <div className="pr-stage" ref={raiz} data-fase={fase} data-auto={hayAuto && !pausa ? '' : undefined}>
      <div className="pr-plato" aria-hidden />

      {/* ── El celular del cliente ───────────────────────── */}
      <div className="pr-tel" onPointerDownCapture={tomarControl} onKeyDownCapture={tomarControl}>
        <div className="pr-tel-pantalla">
          <header className="pr-tel-cabeza">
            <span className="pr-tel-marca" aria-hidden>R</span>
            <span>
              <b>Rincón 502</b>
              <small>Mesa 4 · pide aquí</small>
            </span>
            <span className="pr-tel-demo">Demo</span>
          </header>

          <ul className="pr-tel-lista">
            {MENU.map((p) => {
              const n = carrito[p.id] ?? 0;
              return (
                <li key={p.id} data-activo={n > 0 ? '' : undefined}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/demo/rincon502/${p.foto}.webp`} alt="" width={48} height={48} loading="eager" />
                  <span className="pr-tel-nombre">
                    <b>{p.nombre}</b>
                    <small>{q(p.precio)}</small>
                  </span>
                  <span className="pr-paso" role="group" aria-label={p.nombre}>
                    <button type="button" onClick={() => cambiar(p.id, -1)} disabled={n === 0 || enviado} aria-label={`Quitar ${p.nombre}`}>−</button>
                    <output aria-live="off">{n}</output>
                    <button type="button" onClick={() => cambiar(p.id, 1)} disabled={enviado} aria-label={`Agregar ${p.nombre}`}>+</button>
                  </span>
                </li>
              );
            })}
          </ul>

          <div className="pr-tel-pie">
            {fase === 'armando' && (
              <button type="button" className="pr-tel-pedir" onClick={pedir} disabled={cantidad === 0}>
                {cantidad === 0 ? 'Toca + para armar tu pedido' : <>Pedir <span>·</span> {q(total)}</>}
              </button>
            )}
            {enviado && fase !== 'cobrado' && (
              <p className="pr-tel-estado" data-fase={fase}><i aria-hidden /> {AVISO[fase]}</p>
            )}
            {fase === 'cobrado' && (
              <button type="button" className="pr-tel-pedir" data-sec onClick={reiniciar}>
                Hacer otro pedido
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── La cocina y la caja ──────────────────────────── */}
      <div className="pr-cocina">
        <div className="pr-slot" aria-hidden><span>Cocina</span><i /></div>

        <div className="pr-comanda-zona">
          {lineas.length === 0 || fase === 'armando' ? (
            <div className="pr-comanda pr-comanda-vacia" aria-hidden>
              <span>Tu comanda sale aquí</span>
            </div>
          ) : (
            <article className="pr-comanda" key={orden} data-fase={fase} aria-label={`Comanda ${orden}`}>
              <div className="pr-comanda-papel">
                <header>
                  <b>RINCÓN 502</b>
                  <span>#{orden}</span>
                </header>
                <p className="pr-comanda-meta">Mesa 4 · pedido por QR</p>
                <hr />
                <ul>
                  {lineas.map((p) => (
                    <li key={p.id}>
                      <span>{carrito[p.id]}× {p.nombre}</span>
                      <span>{q(p.precio * (carrito[p.id] ?? 0))}</span>
                    </li>
                  ))}
                </ul>
                <hr />
                <p className="pr-comanda-total"><span>TOTAL</span><b>{q(total)}</b></p>
                <p className="pr-chip" data-fase={fase}>{CHIP[fase as Exclude<Fase, 'armando'>]}</p>
                {fase === 'cobrado' && <span className="pr-sello" aria-hidden>Pagado</span>}
              </div>
            </article>
          )}
        </div>

        <ol className="pr-pasos" aria-label="Recorrido del pedido">
          {PASOS.map((p, i) => (
            <li key={p.nombre} data-hecho={i < paso || fase === 'cobrado' ? '' : undefined} data-ahora={i === paso && fase !== 'cobrado' ? '' : undefined}>
              <i aria-hidden />
              {p.nombre}
            </li>
          ))}
        </ol>

        <div className="pr-caja">
          <span>Caja de hoy</span>
          <b><Contador valor={CAJA_BASE + cobrado} /></b>
        </div>
      </div>

      <p className="pr-vivo" role="status" aria-live="polite">{AVISO[fase]}</p>

      {!sinMovimiento && (
        <button
          type="button"
          className="pr-pausa"
          onClick={() => { setPausa((p) => !p); setManual(false); }}
          aria-pressed={pausa}
          aria-label={pausa ? 'Reanudar la animación de ejemplo' : 'Pausar la animación de ejemplo'}
          hidden={manual}
        >
          {pausa ? (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden><path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" /></svg>
          ) : (
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden><rect x="5" y="4" width="5" height="16" rx="1.5" /><rect x="14" y="4" width="5" height="16" rx="1.5" /></svg>
          )}
        </button>
      )}
    </div>
  );
}
