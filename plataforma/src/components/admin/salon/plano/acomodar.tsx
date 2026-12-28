'use client';

/* ACOMODAR — el dueño pone sus mesas y el local se dibuja solo.
   ------------------------------------------------------------------
   Maqueta aprobada: docs/diseno/pedidos-restaurante-vivo (22-dic-2026).

   Se toca una pieza de la bandeja y aparece en el plano; se arrastra y
   las paredes la siguen. Abajo, solo lo de la pieza elegida. No se guarda
   nada hasta «Listo», y todo se puede deshacer.

   Es el único editor del salón: Ajustes › Salón enlaza aquí. */

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Icon } from '@/components/icons';
import { useConfirm } from '@/components/ui/confirm-dialog';
import Link from '@/components/admin/panel-link';
import { useLeaveGuard } from '@/components/admin/save-bar';
import { FIXTURE_META } from '@/components/admin/salon/fixtures';
import { guardarPlano } from '@/lib/actions/plano';
import { MAX_NUMERO_MESA } from '@/lib/mesa-valida';
import { MAX_NIVELES, mesasSinLugar, siguienteMesa } from '@/lib/plano-guardar';
import {
  LOCAL_W, alinearMesas, cambiarTamano, esAlAire, girarPieza, lugarParaMesa, medirLocal, piezaNueva,
  planoAutomatico, puntoGuardado, trazarLocal,
} from '@/lib/plano-dibujo';
import type { FixtureKind, FloorFixture, FloorPlan, FloorTable } from '@/lib/theme/defaults';
import LocalDibujado from './local-dibujado';
import { MuestraDePieza, type PiezaDeBandeja } from './piezas-local';
import { useLimites } from './use-limites';
import { useTamano, type Tamano } from './use-tamano';
import plano from './plano.module.css';
import css from './acomodar.module.css';

const BANDEJA: [PiezaDeBandeja, string][] = [
  ['m2', 'Mesa de 2'], ['m4', 'Mesa de 4'], ['m6', 'Mesa de 6'],
  ['kitchen', 'Cocina'], ['bar', 'Barra'], ['reception', 'Recepción'], ['cashier', 'Caja'],
  ['restroom', 'Baños'], ['entrance', 'Entrada'], ['wall', 'Muro'],
];
/** Aire del lienzo alrededor del local, para soltar piezas en la orilla. */
const ORILLA = 64;
const DEDO = 44;
const uid = (p: string) => `${p}${Math.random().toString(36).slice(2, 8)}`;
const idMesa = (n: number) => `m${n}`;

export default function Acomodar({ restaurantId, inicial, mesas, cupo, nivelInicial, tamInicial, onListo, onSalir }: {
  restaurantId: string;
  /** El plano guardado, o `null` si todavía sale el automático. */
  inicial: FloorPlan | null;
  /** Cuántas mesas tiene hoy el restaurante. */
  mesas: number;
  cupo: number | 'unlimited';
  nivelInicial?: string | null;
  tamInicial: Tamano;
  onListo: (texto: string) => void;
  onSalir: () => void;
}) {
  const [plan, setPlan] = useState<FloorPlan>(() => inicial ?? planoAutomatico(Array.from({ length: Math.max(0, mesas) }, (_, i) => i + 1)));
  const [antes, setAntes] = useState<FloorPlan[]>([]);
  const [nivel, setNivel] = useState(() => (plan.levels.some((l) => l.id === nivelInicial) ? nivelInicial! : plan.levels[0]?.id ?? ''));
  const [elegida, setElegida] = useState<string | null>(null);
  const [nueva, setNueva] = useState<string | null>(null);
  const [renombrando, setRenombrando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, startGuardar] = useTransition();
  const { confirm, dialog } = useConfirm();
  const cambiado = antes.length > 0;
  const avisoSalir = useLeaveGuard(cambiado && !guardando);

  const alCambiar = useCallback((f: (p: FloorPlan) => FloorPlan) => {
    setAntes((h) => [...h.slice(-39), plan]);
    setPlan(f);
    setError(null);
  }, [plan]);
  const deshacer = useCallback(() => {
    const ultimo = antes.at(-1);
    if (!ultimo) return;
    setPlan(ultimo);
    setAntes((h) => h.slice(0, -1));
    setNueva(null);
    setElegida(null);
    if (!ultimo.levels.some((l) => l.id === nivel)) setNivel(ultimo.levels[0]?.id ?? '');
  }, [antes, nivel]);

  const mesa = plan.tables.find((t) => idMesa(t.n) === elegida) ?? null;
  const pieza = (plan.fixtures ?? []).find((f) => f.id === elegida) ?? null;
  const cambiaMesa = (n: number, c: Partial<FloorTable>) =>
    alCambiar((p) => ({ ...p, tables: p.tables.map((t) => (t.n === n ? { ...t, ...c } : t)) }));
  const cambiaPieza = (id: string, f: (x: FloorFixture) => FloorFixture) =>
    alCambiar((p) => ({ ...p, fixtures: (p.fixtures ?? []).map((x) => (x.id === id ? f(x) : x)) }));

  /* ── Poner y quitar ─────────────────────────────────────── */
  const tope = Math.min(MAX_NUMERO_MESA, cupo === 'unlimited' ? MAX_NUMERO_MESA : cupo);
  const siguiente = siguienteMesa(plan, mesas);
  const sinCupo = siguiente > tope;
  const faltan = mesasSinLugar(plan, mesas);

  const poner = (p: PiezaDeBandeja) => {
    if (p === 'm2' || p === 'm4' || p === 'm6') {
      if (sinCupo) return;
      const t: FloorTable = { n: siguiente, level: nivel, ...lugarParaMesa(plan, nivel), seats: Number(p[1]), shape: 'circle' };
      alCambiar((x) => ({ ...x, tables: [...x.tables, t] }));
      setElegida(idMesa(t.n));
      setNueva(idMesa(t.n));
      return;
    }
    const f = piezaNueva(plan, nivel, p as FixtureKind, uid('f'));
    alCambiar((x) => ({ ...x, fixtures: [...(x.fixtures ?? []), f] }));
    setElegida(f.id);
    setNueva(f.id);
  };

  const quitar = useCallback(() => {
    if (!elegida) return;
    alCambiar((p) => ({
      ...p,
      tables: p.tables.filter((t) => idMesa(t.n) !== elegida),
      fixtures: (p.fixtures ?? []).filter((f) => f.id !== elegida),
    }));
    setElegida(null);
  }, [elegida, alCambiar]);

  /* ── Niveles ────────────────────────────────────────────── */
  const agregarNivel = () => {
    const id = uid('l');
    alCambiar((p) => ({ ...p, levels: [...p.levels, { id, name: ['Salón', 'Terraza', 'Segundo nivel'][p.levels.length] ?? `Nivel ${p.levels.length + 1}` }] }));
    setNivel(id);
    setElegida(null);
    setRenombrando(true);
  };
  const quitarNivel = async () => {
    const l = plan.levels.find((x) => x.id === nivel);
    const cuantas = plan.tables.filter((t) => t.level === nivel).length;
    if (!l || plan.levels.length < 2) return;
    if (cuantas > 0 && !(await confirm({
      title: `¿Quitar ${l.name}?`,
      description: `${cuantas === 1 ? 'Su mesa sale' : `Sus ${cuantas} mesas salen`} del plano. No se borran: puedes ponerlas en otro nivel.`,
      confirmLabel: 'Quitar nivel',
    }))) return;
    const quedan = plan.levels.filter((x) => x.id !== nivel);
    alCambiar((p) => ({
      ...p, levels: quedan,
      tables: p.tables.filter((t) => t.level !== nivel),
      fixtures: (p.fixtures ?? []).filter((f) => f.level !== nivel),
    }));
    setNivel(quedan[0].id);
    setElegida(null);
    setRenombrando(false);
  };

  /* ── Guardar ────────────────────────────────────────────── */
  const listo = () => {
    if (!cambiado) { onSalir(); return; }
    setError(null);
    startGuardar(async () => {
      const res = await guardarPlano(restaurantId, plan).catch(() => ({ error: 'No se pudo guardar. Revisa la conexión e inténtalo otra vez.' }));
      if ('error' in res && res.error) { setError(res.error); return; }
      const total = 'mesas' in res ? res.mesas ?? mesas : mesas;
      onListo(total > mesas ? `Plano guardado. Ahora tienes ${total} mesas.` : 'Plano guardado.');
    });
  };
  const salir = async () => {
    if (cambiado && !(await confirm({
      title: '¿Salir sin guardar?', description: 'Lo que acomodaste se pierde.', confirmLabel: 'Salir sin guardar', cancelLabel: 'Seguir aquí',
    }))) return;
    onSalir();
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'z') { e.preventDefault(); deshacer(); }
      if ((e.key === 'Delete' || e.key === 'Backspace') && elegida) { e.preventDefault(); quitar(); }
      if (e.key === 'Escape' && elegida) setElegida(null);
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [deshacer, quitar, elegida]);

  const nombre = plan.levels.find((l) => l.id === nivel)?.name ?? '';

  return (
    <div className={css.taller}>
      <div className={css.barra}>
        <div className={css.niveles}>
          {plan.levels.map((l) => (l.id === nivel && renombrando ? (
            <span key={l.id} className={css.renombrar}>
              <input
                autoFocus
                aria-label="Nombre de este nivel"
                maxLength={24}
                defaultValue={l.name}
                onFocus={(e) => e.currentTarget.select()}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur(); }}
                onBlur={(e) => {
                  const v = e.currentTarget.value.trim();
                  if (v && v !== l.name) alCambiar((p) => ({ ...p, levels: p.levels.map((x) => (x.id === l.id ? { ...x, name: v } : x)) }));
                  setRenombrando(false);
                }}
              />
              {plan.levels.length > 1 && (
                <button type="button" onPointerDown={(e) => e.preventDefault()} onClick={() => void quitarNivel()}>Quitar nivel</button>
              )}
            </span>
          ) : (
            <button
              key={l.id}
              type="button"
              className="pase-ficha"
              aria-pressed={l.id === nivel}
              title={l.id === nivel ? 'Toca otra vez para cambiarle el nombre' : undefined}
              onClick={() => { if (l.id === nivel) setRenombrando(true); else { setNivel(l.id); setElegida(null); setNueva(null); } }}
            >
              {l.name}
              {l.id === nivel && <Icon name="edit" size={14} />}
            </button>
          )))}
          {plan.levels.length < MAX_NIVELES && !renombrando && (
            <button type="button" className={css.otroNivel} onClick={agregarNivel}><Icon name="plus" size={16} /><span>Otro nivel</span></button>
          )}
        </div>
        <button type="button" className="pase-boton" data-ico onClick={deshacer} disabled={!cambiado || guardando} aria-label="Deshacer" title="Deshacer (Ctrl+Z)"><Icon name="undo" size={18} /></button>
        <button type="button" className="pase-boton" onClick={() => { alCambiar((p) => alinearMesas(p, nivel)); setNueva(null); }} disabled={guardando} aria-label="Alinear las mesas" title="Alinear las mesas"><Icon name="grid" size={17} /><span className={css.enPc}>Alinear</span></button>
        {cambiado && <button type="button" className={`pase-boton ${css.cancelar}`} data-solo onClick={() => void salir()} disabled={guardando}>Cancelar</button>}
        <button type="button" className="pase-boton" data-pri onClick={listo} disabled={guardando}>{guardando ? 'Guardando…' : 'Listo'}</button>
      </div>

      {error && <p role="alert" className={css.error}>{error}</p>}

      <div className={css.mesa}>
        <div className={css.lado}>
          <div className={css.bandeja} role="group" aria-label="Piezas para agregar">
            {BANDEJA.map(([p, texto]) => (
              <button key={p} type="button" onClick={() => poner(p)} disabled={guardando || (p[0] === 'm' && sinCupo)}>
                <MuestraDePieza pieza={p} />
                <span>{texto}</span>
              </button>
            ))}
          </div>
          {sinCupo
            ? <p className={css.nota}>Tu plan incluye hasta {tope} mesas y ya están todas en el plano.</p>
            : faltan.length > 0 && <p className={css.nota}>{faltan.length === 1 ? 'Falta colocar la mesa' : 'Faltan por colocar las mesas'} {resumir(faltan)}.</p>}
        </div>

        <Lienzo
          key={nivel}
          plan={plan} nivel={nivel} nombre={nombre} elegida={elegida} nueva={nueva} tamInicial={tamInicial} bloqueado={guardando}
          onElegir={(id) => { setElegida(id); setNueva(null); }}
          onEmpezar={() => setAntes((h) => [...h.slice(-39), plan])}
          onMover={(id, punto) => {
            setError(null);
            setPlan((p) => ({
              ...p,
              tables: p.tables.map((t) => (idMesa(t.n) === id ? { ...t, ...punto } : t)),
              fixtures: (p.fixtures ?? []).map((f) => (f.id === id ? { ...f, ...punto } : f)),
            }));
          }}
        >
          {mesa ? (
            <div className={css.mando}>
              <b>Mesa {mesa.n}</b>
              <Nombre key={elegida} valor={mesa.label ?? ''} pista="Nombre" etiqueta={`Nombre de la mesa ${mesa.n}`} onCambio={(v) => cambiaMesa(mesa.n, { label: v || undefined })} />
              <span className={css.mas}>
                <button type="button" aria-label="Menos sillas" disabled={(mesa.seats ?? 4) <= 1} onClick={() => cambiaMesa(mesa.n, { seats: Math.max(1, (mesa.seats ?? 4) - 1) })}><Icon name="minus" size={18} /></button>
                <span>{mesa.seats ?? 4} {(mesa.seats ?? 4) === 1 ? 'silla' : 'sillas'}</span>
                <button type="button" aria-label="Más sillas" disabled={(mesa.seats ?? 4) >= 40} onClick={() => cambiaMesa(mesa.n, { seats: (mesa.seats ?? 4) + 1 })}><Icon name="plus" size={18} /></button>
              </span>
              {/* Solo las guardadas: el código de una mesa que no existe no abre. */}
              {mesa.n <= mesas && <span className={css.enPc}><Link href={`/admin/ajustes/salon/codigos?mesas=${mesa.n}`} className="pase-boton" aria-label={`Imprimir el código QR de la mesa ${mesa.n}`} title="Imprimir su código QR"><Icon name="print" size={17} /><span className={css.siCabe}>Su código QR</span></Link></span>}
              <button type="button" className="pase-boton" onClick={quitar} aria-label="Quitar"><Icon name="trash" size={17} /><span className={css.siCabe}>Quitar</span></button>
            </div>
          ) : pieza ? (
            <div className={css.mando}>
              <b className={css.enPc}>{FIXTURE_META[pieza.kind].label}</b>
              {pieza.kind !== 'wall' && pieza.kind !== 'entrance'
                ? <Nombre key={elegida} valor={pieza.label ?? ''} pista={FIXTURE_META[pieza.kind].label} etiqueta={`Nombre de ${FIXTURE_META[pieza.kind].label}`} onCambio={(v) => cambiaPieza(pieza.id, (f) => ({ ...f, label: v || undefined }))} />
                : <b className={css.enTel}>{FIXTURE_META[pieza.kind].label}</b>}
              {pieza.kind !== 'entrance' && (
                <>
                  <span className={css.mas}>
                    <button type="button" aria-label="Más chico" onClick={() => cambiaPieza(pieza.id, (f) => cambiarTamano(f, -1))}><Icon name="minus" size={18} /></button>
                    <span>Tamaño</span>
                    <button type="button" aria-label="Más grande" onClick={() => cambiaPieza(pieza.id, (f) => cambiarTamano(f, 1))}><Icon name="plus" size={18} /></button>
                  </span>
                  <button type="button" className="pase-boton" onClick={() => cambiaPieza(pieza.id, girarPieza)} aria-label="Girar"><Icon name="rotate" size={17} /><span className={css.enPc}>Girar</span></button>
                </>
              )}
              <button type="button" className="pase-boton" onClick={quitar} aria-label="Quitar"><Icon name="trash" size={17} /><span className={css.enPc}>Quitar</span></button>
            </div>
          ) : <p>Toca una pieza para agregarla. Arrástrala y las paredes la siguen.</p>}
        </Lienzo>
      </div>
      {dialog}
      {avisoSalir}
    </div>
  );
}

/** 10, 11, 12 y 13 más. */
function resumir(ns: number[]): string {
  if (ns.length === 1) return String(ns[0]);
  if (ns.length > 6) return `${ns.slice(0, 5).join(', ')} y ${ns.length - 5} más`;
  return `${ns.slice(0, -1).join(', ')} y ${ns.at(-1)}`;
}

function Nombre({ valor, pista, etiqueta, onCambio }: { valor: string; pista: string; etiqueta: string; onCambio: (v: string) => void }) {
  return (
    <input
      className={css.nombre}
      aria-label={etiqueta}
      placeholder={pista}
      maxLength={24}
      defaultValue={valor}
      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      onBlur={(e) => { const v = e.currentTarget.value.trim(); if (v !== valor) onCambio(v); }}
    />
  );
}

/* ── El lienzo ────────────────────────────────────────────────
   Mide siempre lo mismo mientras se arrastra: si el dibujo se reencuadrara,
   la pieza se iría de debajo del dedo. */
function Lienzo({ plan, nivel, nombre, elegida, nueva, tamInicial, bloqueado, onElegir, onEmpezar, onMover, children }: {
  plan: FloorPlan;
  nivel: string;
  nombre: string;
  elegida: string | null;
  nueva: string | null;
  tamInicial: Tamano;
  bloqueado: boolean;
  onElegir: (id: string | null) => void;
  onEmpezar: () => void;
  onMover: (id: string, punto: { x: number; y: number }) => void;
  children: React.ReactNode;
}) {
  const [box, tam] = useTamano<HTMLDivElement>(tamInicial);
  const alAire = esAlAire(nombre);
  // En una pantalla vertical el local se acomoda de pie, igual que se verá.
  const girado = tam.w / tam.h < 0.85;
  const aspecto = tam.w / tam.h;
  const fondo = Math.round(Math.max(620, Math.min(950, (girado ? aspecto : 1 / aspecto) * LOCAL_W * 0.96)));
  const local = useMemo(() => medirLocal(plan, nivel, girado, fondo), [plan, nivel, girado, fondo]);
  const limites = useLimites(local.limites, `${girado}${fondo}`);
  const trazo = useMemo(() => trazarLocal(local, limites, alAire), [local, limites, alAire]);

  const ancho = girado ? fondo : LOCAL_W;
  const alto = girado ? LOCAL_W : fondo;
  const x = Math.min(-ORILLA, local.limites.x0 - 24);
  const y = Math.min(-ORILLA, local.limites.y0 - 24);
  const vista = {
    x, y,
    w: Math.max(ancho + ORILLA, local.limites.x1 + 24) - x,
    h: Math.max(alto + ORILLA, local.limites.y1 + 40) - y,
  };
  const px = Math.min(tam.w / vista.w, tam.h / vista.h);
  const dx = (tam.w - vista.w * px) / 2;
  const dy = (tam.h - vista.h * px) / 2;

  /* El arrastre va en una ref y no en estado: el dedo manda, no el pintado. */
  const arrastre = useRef<{ id: string; ox: number; oy: number; x: number; y: number; movio: boolean } | null>(null);
  const enDibujo = (e: { clientX: number; clientY: number }) => {
    const r = box.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left - dx) / px + vista.x, y: (e.clientY - r.top - dy) / px + vista.y };
  };

  /** Botones encima del dibujo: uno por pieza, con el tamaño de la pieza. */
  const entrada = new Map(trazo.entradas.map((e) => [e.id, e]));
  const asas = [
    ...local.piezas.map((p) => {
      const e = entrada.get(p.id);
      // La puerta vive en la pared, no donde se guardó su centro.
      const horizontal = e && (e.lado === 'top' || e.lado === 'bottom');
      const c = !e ? { cx: p.x + p.w / 2, cy: p.y + p.h / 2, w: p.w, h: p.h }
        : horizontal ? { cx: e.centro, cy: e.lado === 'top' ? limites.y0 : limites.y1, w: 110, h: 84 }
          : { cx: e.lado === 'left' ? limites.x0 : limites.x1, cy: e.centro, w: 84, h: 110 };
      return { id: p.id, ...c, ox: p.x + p.w / 2, oy: p.y + p.h / 2, dice: (p.label ?? '').trim() || FIXTURE_META[p.kind].label };
    }),
    ...local.mesas.map((m) => ({ id: idMesa(m.n), cx: m.cx, cy: m.cy, w: 2 * m.a + 40, h: 2 * m.b + 40, ox: m.cx, oy: m.cy, dice: `Mesa ${m.n}` })),
  ];

  return (
    <div className={css.lienzo}>
      <div ref={box} className={`${plano.visor} ${css.hueco}`} onPointerDown={(e) => { if (e.target === e.currentTarget) onElegir(null); }}>
        <div className={css.dibujo}>
          <LocalDibujado
            trama="acomodar" local={local} limites={limites} trazo={trazo} alAire={alAire} girado={girado}
            vista={vista} escala={px} editor elegida={elegida} nueva={nueva}
          />
        </div>
        {asas.map((a) => {
          const w = Math.max(DEDO, a.w * px);
          const h = Math.max(DEDO, a.h * px);
          return (
            <button
              key={a.id}
              type="button"
              className={css.asa}
              data-pieza={a.id}
              aria-pressed={elegida === a.id}
              aria-label={`${a.dice}. Muévela con las flechas.`}
              disabled={bloqueado}
              style={{ left: dx + (a.cx - vista.x) * px - w / 2, top: dy + (a.cy - vista.y) * px - h / 2, width: w, height: h }}
              onFocus={() => { if (elegida !== a.id) onElegir(a.id); }}
              onPointerDown={(e) => {
                if (e.button !== 0) return;
                try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* el dedo ya se levantó */ }
                const p = enDibujo(e);
                arrastre.current = { id: a.id, ox: a.ox - p.x, oy: a.oy - p.y, x: e.clientX, y: e.clientY, movio: false };
                onElegir(a.id);
              }}
              onPointerMove={(e) => {
                const g = arrastre.current;
                if (!g || g.id !== a.id) return;
                // Un toque con el dedo tiembla unos píxeles: eso no es arrastrar.
                if (!g.movio && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
                if (!g.movio) { g.movio = true; onEmpezar(); }
                const p = enDibujo(e);
                onMover(a.id, puntoGuardado(p.x + g.ox, p.y + g.oy, girado, fondo));
              }}
              onPointerUp={() => { arrastre.current = null; }}
              onPointerCancel={() => { arrastre.current = null; }}
              onKeyDown={(e) => {
                const paso = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
                if (!paso) return;
                e.preventDefault();
                onEmpezar();
                onMover(a.id, puntoGuardado(a.ox + paso[0], a.oy + paso[1], girado, fondo));
              }}
            />
          );
        })}
      </div>
      <div className={css.pie}>{children}</div>
    </div>
  );
}
