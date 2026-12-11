'use client';

import { useMemo, useState, useTransition } from 'react';
import IngredienteAgotado from '@/components/admin/ingrediente-agotado';
import { Icon } from '@/components/icons';
import { saveIngredient, deleteIngredient, getIngredientMovements } from '@/lib/actions/recipes';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useToastManager } from '@/components/ui/toast';
import { normalizar } from '@/lib/servicio/comanda';
import type { Ingredient } from '@/lib/db/recipes';
import type { StockMovement } from '@/lib/db/kardex';
import s from './ingredientes.module.css';

const REASON_LABEL: Record<string, string> = {
  purchase: 'Compra a proveedor',
  adjust: 'Ajuste manual',
};

const UNITS = [
  'g', 'kg', 'lbs', 'oz',
  'ml', 'L', 'fl oz', 'galón',
  'taza', 'cucharada', 'cucharadita',
  'pieza', 'unidad', 'porción', 'rebanada',
  'botella', 'lata', 'caja', 'bolsa', 'paquete', 'rollo',
];

function fmtCosto(n: number | string | null | undefined): string {
  if (n == null) return 'Q 0.00';
  const num = Number(n);
  if (!Number.isFinite(num)) return 'Q 0.00';
  if (num === 0) return 'Q 0.00';
  const dec = Math.abs(num) < 1 ? 4 : 2;
  const txt = num.toFixed(dec);
  // Quita ceros sobrantes después de los 2 decimales base (0.0850 -> 0.085, 4.50 -> 4.50)
  return 'Q ' + (dec > 2 ? txt.replace(/(\.\d{2}\d*?)0+$/, '$1') : txt);
}

interface Props {
  restaurantId: string;
  initialIngredients: Ingredient[];
  usageCounts: Record<string, number>;
}

type Filtro = 'todos' | 'agotados' | 'usados' | 'sin_uso';

type HojaState =
  | { modo: 'nuevo'; name: string; unit: string; cost_per_unit: string }
  | { modo: 'editar'; ing: Ingredient; name: string; unit: string; cost_per_unit: string; tab: 'datos' | 'kardex' }
  | null;

export default function IngredientPanel({ restaurantId, initialIngredients, usageCounts }: Props) {
  const { confirm, dialog } = useConfirm();
  const { add: toast } = useToastManager();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [hojaError, setHojaError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [hoja, setHoja] = useState<HojaState>(null);
  const [historyMap, setHistoryMap] = useState<Record<string, StockMovement[]>>({});
  const [historyPending, startHistory] = useTransition();

  const conteos = useMemo(() => {
    let agotados = 0;
    let usados = 0;
    let sinUso = 0;
    for (const ing of initialIngredients) {
      if (ing.agotado_at) agotados += 1;
      if ((usageCounts[ing.id] ?? 0) > 0) usados += 1;
      else sinUso += 1;
    }
    return { todos: initialIngredients.length, agotados, usados, sin_uso: sinUso };
  }, [initialIngredients, usageCounts]);

  const filtrados = useMemo(() => {
    const q = normalizar(query.trim());
    return initialIngredients.filter((ing) => {
      const usos = usageCounts[ing.id] ?? 0;
      if (filtro === 'agotados' && !ing.agotado_at) return false;
      if (filtro === 'usados' && usos === 0) return false;
      if (filtro === 'sin_uso' && usos > 0) return false;
      if (q && !normalizar(ing.name).includes(q) && !normalizar(ing.unit).includes(q)) return false;
      return true;
    });
  }, [initialIngredients, usageCounts, filtro, query]);

  const agotadosLista = useMemo(() => filtrados.filter((i) => !!i.agotado_at), [filtrados]);
  const disponiblesLista = useMemo(() => filtrados.filter((i) => !i.agotado_at), [filtrados]);

  function abrirNuevo() {
    setHojaError(null);
    setHoja({ modo: 'nuevo', name: '', unit: 'g', cost_per_unit: '' });
  }

  function abrirEditar(ing: Ingredient) {
    setHojaError(null);
    setHoja({
      modo: 'editar',
      ing,
      name: ing.name,
      unit: ing.unit,
      cost_per_unit: String(ing.cost_per_unit),
      tab: 'datos',
    });
  }

  function cambiarTabHoja(tab: 'datos' | 'kardex') {
    if (!hoja || hoja.modo !== 'editar') return;
    setHoja({ ...hoja, tab });
    if (tab === 'kardex' && !(hoja.ing.id in historyMap)) {
      const id = hoja.ing.id;
      startHistory(async () => {
        const res = await getIngredientMovements(id, restaurantId);
        setHistoryMap((prev) => ({ ...prev, [id]: res.movements ?? [] }));
      });
    }
  }

  function handleGuardar(e: React.FormEvent) {
    e.preventDefault();
    if (!hoja) return;
    setHojaError(null);
    setError(null);
    const fd = new FormData();
    fd.set('restaurantId', restaurantId);
    if (hoja.modo === 'editar') fd.set('id', hoja.ing.id);
    fd.set('name', hoja.name);
    fd.set('unit', hoja.unit);
    fd.set('cost_per_unit', hoja.cost_per_unit);
    const esNuevo = hoja.modo === 'nuevo';
    const nombreGuardado = hoja.name.trim();
    startTransition(async () => {
      const res = await saveIngredient(fd);
      if (res?.error) { setHojaError(res.error); return; }
      setHoja(null);
      toast({
        title: esNuevo ? `Insumo «${nombreGuardado}» creado` : `Insumo «${nombreGuardado}» actualizado`,
        type: 'success',
      });
    });
  }

  async function handleEliminar(ing: Ingredient) {
    const usage = usageCounts[ing.id] ?? 0;
    setHoja(null);
    if (!(await confirm({
      title: `¿Eliminar «${ing.name}»?`,
      description: usage > 0
        ? `Se usa en ${usage} ${usage === 1 ? 'receta' : 'recetas'}: saldrá de ${usage === 1 ? 'ella' : 'todas'}.`
        : 'Esta acción no se puede deshacer.',
      confirmLabel: 'Eliminar insumo',
    }))) return;
    setError(null);
    startTransition(async () => {
      const res = await deleteIngredient(ing.id, restaurantId);
      if (res?.error) { setError(res.error); return; }
      toast({ title: `«${ing.name}» eliminado`, type: 'success' });
    });
  }

  const renderFila = (ing: Ingredient) => {
    const usage = usageCounts[ing.id] ?? 0;
    const tieneToggle = usage > 0 || !!ing.agotado_at;
    return (
      <li key={ing.id} className={s.item}>
        <button
          type="button"
          className={s.filaBtn}
          onClick={() => abrirEditar(ing)}
          aria-label={`Editar ${ing.name}`}
        >
          <span className={s.nombre}>{ing.name}</span>
          <span className={s.meta}>
            {ing.agotado_at && (
              <span className={s.badgeAgotado}>
                Se acabó{usage > 0 ? ` · ${usage} ${usage === 1 ? 'platillo fuera' : 'platillos fuera'}` : ''}
              </span>
            )}
            <span className={s.costo}>
              {fmtCosto(ing.cost_per_unit)} / {ing.unit}
            </span>
            {!ing.agotado_at && (
              <span>
                · {usage > 0 ? `${usage} ${usage === 1 ? 'platillo' : 'platillos'}` : 'Sin recetas'}
              </span>
            )}
          </span>
        </button>

        <div className={s.ladoDerecho}>
          {tieneToggle ? (
            <IngredienteAgotado
              restaurantId={restaurantId}
              ingredientId={ing.id}
              nombre={ing.name}
              agotado={!!ing.agotado_at}
              usos={usage}
            />
          ) : (
            <span className={s.chev} aria-hidden="true">
              <Icon name="chevronRight" size={17} />
            </span>
          )}
        </div>
      </li>
    );
  };

  const pildoras: { id: Filtro; label: string; count: number; alerta?: boolean }[] = [
    { id: 'todos', label: 'Todos', count: conteos.todos },
    ...(conteos.agotados > 0 || filtro === 'agotados'
      ? [{ id: 'agotados' as const, label: 'Agotados', count: conteos.agotados, alerta: true }]
      : []),
    ...(conteos.usados > 0 ? [{ id: 'usados' as const, label: 'En recetas', count: conteos.usados }] : []),
    ...(conteos.sin_uso > 0 ? [{ id: 'sin_uso' as const, label: 'Sin usar', count: conteos.sin_uso }] : []),
  ];

  return (
    <div className={s.panel}>
      {dialog}

      {error && <div role="alert" className={s.errorBox}>{error}</div>}

      {initialIngredients.length === 0 ? (
        <EmptyState
          icon="flask"
          title="Aún no tienes insumos registrados"
          desc="Crea el primero con su costo por unidad para asignarlo a las recetas de tus platillos."
          action={{ label: 'Agregar el primero', onClick: abrirNuevo }}
        />
      ) : (
        <>
          <div className={s.mandos}>
            <div className={s.barraSuperior}>
              <label className={`adm-search ${s.buscar}`}>
                <Icon name="search" size={16} aria-hidden />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar insumo…"
                  aria-label="Buscar insumo"
                  autoComplete="off"
                />
              </label>
              <button type="button" className={s.nuevoBtn} onClick={abrirNuevo}>
                <Icon name="plus" size={16} strokeWidth={2.2} aria-hidden />
                <span>Nuevo insumo</span>
              </button>
            </div>

            {pildoras.length > 1 && (
              <div className={s.pildoras} role="group" aria-label="Filtrar ingredientes">
                {pildoras.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className={s.pildora}
                    data-alerta={p.alerta ? '1' : undefined}
                    aria-pressed={filtro === p.id}
                    onClick={() => setFiltro(p.id)}
                  >
                    {p.label}
                    <span className={s.cuenta}>{p.count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {filtrados.length === 0 ? (
            <div className={s.vacioFiltro}>
              <span>No hay insumos que coincidan con tu búsqueda o filtro.</span>
              <Button type="button" variant="outline" onClick={() => { setQuery(''); setFiltro('todos'); }}>
                Limpiar filtros
              </Button>
            </div>
          ) : (
            <>
              {agotadosLista.length > 0 && (
                <>
                  <h2 className={s.grupo} data-aviso="1">Agotados · afectan el menú</h2>
                  <ul className={s.lista}>{agotadosLista.map(renderFila)}</ul>
                </>
              )}
              {disponiblesLista.length > 0 && (
                <>
                  {agotadosLista.length > 0 && <h2 className={s.grupo}>Disponibles</h2>}
                  <ul className={s.lista}>{disponiblesLista.map(renderFila)}</ul>
                </>
              )}
            </>
          )}
        </>
      )}

      {/* Hoja nativa (<dialog>) para Nuevo insumo / Editar + Kardex */}
      {hoja && (
        <HojaOperativa
          label={hoja.modo === 'nuevo' ? 'Nuevo insumo' : hoja.ing.name}
          title={hoja.modo === 'nuevo' ? 'Nuevo insumo' : hoja.ing.name}
          onClose={() => setHoja(null)}
          deslizarParaCerrar
          className={s.hoja}
          footer={
            hoja.modo === 'nuevo' || hoja.tab === 'datos' ? (
              <div className={s.hojaPie}>
                <button
                  type="submit"
                  form="ing-hoja-form"
                  className={s.guardarBtn}
                  disabled={isPending}
                >
                  {isPending ? 'Guardando…' : hoja.modo === 'nuevo' ? 'Crear insumo' : 'Guardar cambios'}
                </button>
              </div>
            ) : null
          }
        >
          <div className={s.hojaCuerpo}>
            {hoja.modo === 'editar' && (
              <div className={s.tabs} role="tablist" aria-label="Secciones del insumo">
                <button
                  type="button"
                  role="tab"
                  className={s.tab}
                  aria-selected={hoja.tab === 'datos'}
                  onClick={() => cambiarTabHoja('datos')}
                >
                  Datos
                </button>
                <button
                  type="button"
                  role="tab"
                  className={s.tab}
                  aria-selected={hoja.tab === 'kardex'}
                  onClick={() => cambiarTabHoja('kardex')}
                >
                  Historial (Kardex)
                </button>
              </div>
            )}

            {hoja.modo === 'nuevo' || hoja.tab === 'datos' ? (
              <form id="ing-hoja-form" onSubmit={handleGuardar} className={s.formGrid}>
                <div className={s.campo}>
                  <label htmlFor="ing-name-input">Nombre del insumo</label>
                  <input
                    id="ing-name-input"
                    required
                    value={hoja.name}
                    onChange={(e) => setHoja({ ...hoja, name: e.target.value })}
                    placeholder="Ej: Tomate roma"
                  />
                </div>

                <div className={s.formDosCols}>
                  <div className={s.campo}>
                    <label htmlFor="ing-unit-input">Unidad</label>
                    <select
                      id="ing-unit-input"
                      value={hoja.unit}
                      onChange={(e) => setHoja({ ...hoja, unit: e.target.value })}
                    >
                      {UNITS.map((u) => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>

                  <div className={s.campo}>
                    <label htmlFor="ing-cost-input">Costo / unidad (Q)</label>
                    <input
                      id="ing-cost-input"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.0001"
                      required
                      value={hoja.cost_per_unit}
                      onChange={(e) => setHoja({ ...hoja, cost_per_unit: e.target.value })}
                      placeholder="0.00"
                    />
                  </div>
                </div>

                {hojaError && <div role="alert" className={s.errorBox}>{hojaError}</div>}

                {hoja.modo === 'editar' && (
                  <>
                    <p className={s.usoNota}>
                      {(usageCounts[hoja.ing.id] ?? 0) > 0
                        ? `Se usa en ${usageCounts[hoja.ing.id]} ${usageCounts[hoja.ing.id] === 1 ? 'platillo' : 'platillos'} de tu carta.`
                        : 'Todavía no se usa en ninguna receta.'}
                    </p>
                    <button
                      type="button"
                      className={s.peligroBtn}
                      disabled={isPending}
                      onClick={() => void handleEliminar(hoja.ing)}
                    >
                      <Icon name="trash" size={16} aria-hidden />
                      Eliminar insumo
                    </button>
                  </>
                )}
              </form>
            ) : (
              <KardexLista
                loading={historyPending && !(hoja.ing.id in historyMap)}
                movements={historyMap[hoja.ing.id] ?? []}
              />
            )}
          </div>
        </HojaOperativa>
      )}
    </div>
  );
}

function KardexLista({ loading, movements }: { loading: boolean; movements: StockMovement[] }) {
  if (loading) {
    return <p className={s.kardexVacio}>Cargando movimientos…</p>;
  }
  if (movements.length === 0) {
    return (
      <p className={s.kardexVacio}>
        Sin movimientos registrados todavía — se llenará al recibir órdenes de compra vinculadas a este insumo.
      </p>
    );
  }
  return (
    <div className={s.kardexLista}>
      {movements.map((m) => (
        <div key={m.id} className={s.kardexFila}>
          <div>
            <strong style={{ color: 'var(--u-text)' }}>{REASON_LABEL[m.reason] ?? m.reason}</strong>
            <div className={s.kardexFecha}>
              {new Date(m.created_at).toLocaleString('es-GT', {
                timeZone: 'America/Guatemala',
                day: '2-digit',
                month: 'short',
                hour: '2-digit',
                minute: '2-digit',
              })}
            </div>
          </div>
          <div className={s.kardexMonto}>
            <strong style={{ color: Number(m.delta) >= 0 ? 'var(--c-ok)' : 'var(--c-danger)' }}>
              {Number(m.delta) >= 0 ? '+' : ''}{m.delta}
            </strong>
            {m.unit_cost != null && (
              <div className={s.kardexCosto}>
                {fmtCosto(m.unit_cost)} · prom. {fmtCosto(m.avg_cost_after)}
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
