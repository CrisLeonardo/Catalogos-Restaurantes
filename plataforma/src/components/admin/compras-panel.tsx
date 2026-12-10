'use client';

/* ============================================================
   COMPRAS — la lista de compras (plan 2026-12-07, fase 1)
   ------------------------------------------------------------
   Maqueta aprobada: docs/diseno/MAQUETA_LISTA_DE_COMPRAS_2026-12-07.html.

   Quien entra quiere saber qué comprar. Arriba va el total y una sola
   fila de mandos (Contar, compartir, «⋯»); debajo, la lista por
   proveedor. Tocar el círculo marca «comprado» al precio estimado;
   tocar la fila abre el porqué del número, la cantidad y el precio.
   Lo marcado baja a «Comprado» y aparece «Guardar lo comprado».

   En el mercado no siempre hay señal: las marcas se guardan en el
   aparato y se envían al volver la conexión.
   ============================================================ */

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import Link from '@/components/admin/panel-link';
import { Icon } from '@/components/icons';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/ui/empty-state';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { Select } from '@/components/ui/select';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useToastManager } from '@/components/ui/toast';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  agrupar, cantidadEnUnidad, diasDesdeConteo, DIAS_CONTEO_VIEJO, precioDe, q, qCorto, resumir, subtotalDe,
  textoCantidad, textoCantidadLargo, textoHay, textoParaCompartir, unidadCorta,
  type ArticuloCompra, type RenglonCompra,
} from '@/lib/compras/lista';
import {
  agregarAMano, ajustarArticulos, cambiarRenglon, contarCompras, crearProveedorRapido, guardarLoComprado,
  quitarRenglon, recalcularLista, sincronizarRenglones, type CambioRenglon,
} from '@/lib/actions/compras';
import s from './compras.module.css';

type Proveedor = { id: string; name: string };

interface Props {
  restaurantId: string;
  restaurante: string;
  listaId: string;
  renglones: RenglonCompra[];
  articulos: ArticuloCompra[];
  proveedores: Proveedor[];
  sinTener: number;
  /** Plan Pro con Proveedores encendido: enlace a órdenes y proveedores. */
  conOrdenes: boolean;
}

type Modo = 'lista' | 'contar' | 'tener';

const CLAVE = (listaId: string) => `leogin.compras.pendientes.${listaId}`;

function leerPendientes(listaId: string): Record<string, CambioRenglon> {
  try {
    const raw = window.localStorage.getItem(CLAVE(listaId));
    return raw ? (JSON.parse(raw) as Record<string, CambioRenglon>) : {};
  } catch {
    return {};
  }
}

function aplicar(r: RenglonCompra, c: CambioRenglon | undefined): RenglonCompra {
  if (!c) return r;
  return {
    ...r,
    compradoAt: c.comprado === undefined ? r.compradoAt : c.comprado ? r.compradoAt ?? new Date().toISOString() : null,
    cantidad: c.cantidad ?? r.cantidad,
    costoReal: c.costoReal === undefined ? r.costoReal : c.costoReal,
  };
}

function fechaHoy(): string {
  return new Intl.DateTimeFormat('es-GT', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'America/Guatemala' })
    .format(new Date()).replace(/\./g, '');
}

function horaDe(iso: string): string {
  return new Intl.DateTimeFormat('es-GT', { hour: 'numeric', minute: '2-digit', timeZone: 'America/Guatemala' }).format(new Date(iso));
}

export default function ComprasPanel(props: Props) {
  const { restaurantId, listaId, articulos, proveedores } = props;
  const toast = useToastManager();
  const { confirm, dialog } = useConfirm();
  const [pendientes, setPendientes] = useState<Record<string, CambioRenglon>>({});
  const [enLinea, setEnLinea] = useState(true);
  const [modo, setModo] = useState<Modo>('lista');
  const [abierto, setAbierto] = useState<string | null>(null);
  const [aMano, setAMano] = useState(false);
  const [verComprado, setVerComprado] = useState(false);
  const [ocupado, empezar] = useTransition();
  const enviando = useRef(false);

  const renglones = useMemo(() => props.renglones.map((r) => aplicar(r, pendientes[r.id])), [props.renglones, pendientes]);
  const pendientesLista = renglones.filter((r) => !r.compradoAt);
  const comprados = renglones.filter((r) => r.compradoAt);
  const res = resumir(renglones);
  const grupos = agrupar(pendientesLista);
  const conTener = articulos.filter((a) => a.tener != null);

  /* ── Marcas guardadas en el aparato ─────────────────────── */
  const guardarLocal = useCallback((siguiente: Record<string, CambioRenglon>) => {
    try {
      if (Object.keys(siguiente).length) window.localStorage.setItem(CLAVE(listaId), JSON.stringify(siguiente));
      else window.localStorage.removeItem(CLAVE(listaId));
    } catch { /* sin almacenamiento: quedan en memoria */ }
  }, [listaId]);

  const enviarPendientes = useCallback(async () => {
    if (enviando.current) return;
    const cola = leerPendientes(listaId);
    const cambios = Object.values(cola);
    if (cambios.length === 0) return;
    enviando.current = true;
    try {
      const r = await sincronizarRenglones(restaurantId, cambios);
      // Lo que llegó se borra de la cola; lo marcado mientras tanto se queda.
      const ahora = leerPendientes(listaId);
      for (const c of cambios) if (JSON.stringify(ahora[c.id]) === JSON.stringify(c)) delete ahora[c.id];
      guardarLocal(ahora);
      setPendientes(ahora);
      if (r.error) toast.add({ title: r.error, type: 'error' });
    } catch {
      setEnLinea(false);
    } finally {
      enviando.current = false;
    }
  }, [guardarLocal, listaId, restaurantId, toast]);

  useEffect(() => {
    setPendientes(leerPendientes(listaId));
    setEnLinea(navigator.onLine);
    const alVolver = () => { setEnLinea(true); void enviarPendientes(); };
    const alIrse = () => setEnLinea(false);
    window.addEventListener('online', alVolver);
    window.addEventListener('offline', alIrse);
    if (navigator.onLine) void enviarPendientes();
    return () => {
      window.removeEventListener('online', alVolver);
      window.removeEventListener('offline', alIrse);
    };
  }, [enviarPendientes, listaId]);

  async function cambiar(c: CambioRenglon) {
    const siguiente = { ...pendientes, [c.id]: { ...pendientes[c.id], ...c } };
    setPendientes(siguiente);
    guardarLocal(siguiente);
    if (!navigator.onLine) { setEnLinea(false); return; }
    try {
      const r = await cambiarRenglon(restaurantId, siguiente[c.id]);
      const ahora = leerPendientes(listaId);
      delete ahora[c.id];
      guardarLocal(ahora);
      setPendientes(ahora);
      if (r.error) toast.add({ title: r.error, type: 'error' });
    } catch {
      setEnLinea(false);
    }
  }

  function marcar(r: RenglonCompra) {
    void cambiar({ id: r.id, comprado: !r.compradoAt });
  }

  function correr(accion: () => Promise<{ error?: string }>, exito?: string, despues?: () => void) {
    empezar(async () => {
      try {
        const r = await accion();
        if (r.error) { toast.add({ title: r.error, type: 'error' }); return; }
        if (exito) toast.add({ title: exito, type: 'success' });
        despues?.();
      } catch {
        toast.add({ title: 'Sin conexión. Inténtalo cuando vuelva la señal.', type: 'error' });
      }
    });
  }

  async function guardarCompra() {
    if (Object.keys(pendientes).length) await enviarPendientes();
    if (Object.keys(leerPendientes(listaId)).length) {
      toast.add({ title: 'Hay marcas sin enviar. Espera a tener señal para guardar.', type: 'error' });
      return;
    }
    const proveedoresCompra = new Set(comprados.map((r) => r.supplierId ?? '')).size;
    const ok = await confirm({
      title: `¿Guardar lo comprado por ${q(res.totalComprado)}?`,
      description: `Se ${proveedoresCompra === 1 ? 'registra 1 compra recibida' : `registran ${proveedoresCompra} compras recibidas, una por proveedor`} y sube la existencia de lo comprado. Lo que no compraste vuelve a salir en la próxima lista.`,
      warning: 'No se puede deshacer.',
      confirmLabel: 'Guardar lo comprado',
      destructive: false,
    });
    if (!ok) return;
    correr(() => guardarLoComprado(restaurantId, listaId), undefined, () => {
      toast.add({ title: `Compra guardada: ${q(res.totalComprado)}. La existencia ya subió.`, type: 'success' });
      setVerComprado(false);
    });
  }

  async function compartir() {
    const texto = textoParaCompartir(props.restaurante, fechaHoy(), renglones);
    try {
      if (navigator.share) { await navigator.share({ text: texto }); return; }
    } catch { return; /* canceló */ }
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener');
  }

  const renglonAbierto = renglones.find((r) => r.id === abierto) ?? null;
  const contados = pendientesLista
    .map((r) => articulos.find((a) => (a.tipo === 'insumo' ? a.id === r.ingredientId : a.id === r.productId)))
    .filter((a): a is ArticuloCompra => !!a)
    .map((a) => a.contadoAt);
  const dias = diasDesdeConteo(contados);
  const ultimoConteo = conTener.map((a) => a.contadoAt).filter(Boolean).sort().at(-1) ?? null;

  /* ── Contar o «Tener siempre» ────────────────────────────── */
  if (modo !== 'lista') {
    return (
      <EditarArticulos
        modo={modo}
        articulos={modo === 'contar' ? conTener : articulos.filter((a) => a.tipo === 'insumo')}
        proveedores={proveedores}
        ocupado={ocupado}
        onCerrar={() => setModo('lista')}
        onGuardar={(valores) => {
          if (modo === 'contar') {
            const conteos = valores.map((v) => ({ tipo: v.tipo, id: v.id, hay: v.valor as number }));
            correr(() => contarCompras(restaurantId, conteos), 'Conteo guardado. La lista ya está al día.', () => setModo('lista'));
          } else {
            const ajustes = valores.map((v) => ({ tipo: v.tipo, id: v.id, tener: v.valor }));
            correr(() => ajustarArticulos(restaurantId, ajustes), 'Listo. La lista ya está armada.', () => setModo('lista'));
          }
        }}
      />
    );
  }

  /* ── Nada configurado todavía ────────────────────────────── */
  if (conTener.length === 0 && renglones.length === 0) {
    const sinInsumos = articulos.filter((a) => a.tipo === 'insumo').length === 0;
    return (
      <EmptyState
        icon="list"
        title="Arma tu lista de compras"
        desc={sinInsumos
          ? 'Primero registra tus insumos (carne, tomate, aceite…). Después eliges cuánto quieres tener siempre de cada uno y la lista se arma sola.'
          : 'Elige cuánto quieres tener siempre de cada insumo. Leogin te dice qué comprar, a quién y cuánto vas a gastar.'}
        action={sinInsumos ? { label: 'Agregar insumos', href: '/admin/ingredientes', icon: null } : { label: 'Empezar', onClick: () => setModo('tener'), icon: null }}
      />
    );
  }

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger className={s.mando} data-cuadrado="" aria-label="Más opciones de compras" title="Más opciones">
        <Icon name="more" size={19} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={() => setAMano(true)}><Icon name="plus" size={16} /> Agregar algo a mano</DropdownMenuItem>
        <DropdownMenuItem onClick={() => setModo('tener')}><Icon name="edit" size={16} /> Cuánto tener siempre</DropdownMenuItem>
        <DropdownMenuItem onClick={() => correr(() => recalcularLista(restaurantId), 'Lista recalculada.')}><Icon name="rotate" size={16} /> Recalcular la lista</DropdownMenuItem>
        {props.conOrdenes && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/admin/proveedores" />}><Icon name="truck" size={16} /> Proveedores y órdenes</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const subtitulo = [
    `${res.porComprar} por comprar`,
    res.comprados ? `${res.comprados} ${res.comprados === 1 ? 'comprado' : 'comprados'}` : null,
    !res.comprados && ultimoConteo ? `contado ${horaDe(ultimoConteo)}` : null,
  ].filter(Boolean).join(' · ');

  return (
    <div className={s.panel}>
      <div className={s.principal}>
        <div className={s.cabeza}>
          <div className={s.total}>
            <b>≈ {qCorto(res.totalPorComprar)}</b>
            <span>{subtitulo}{res.sinPrecio ? ` · ${res.sinPrecio} sin precio` : ''}</span>
          </div>
          <span className={s.soloTelefono} style={{ gap: 8 }}>
            <button type="button" className={s.mando} onClick={() => setModo('contar')} disabled={conTener.length === 0}>
              <Icon name="list" size={17} /> Contar
            </button>
            <button type="button" className={s.mando} data-cuadrado="" onClick={compartir} aria-label="Compartir la lista" title="Compartir la lista" disabled={res.porComprar === 0}>
              <Icon name="upload" size={18} />
            </button>
            {menu}
          </span>
        </div>

        {!enLinea && (
          <p className={s.nota} data-tono="neutro" role="status">
            <Icon name="alertCircle" size={16} />
            <span>Sin señal. Lo que marques se guarda en este teléfono.</span>
          </p>
        )}
        {enLinea && res.porComprar > 0 && (dias === null || dias > DIAS_CONTEO_VIEJO) && (
          <p className={s.nota}>
            <Icon name="clock" size={16} />
            <span>{dias === null ? 'No has contado todo lo de la lista: puede no coincidir con la bodega.' : `Contaste hace ${dias} días: la lista puede no coincidir.`}</span>
            <button type="button" onClick={() => setModo('contar')}>Contar</button>
          </p>
        )}

        {res.porComprar === 0 && res.comprados === 0 && (
          <div className={`${s.tarjeta} ${s.vacioTodo}`}>
            <b>Tienes todo lo que necesitas</b>
            <span>{ultimoConteo ? `Según el conteo de las ${horaDe(ultimoConteo)}.` : 'Según lo que tienes registrado.'}</span>
          </div>
        )}

        {grupos.length > 0 && (
          <div className={s.encabezados} aria-hidden>
            <span>Insumo</span><span data-n>Hay</span><span data-n>Tener</span>
            <span data-cifras><i>Comprar</i><i>≈</i></span>
          </div>
        )}
        {grupos.map((g) => (
          <section key={g.supplierId ?? 'sin'} aria-label={g.nombre} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <h3 className={s.grupo}>
              <span>{g.nombre}</span>
              <em>{g.subtotal ? q(g.subtotal) : ''}{g.sinPrecio ? `${g.subtotal ? ' · ' : ''}${g.sinPrecio} sin precio` : ''}</em>
            </h3>
            <ul className={`${s.tarjeta} ${s.lista}`}>
              {g.renglones.map((r) => (
                <li key={r.id}><Fila r={r} onMarcar={() => marcar(r)} onAbrir={() => setAbierto(r.id)} /></li>
              ))}
            </ul>
          </section>
        ))}

        {comprados.length > 0 && (
          <div className={s.tarjeta}>
            <button type="button" className={s.plegar} aria-expanded={verComprado} onClick={() => setVerComprado((v) => !v)}>
              <i className={s.chico}><Icon name="check" size={14} /></i>
              <span>Comprado · {comprados.length}</span>
              <em>{q(res.totalComprado)}</em>
              <Icon name={verComprado ? 'chevronDown' : 'chevronRight'} size={16} />
            </button>
            {verComprado && (
              <ul className={s.lista} style={{ borderTop: '1px solid var(--adm-border)' }}>
                {comprados.map((r) => (
                  <li key={r.id}><Fila r={r} onMarcar={() => marcar(r)} onAbrir={() => setAbierto(r.id)} /></li>
                ))}
              </ul>
            )}
          </div>
        )}

        {props.sinTener > 0 && conTener.length > 0 && (
          <button type="button" className={s.pildora} onClick={() => setModo('tener')}>
            {props.sinTener} {props.sinTener === 1 ? 'insumo' : 'insumos'} sin «Tener siempre»
          </button>
        )}

        {comprados.length > 0 && (
          <div className={`adm-savebar ${s.pie}`} role="region" aria-label="Guardar lo comprado">
            <Button size="action" onClick={guardarCompra} disabled={ocupado}>
              <Icon name="check" size={18} />
              {ocupado ? 'Guardando…' : `Guardar lo comprado · ${q(res.totalComprado)}`}
            </Button>
          </div>
        )}
      </div>

      {/* PC: el resumen por proveedor y las acciones. */}
      <aside className={s.lado} aria-label="Resumen de la compra">
        <div className={`${s.tarjeta} ${s.resumen}`}>
          {grupos.map((g) => (
            <div key={g.supplierId ?? 'sin'}><span>{g.nombre}</span><span>{g.subtotal ? q(g.subtotal) : '—'}</span></div>
          ))}
          <div data-total=""><span>≈ Total</span><span>{q(res.totalPorComprar)}</span></div>
          <p>{subtitulo}{res.sinPrecio ? ` · ${res.sinPrecio} sin precio` : ''}</p>
        </div>
        <button type="button" className={s.mando} onClick={() => setModo('contar')} disabled={conTener.length === 0}>
          <Icon name="list" size={17} /> Contar
        </button>
        <button type="button" className={s.mando} onClick={compartir} disabled={res.porComprar === 0}>
          <Icon name="whatsapp" size={17} /> Enviar por WhatsApp
        </button>
        <button type="button" className={s.enlace} onClick={() => setAMano(true)}><Icon name="plus" size={16} /> Agregar algo a mano</button>
        <button type="button" className={s.enlace} onClick={() => setModo('tener')}><Icon name="edit" size={16} /> Cuánto tener siempre</button>
        <button type="button" className={s.enlace} onClick={() => correr(() => recalcularLista(restaurantId), 'Lista recalculada.')}><Icon name="rotate" size={16} /> Recalcular la lista</button>
        {props.conOrdenes && <Link href="/admin/proveedores" className={s.enlace}><Icon name="truck" size={16} /> Proveedores y órdenes</Link>}
      </aside>

      {renglonAbierto && (
        <HojaRenglon
          key={renglonAbierto.id}
          r={renglonAbierto}
          articulo={articulos.find((a) => (renglonAbierto.productId ? a.id === renglonAbierto.productId : a.id === renglonAbierto.ingredientId)) ?? null}
          proveedores={proveedores}
          restaurantId={restaurantId}
          ocupado={ocupado}
          onCerrar={() => setAbierto(null)}
          onGuardar={(c) => { void cambiar(c); setAbierto(null); }}
          onAjustar={(a) => correr(() => ajustarArticulos(restaurantId, [a]), 'Guardado. La lista se recalculó.', () => setAbierto(null))}
          onQuitar={() => correr(() => quitarRenglon(restaurantId, renglonAbierto.id), undefined, () => setAbierto(null))}
        />
      )}
      {aMano && (
        <HojaAMano
          proveedores={proveedores}
          restaurantId={restaurantId}
          ocupado={ocupado}
          onCerrar={() => setAMano(false)}
          onAgregar={(r) => correr(() => agregarAMano(restaurantId, r), 'Agregado a la lista.', () => setAMano(false))}
        />
      )}
      {dialog}
    </div>
  );
}

/* ── Una fila de la lista ────────────────────────────────────── */
function Fila({ r, onMarcar, onAbrir }: { r: RenglonCompra; onMarcar: () => void; onAbrir: () => void }) {
  const sub = subtotalDe(r);
  const hay = textoHay(r);
  return (
    <div className={s.fila} data-comprado={r.compradoAt ? '' : undefined}>
      <button type="button" className={s.marcar} aria-pressed={!!r.compradoAt}
        aria-label={r.compradoAt ? `Desmarcar ${r.descripcion}` : `Marcar ${r.descripcion} como comprado`}
        onClick={onMarcar}>
        <i className={s.circulo}>{r.compradoAt && <Icon name="check" size={14} />}</i>
      </button>
      <button type="button" className={s.abrir} onClick={onAbrir}>
        <span className={s.texto}>
          <b>{r.descripcion}</b>
          {(hay || r.aMano) && <span data-solo-telefono="">{hay ?? 'agregado a mano'}</span>}
        </span>
        <span className={s.columnas} aria-hidden>
          <span>{r.hay != null ? cantidadEnUnidad(r.hay, r.unidad) : '—'}</span>
          <span>{r.tener != null ? cantidadEnUnidad(r.tener, r.unidad) : '—'}</span>
        </span>
        <span className={s.cifras}>
          <b>{textoCantidad(r)}</b>
          {sub == null ? <span data-sin-precio="">sin precio</span> : <span>{q(sub)}</span>}
        </span>
      </button>
    </div>
  );
}

/* ── La hoja de un renglón ───────────────────────────────────── */
function HojaRenglon({
  r, articulo, proveedores, restaurantId, ocupado, onCerrar, onGuardar, onAjustar, onQuitar,
}: {
  r: RenglonCompra;
  articulo: ArticuloCompra | null;
  proveedores: Proveedor[];
  restaurantId: string;
  ocupado: boolean;
  onCerrar: () => void;
  onGuardar: (c: CambioRenglon) => void;
  onAjustar: (a: Parameters<typeof ajustarArticulos>[1][number]) => void;
  onQuitar: () => void;
}) {
  const [cantidad, setCantidad] = useState(String(r.cantidad));
  const [precio, setPrecio] = useState(precioDe(r) == null ? '' : String(precioDe(r)));
  const [ajustes, setAjustes] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const cant = Number(cantidad);
  const precioNum = precio.trim() === '' ? null : Number(precio);
  const valido = Number.isFinite(cant) && cant > 0 && (precioNum === null || (Number.isFinite(precioNum) && precioNum >= 0));
  const subtotal = valido && precioNum != null ? Math.round(cant * precioNum * 100) / 100 : null;
  const pres = r.presentacionNombre;
  const etiquetaCant = pres ? `${pres.split(/\s+/)[0][0].toUpperCase()}${pres.split(/\s+/)[0].slice(1)}s` : (unidadCorta(r.unidad) || 'Cantidad');
  const etiquetaPrecio = pres ? `Precio por ${pres.split(/\s+/)[0]}` : `Precio por ${unidadCorta(r.unidad) || 'unidad'}`;

  function guardar(comprado: boolean) {
    if (!valido) { setError('Revisa la cantidad y el precio.'); return; }
    const cambio: CambioRenglon = { id: r.id, comprado };
    if (cant !== r.cantidad) cambio.cantidad = cant;
    if (precioNum !== precioDe(r)) cambio.costoReal = precioNum;
    onGuardar(cambio);
  }

  if (ajustes && articulo) {
    return (
      <AjustesArticulo articulo={articulo} proveedores={proveedores} restaurantId={restaurantId} ocupado={ocupado}
        onCerrar={() => setAjustes(false)} onGuardar={onAjustar} />
    );
  }

  const nombreProveedor = proveedores.find((p) => p.id === r.supplierId)?.name ?? 'Sin proveedor';
  return (
    <HojaOperativa
      label={r.descripcion}
      className="hoja-inventario"
      deslizarParaCerrar
      resumen={[nombreProveedor, pres && r.presentacionCantidad ? `${pres} de ${new Intl.NumberFormat('es-GT').format(r.presentacionCantidad)} ${unidadCorta(r.unidad)}`.trim() : pres].filter(Boolean).join(' · ')}
      onClose={onCerrar}
      footer={
        r.compradoAt ? (
          <div className={s.pieHoja}>
            <Button variant="secondary" size="touch" onClick={() => guardar(false)}>Desmarcar</Button>
            <Button size="touch" onClick={() => guardar(true)} disabled={!valido}>Guardar cambios</Button>
          </div>
        ) : (
          <Button size="action" className="w-full" onClick={() => guardar(true)} disabled={!valido}>
            <Icon name="check" size={18} /> Comprado{subtotal != null ? ` · ${q(subtotal)}` : ''}
          </Button>
        )
      }
    >
      <div className={s.hojaCuerpo}>
        {r.tener != null && r.hay != null && (
          <div className={s.porque}>
            <div><span>Tener siempre</span><span>{cantidadEnUnidad(r.tener, r.unidad)}</span></div>
            <div><span>Hay{articulo?.contadoAt ? ` (contado ${horaDe(articulo.contadoAt)})` : ''}</span><span>− {cantidadEnUnidad(r.hay, r.unidad)}</span></div>
            {pres && <div><span>Falta</span><span>{cantidadEnUnidad(Math.max(0, r.tener - r.hay), r.unidad)}</span></div>}
            <div data-total=""><span>Comprar</span><span>{textoCantidadLargo({ ...r, cantidad: r.cantidad })}</span></div>
          </div>
        )}
        <div className={s.dos}>
          <label className={s.campo}>{etiquetaCant}
            <input className="adm-field" inputMode="decimal" value={cantidad} onChange={(e) => { setCantidad(e.target.value); setError(null); }} />
          </label>
          <label className={s.campo}>{etiquetaPrecio}
            <input className="adm-field" inputMode="decimal" placeholder="Sin precio" value={precio} onChange={(e) => { setPrecio(e.target.value); setError(null); }} />
          </label>
        </div>
        <p className={s.pista}>
          {r.costoReal != null ? 'Precio que anotaste.' : r.costoEstimado != null ? 'Precio estimado por la última compra. Si te cobran otro, cámbialo aquí.' : 'Sin precio registrado: anótalo al comprar.'}
        </p>
        {error && <p className={s.error} role="alert">{error}</p>}
        <ul className={s.opciones}>
          {articulo && (
            <li>
              <button type="button" className={s.opcion} onClick={() => setAjustes(true)}>
                <span>Proveedor, «Tener siempre» y cómo se compra</span>
                <Icon name="chevronRight" size={16} />
              </button>
            </li>
          )}
          <li>
            <button type="button" className={s.opcion} data-tono="suave" onClick={onQuitar} disabled={ocupado}>
              <span>Quitar de esta lista</span>
            </button>
          </li>
        </ul>
      </div>
    </HojaOperativa>
  );
}

/* ── Proveedor, «Tener siempre» y presentación de un artículo ─── */
const NUEVO = '__nuevo__';

function AjustesArticulo({
  articulo, proveedores, restaurantId, ocupado, onCerrar, onGuardar,
}: {
  articulo: ArticuloCompra;
  proveedores: Proveedor[];
  restaurantId: string;
  ocupado: boolean;
  onCerrar: () => void;
  onGuardar: (a: Parameters<typeof ajustarArticulos>[1][number]) => void;
}) {
  const [lista, setLista] = useState(proveedores);
  const [proveedor, setProveedor] = useState(articulo.supplierId ?? '');
  const [nuevo, setNuevo] = useState('');
  const [tener, setTener] = useState(articulo.tener == null ? '' : String(articulo.tener));
  const [presNombre, setPresNombre] = useState(articulo.presentacionNombre ?? '');
  const [presCant, setPresCant] = useState(articulo.presentacionCantidad == null ? '' : String(articulo.presentacionCantidad));
  const [error, setError] = useState<string | null>(null);
  const [creando, empezar] = useTransition();
  const u = unidadCorta(articulo.unidad) || 'unidades';

  function crear() {
    empezar(async () => {
      const r = await crearProveedorRapido(restaurantId, nuevo);
      if (r.error || !r.id) { setError(r.error ?? 'No se pudo crear.'); return; }
      setLista((l) => [...l, { id: r.id!, name: r.nombre ?? nuevo }].sort((a, b) => a.name.localeCompare(b.name, 'es')));
      setProveedor(r.id);
      setNuevo('');
    });
  }

  function guardar() {
    const t = tener.trim() === '' ? null : Number(tener);
    if (t !== null && (!Number.isFinite(t) || t < 0)) { setError('«Tener siempre» tiene que ser cero o más.'); return; }
    const pc = presCant.trim() === '' ? null : Number(presCant);
    if ((presNombre.trim() && (pc === null || !(pc > 0))) || (!presNombre.trim() && pc)) {
      setError('Para «Se compra en» escribe el nombre (caja, quintal…) y cuánto trae.');
      return;
    }
    onGuardar({
      tipo: articulo.tipo, id: articulo.id, tener: t,
      supplierId: proveedor && proveedor !== NUEVO ? proveedor : null,
      presentacionNombre: presNombre.trim() || null, presentacionCantidad: presNombre.trim() ? pc : null,
    });
  }

  return (
    <HojaOperativa
      label={articulo.nombre}
      className="hoja-inventario"
      resumen="Se guarda en el insumo y la lista se recalcula."
      onClose={onCerrar}
      closeLabel="Volver"
      footer={<Button size="action" className="w-full" onClick={guardar} disabled={ocupado || creando}>{ocupado ? 'Guardando…' : 'Guardar'}</Button>}
    >
      <div className={s.hojaCuerpo}>
        <label className={s.campo}>Proveedor habitual
          <Select aria-label="Proveedor habitual"
            options={[{ value: '', label: 'Sin proveedor' }, ...lista.map((p) => ({ value: p.id, label: p.name })), { value: NUEVO, label: '+ Nuevo proveedor' }]}
            value={proveedor} onValueChange={setProveedor} />
        </label>
        {proveedor === NUEVO && (
          <div className={s.dos} style={{ gridTemplateColumns: '1fr auto', alignItems: 'end' }}>
            <label className={s.campo}>Nombre del proveedor
              <input className="adm-field" value={nuevo} onChange={(e) => setNuevo(e.target.value)} placeholder="Ej: Mercado La Terminal" />
            </label>
            <Button size="touch" variant="secondary" onClick={crear} disabled={creando || !nuevo.trim()}>{creando ? 'Creando…' : 'Crear'}</Button>
          </div>
        )}
        <label className={s.campo}>Tener siempre ({u})
          <input className="adm-field" inputMode="decimal" value={tener} placeholder="Vacío = no entra a la lista" onChange={(e) => { setTener(e.target.value); setError(null); }} />
        </label>
        <div className={s.dos}>
          <label className={s.campo}>Se compra en
            <input className="adm-field" value={presNombre} placeholder="Ej: caja de 20 lb" onChange={(e) => { setPresNombre(e.target.value); setError(null); }} />
          </label>
          <label className={s.campo}>Trae ({u})
            <input className="adm-field" inputMode="decimal" value={presCant} placeholder="20" onChange={(e) => { setPresCant(e.target.value); setError(null); }} />
          </label>
        </div>
        <p className={s.pista}>Si se compra suelto, deja «Se compra en» vacío.</p>
        {error && <p className={s.error} role="alert">{error}</p>}
      </div>
    </HojaOperativa>
  );
}

/* ── Agregar algo a mano ─────────────────────────────────────── */
function HojaAMano({
  proveedores, ocupado, onCerrar, onAgregar,
}: {
  proveedores: Proveedor[];
  restaurantId: string;
  ocupado: boolean;
  onCerrar: () => void;
  onAgregar: (r: Parameters<typeof agregarAMano>[1]) => void;
}) {
  const [descripcion, setDescripcion] = useState('');
  const [cantidad, setCantidad] = useState('1');
  const [unidad, setUnidad] = useState('');
  const [precio, setPrecio] = useState('');
  const [proveedor, setProveedor] = useState('');
  const cant = Number(cantidad);
  const pr = precio.trim() === '' ? null : Number(precio);
  const valido = descripcion.trim() !== '' && Number.isFinite(cant) && cant > 0 && (pr === null || (Number.isFinite(pr) && pr >= 0));

  return (
    <HojaOperativa
      label="Agregar algo a mano"
      className="hoja-inventario"
      resumen="Para lo que no es insumo: bolsas, gas, servilletas."
      onClose={onCerrar}
      footer={
        <Button size="action" className="w-full" disabled={!valido || ocupado}
          onClick={() => onAgregar({ descripcion, cantidad: cant, unidad: unidad || 'unidad', precio: pr, supplierId: proveedor || null })}>
          {ocupado ? 'Agregando…' : 'Agregar a la lista'}
        </Button>
      }
    >
      <div className={s.hojaCuerpo}>
        <label className={s.campo}>Qué hay que comprar
          <input className="adm-field" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} placeholder="Ej: Bolsas kraft para llevar" />
        </label>
        <div className={s.dos}>
          <label className={s.campo}>Cantidad
            <input className="adm-field" inputMode="decimal" value={cantidad} onChange={(e) => setCantidad(e.target.value)} />
          </label>
          <label className={s.campo}>Unidad
            <input className="adm-field" value={unidad} onChange={(e) => setUnidad(e.target.value)} placeholder="paquete" />
          </label>
        </div>
        <label className={s.campo}>Precio por unidad (opcional)
          <input className="adm-field" inputMode="decimal" value={precio} onChange={(e) => setPrecio(e.target.value)} placeholder="Sin precio" />
        </label>
        <label className={s.campo}>Proveedor
          <Select aria-label="Proveedor" options={[{ value: '', label: 'Sin proveedor' }, ...proveedores.map((p) => ({ value: p.id, label: p.name }))]}
            value={proveedor} onValueChange={setProveedor} />
        </label>
      </div>
    </HojaOperativa>
  );
}

/* ── Contar lo que hay o elegir cuánto tener siempre ────────── */
function EditarArticulos({
  modo, articulos, proveedores, ocupado, onCerrar, onGuardar,
}: {
  modo: 'contar' | 'tener';
  articulos: ArticuloCompra[];
  proveedores: Proveedor[];
  ocupado: boolean;
  onCerrar: () => void;
  onGuardar: (valores: { tipo: ArticuloCompra['tipo']; id: string; valor: number | null }[]) => void;
}) {
  const inicial = (a: ArticuloCompra) => (modo === 'contar' ? String(a.hay) : a.tener == null ? '' : String(a.tener));
  const [valores, setValores] = useState<Record<string, string>>(() => Object.fromEntries(articulos.map((a) => [a.id, inicial(a)])));

  const cambiados = articulos.filter((a) => valores[a.id].trim() !== inicial(a).trim());
  const invalido = cambiados.some((a) => {
    const v = valores[a.id].trim();
    if (v === '') return modo === 'contar';
    const x = Number(v);
    return !Number.isFinite(x) || x < 0 || (a.tipo === 'platillo' && !Number.isInteger(x));
  });

  const nombreProveedor = new Map(proveedores.map((p) => [p.id, p.name]));
  const grupos = new Map<string, ArticuloCompra[]>();
  for (const a of [...articulos].sort((x, y) => x.nombre.localeCompare(y.nombre, 'es'))) {
    const g = a.supplierId ? nombreProveedor.get(a.supplierId) ?? 'Sin proveedor' : 'Sin proveedor';
    grupos.set(g, [...(grupos.get(g) ?? []), a]);
  }
  const orden = [...grupos.keys()].sort((x, y) => (x === 'Sin proveedor' ? 1 : y === 'Sin proveedor' ? -1 : x.localeCompare(y, 'es')));

  /* Un toque suma lo que se suele agregar: una presentación entera, 100 g o ml, o una unidad. */
  const tamanoPaso = (a: ArticuloCompra) =>
    a.presentacionCantidad && a.presentacionCantidad > 0 ? a.presentacionCantidad
      : ['g', 'gr', 'ml'].includes(unidadCorta(a.unidad)) ? 100 : 1;
  const textoPaso = (a: ArticuloCompra) =>
    a.presentacionNombre && a.presentacionCantidad ? `1 ${a.presentacionNombre.split(/\s+/)[0]}` : `${tamanoPaso(a)} ${unidadCorta(a.unidad) || 'unidad'}`;
  const num = (n: number) => new Intl.NumberFormat('es-GT', { maximumFractionDigits: 3 }).format(n);

  function paso(a: ArticuloCompra, d: number) {
    const actual = Number(valores[a.id]) || 0;
    setValores((v) => ({ ...v, [a.id]: String(Math.max(0, Math.round((actual + d * tamanoPaso(a)) * 1000) / 1000)) }));
  }

  return (
    <div className={s.principal} style={{ maxWidth: 720 }}>
      <div className={s.modoCabeza}>
        <button type="button" className={s.mando} data-cuadrado="" onClick={onCerrar} aria-label="Cerrar sin guardar"><Icon name="x" size={18} /></button>
        <h2>{modo === 'contar' ? 'Contar' : 'Tener siempre'}</h2>
      </div>
      <p className={s.ayuda}>
        {modo === 'contar'
          ? 'Escribe cuánto hay. Lo que no toques se queda igual.'
          : 'Cuánto quieres tener en la bodega al empezar el día. Deja vacío lo que no quieras en la lista.'}
      </p>
      {orden.map((g) => (
        <section key={g} aria-label={g} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <h3 className={s.grupo}><span>{g}</span></h3>
          <ul className={`${s.tarjeta} ${s.lista}`}>
            {grupos.get(g)!.map((a) => {
              const cambiado = valores[a.id].trim() !== inicial(a).trim();
              const u = unidadCorta(a.unidad) || 'unidades';
              return (
                <li key={a.id} className={s.contar}>
                  <span className={s.texto}>
                    <b>{a.nombre}</b>
                    <span>{u}{cambiado && modo === 'contar' ? ` · tenías ${num(a.hay)}` : ''}{modo === 'contar' && a.tener != null ? ` · tener ${num(a.tener)}` : ''}</span>
                  </span>
                  {modo === 'contar' && (
                    <button type="button" className={s.paso} onClick={() => paso(a, -1)} aria-label={`Restar ${textoPaso(a)} a ${a.nombre}`}><Icon name="minus" size={18} /></button>
                  )}
                  <input className={`adm-field ${s.numero}`} inputMode="decimal" aria-label={`${modo === 'contar' ? 'Hay' : 'Tener siempre'} de ${a.nombre}`}
                    data-cambiado={cambiado ? '' : undefined} value={valores[a.id]} placeholder="—"
                    onChange={(e) => setValores((v) => ({ ...v, [a.id]: e.target.value }))} />
                  {modo === 'contar' && (
                    <button type="button" className={s.paso} onClick={() => paso(a, 1)} aria-label={`Sumar ${textoPaso(a)} a ${a.nombre}`}><Icon name="plus" size={18} /></button>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      <div className={`adm-savebar ${s.guardarBarra}`} role="region" aria-label={modo === 'contar' ? 'Guardar conteo' : 'Guardar'}>
        <span>{invalido ? 'Revisa los números marcados' : cambiados.length ? `${cambiados.length} ${cambiados.length === 1 ? 'cambio' : 'cambios'}` : 'Sin cambios'}</span>
        <Button size="touch" disabled={!cambiados.length || invalido || ocupado}
          onClick={() => onGuardar(cambiados.map((a) => ({ tipo: a.tipo, id: a.id, valor: valores[a.id].trim() === '' ? null : Number(valores[a.id]) })))}>
          {ocupado ? 'Guardando…' : modo === 'contar' ? 'Guardar conteo' : 'Guardar'}
        </Button>
      </div>
    </div>
  );
}
