'use client';

import IngredienteAgotado from '@/components/admin/ingrediente-agotado';
import { Fragment, useState, useTransition } from 'react';
import { Icon } from '@/components/icons';
import { saveIngredient, deleteIngredient, getIngredientMovements } from '@/lib/actions/recipes';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { EmptyState } from '@/components/ui/empty-state';
import type { Ingredient } from '@/lib/db/recipes';
import type { StockMovement } from '@/lib/db/kardex';
import { FIELD_LABEL } from '@/components/admin/field-label';
import { useConfirm } from '@/components/ui/confirm-dialog';

const REASON_LABEL: Record<string, string> = { purchase: 'Compra a proveedor', adjust: 'Ajuste manual' };

function MovementHistory({ movements }: { movements: StockMovement[] }) {
  if (movements.length === 0) {
    return <p style={{ fontSize: 12, color: 'var(--u-text-4)', padding: '6px 2px' }}>Sin movimientos registrados todavía — se llenará al recibir órdenes de compra vinculadas a este insumo.</p>;
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 5, maxHeight: 260, overflowY: 'auto' }}>
      {movements.map((m) => (
        <div key={m.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12, padding: '5px 2px', borderBottom: '1px solid var(--u-hair)' }}>
          <div>
            <div style={{ color: 'var(--u-text-2)' }}>{REASON_LABEL[m.reason] ?? m.reason}</div>
            <div style={{ color: 'var(--u-text-4)', fontSize: 11 }}>{new Date(m.created_at).toLocaleString('es-GT', { timeZone: 'America/Guatemala', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })}</div>
          </div>
          <div style={{ textAlign: 'right', fontFamily: 'var(--ui-font-mono)' }}>
            <div style={{ color: Number(m.delta) >= 0 ? 'var(--c-ok)' : 'var(--c-danger)' }}>{Number(m.delta) >= 0 ? '+' : ''}{m.delta}</div>
            {m.unit_cost != null && <div style={{ color: 'var(--u-text-3)', fontSize: 11 }}>costo Q{Number(m.unit_cost).toFixed(4)} · prom. Q{Number(m.avg_cost_after).toFixed(4)}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

const UNITS = [
  // Peso
  'g', 'kg', 'lbs', 'oz',
  // Volumen
  'ml', 'L', 'fl oz', 'galón',
  // Medidas de cocina
  'taza', 'cucharada', 'cucharadita',
  // Conteo / empaque
  'pieza', 'unidad', 'porción', 'rebanada',
  'botella', 'lata', 'caja', 'bolsa', 'paquete', 'rollo',
];

const UNIT_OPTIONS = UNITS.map((u) => ({ value: u, label: u }));


const labelStyle: React.CSSProperties = FIELD_LABEL;

interface Props {
  restaurantId: string;
  initialIngredients: Ingredient[];
  usageCounts: Record<string, number>;
}

type EditState = {
  id: string;
  name: string;
  unit: string;
  cost_per_unit: string;
} | null;

export default function IngredientPanel({ restaurantId, initialIngredients, usageCounts }: Props) {
  const { confirm, dialog } = useConfirm();
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editState, setEditState] = useState<EditState>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [historyMap, setHistoryMap] = useState<Record<string, StockMovement[]>>({});
  const [historyPending, startHistory] = useTransition();

  function toggleHistory(ing: Ingredient) {
    if (ing.id in historyMap) {
      setHistoryMap((prev) => { const next = { ...prev }; delete next[ing.id]; return next; });
      return;
    }
    startHistory(async () => {
      const res = await getIngredientMovements(ing.id, restaurantId);
      setHistoryMap((prev) => ({ ...prev, [ing.id]: res.movements ?? [] }));
    });
  }

  // Formulario nuevo
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('g');
  const [newCost, setNewCost] = useState('');

  function resetAdd() {
    setNewName(''); setNewUnit('g'); setNewCost('');
    setShowAdd(false);
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const fd = new FormData();
    fd.set('restaurantId', restaurantId);
    fd.set('name', newName);
    fd.set('unit', newUnit);
    fd.set('cost_per_unit', newCost);
    startTransition(async () => {
      const res = await saveIngredient(fd);
      if (res?.error) { setError(res.error); return; }
      resetAdd();
    });
  }

  function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editState) return;
    setError(null);
    const fd = new FormData();
    fd.set('restaurantId', restaurantId);
    fd.set('id', editState.id);
    fd.set('name', editState.name);
    fd.set('unit', editState.unit);
    fd.set('cost_per_unit', editState.cost_per_unit);
    startTransition(async () => {
      const res = await saveIngredient(fd);
      if (res?.error) { setError(res.error); return; }
      setEditState(null);
    });
  }

  async function handleDelete(ing: Ingredient) {
    const usage = usageCounts[ing.id] ?? 0;
    if (!(await confirm({
      title: `¿Eliminar «${ing.name}»?`,
      description: usage > 0
        ? `Se usa en ${usage} ${usage === 1 ? 'receta' : 'recetas'}: saldrá de ${usage === 1 ? 'ella' : 'todas'}.`
        : undefined,
    }))) return;
    setError(null);
    startTransition(async () => {
      const res = await deleteIngredient(ing.id, restaurantId);
      if (res?.error) { setError(res.error); return; }
    });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {dialog}
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div>
          <p style={{ fontSize: 13, color: 'var(--u-text-3)', marginTop: 4 }}>
            Define los insumos y su costo por unidad. Asígnalos a tus platillos para calcular su costo automáticamente.
          </p>
        </div>
        {/* Un solo botón para crear: con la lista vacía lo pone el estado
            vacío, y con el formulario abierto sobra (auditoría 2026-10-02, T-09). */}
        {initialIngredients.length > 0 && !showAdd && (
          <Button
            type="button"
            onClick={() => { setShowAdd(true); setEditState(null); }}
            className="shrink-0 whitespace-nowrap rounded-adm-full"
          >
            <Icon name="plus" size={15} /> Nuevo insumo
          </Button>
        )}
      </div>


      {error && (
        <div style={{ padding: '10px 14px', borderRadius: 'var(--radius-md)', background: 'var(--c-danger-bg)', border: '1px solid var(--c-danger-line)', color: 'var(--c-danger)', fontSize: 13 }}>
          {error}
        </div>
      )}

      {/* Formulario nuevo */}
      {showAdd && (
        <Card className="p-4">
          <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 14 }}>Nuevo insumo</p>
          <form onSubmit={handleAdd} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input type="hidden" name="restaurantId" value={restaurantId} />
            {/* .ing-form-grid: 3 columnas en escritorio, apilado en móvil (antes
                columnas fijas de 140px que aplastaban el nombre en pantallas chicas). */}
            <div className="ing-form-grid">
              <div className="ing-form-name">
                <label style={labelStyle}>Nombre</label>
                <input className="adm-field" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Ej: Tomate roma" />
              </div>
              <div>
                <label style={labelStyle}>Unidad</label>
                <Select aria-label="Unidad" options={UNIT_OPTIONS} value={newUnit} onValueChange={setNewUnit} />
              </div>
              <div>
                <label style={labelStyle}>Costo / unidad</label>
                <input className="adm-field" type="number" inputMode="decimal" min="0" step="0.0001" required value={newCost} onChange={(e) => setNewCost(e.target.value)} placeholder="0.0000" />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <Button type="submit" disabled={isPending} className="rounded-adm-full">
                {isPending ? 'Guardando…' : 'Guardar'}
              </Button>
              <Button type="button" variant="outline" onClick={resetAdd} className="rounded-adm-full">
                Cancelar
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* Tabla de ingredientes */}
      {initialIngredients.length === 0 && !showAdd ? (
        <EmptyState
          icon="flask"
          title="Aún no tienes insumos registrados"
          desc="Crea el primero para poder asignarlo a las recetas de tus platillos y calcular su costo automáticamente."
          action={{ label: 'Agregar el primero', onClick: () => setShowAdd(true) }}
        />
      ) : (
        /* Lista responsiva (patrón catalog/customers): grid de columnas en
           escritorio; en móvil cada fila es una tarjeta de 2 líneas (antes era
           un <table> de 5 columnas que se desbordaba y era inusable). */
        <Card className="px-3.5 py-1" style={{ fontSize: 13 }}>
          <div className="ing-head" style={{ padding: '10px 0', borderBottom: '1px solid var(--u-hair)' }}>
            {['Insumo', 'Unidad', 'Costo / unidad', 'Platillos', ''].map((h) => (
              <div key={h} style={{ color: 'var(--u-text-3)', fontWeight: 500, fontSize: 11, letterSpacing: '0.04em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>{h}</div>
            ))}
          </div>
          {initialIngredients.map((ing, i) => {
            const usage = usageCounts[ing.id] ?? 0;
            const usageChip = usage > 0 ? (
              <span style={{ fontSize: 12, background: 'color-mix(in srgb, var(--u-text) 7%, transparent)', padding: '2px 8px', borderRadius: 'var(--radius-full)', whiteSpace: 'nowrap' }}>
                {usage} platillo{usage !== 1 ? 's' : ''}
              </span>
            ) : null;
            const borderBottom = i < initialIngredients.length - 1 ? '1px solid var(--u-hair)' : 'none';

            if (editState?.id === ing.id) {
              return (
                <div key={ing.id} style={{ padding: '14px 0', borderBottom, background: 'color-mix(in srgb, var(--u-text) 3%, transparent)', margin: '0 -14px', paddingLeft: 14, paddingRight: 14 }}>
                  <form onSubmit={handleEdit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <div className="ing-form-grid">
                      <div className="ing-form-name">
                        <label style={labelStyle}>Nombre</label>
                        <input className="adm-field" required value={editState.name} onChange={(e) => setEditState({ ...editState, name: e.target.value })} />
                      </div>
                      <div>
                        <label style={labelStyle}>Unidad</label>
                        <Select aria-label="Unidad" options={UNIT_OPTIONS} value={editState.unit} onValueChange={(v) => setEditState({ ...editState, unit: v })} />
                      </div>
                      <div>
                        <label style={labelStyle}>Costo / unidad</label>
                        <input className="adm-field" type="number" inputMode="decimal" min="0" step="0.0001" required value={editState.cost_per_unit} onChange={(e) => setEditState({ ...editState, cost_per_unit: e.target.value })} />
                      </div>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <Button type="submit" disabled={isPending} className="rounded-adm-full">
                        {isPending ? '…' : 'Guardar'}
                      </Button>
                      <Button type="button" variant="outline" onClick={() => setEditState(null)} className="rounded-adm-full">
                        Cancelar
                      </Button>
                    </div>
                  </form>
                </div>
              );
            }

            return (
              <Fragment key={ing.id}>
              <div className="ing-row" style={{ padding: '12px 0', borderBottom: ing.id in historyMap ? 'none' : borderBottom }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{ing.name}</div>
                  {ing.agotado_at && (
                    <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--c-warn)', background: 'var(--c-warn-bg)', border: '1px solid var(--c-warn-line)', padding: '1px 8px', borderRadius: 999 }}>
                      Se acabó · sus platillos están agotados
                    </span>
                  )}
                  {/* Línea meta — solo visible en móvil (las columnas se ocultan) */}
                  <div className="ing-meta-mobile" style={{ color: 'var(--u-text-3)', fontSize: 12 }}>
                    <span>{ing.unit}</span>
                    <span style={{ fontFamily: 'var(--ui-font-mono)', color: 'var(--u-text-2)' }}>Q {Number(ing.cost_per_unit).toFixed(4)}</span>
                    {usageChip}
                  </div>
                </div>
                <div className="ing-col-desk" style={{ color: 'var(--u-text-3)' }}>{ing.unit}</div>
                <div className="ing-col-desk" style={{ fontFamily: 'var(--ui-font-mono)' }}>Q {Number(ing.cost_per_unit).toFixed(4)}</div>
                <div className="ing-col-desk" style={{ color: 'var(--u-text-3)' }}>{usageChip ?? '—'}</div>
                <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', alignSelf: 'center', alignItems: 'center' }}>
                  <IngredienteAgotado restaurantId={restaurantId} ingredientId={ing.id} nombre={ing.name}
                    agotado={!!ing.agotado_at} usos={usage} />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-9.5"
                    onClick={() => toggleHistory(ing)}
                    disabled={historyPending}
                    title="Historial (Kardex)"
                    aria-label={`Historial de ${ing.name}`}
                  >
                    <Icon name="clock" size={15} />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-9.5"
                    onClick={() => setEditState({ id: ing.id, name: ing.name, unit: ing.unit, cost_per_unit: String(ing.cost_per_unit) })}
                    title="Editar"
                    aria-label={`Editar ${ing.name}`}
                  >
                    <Icon name="edit" size={15} />
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="size-9.5 border-[var(--c-danger-line)] text-[var(--c-danger)]"
                    onClick={() => handleDelete(ing)}
                    disabled={isPending}
                    title="Eliminar"
                    aria-label={`Eliminar ${ing.name}`}
                  >
                    <Icon name="trash" size={15} />
                  </Button>
                </div>
              </div>
              {ing.id in historyMap && (
                <div style={{ padding: '0 0 12px', borderBottom }}>
                  <Card variant="flat" className="p-3">
                    <MovementHistory movements={historyMap[ing.id]} />
                  </Card>
                </div>
              )}
              </Fragment>
            );
          })}
        </Card>
      )}
    </div>
  );
}
