'use client';

/* EncargosPanel — gestión de encargos personalizados y galería de trabajos.
   Sigue el método de `GUIA_DISENO_NADA_SATURADO.md` y el patrón de Recepción:
   · Una sola fila de mandos (segmento Pendientes · Entregas · Galería + botón
     discreto de Reglas + «Subir trabajo»).
   · Lista agrupada en una columna de 880 px: tocar la fila entera abre su
     `HojaOperativa` con la cotización, el WhatsApp y las opciones secundarias.
   · En Galería, tarjetas limpias sin botones colgando abajo; tocar una pieza
     abre su hoja para editarla, ocultarla o quitarla. */

import { useMemo, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Tabs } from '@base-ui/react/tabs';
import AssetImage from '@/components/asset-image';
import ImageUpload from '@/components/admin/image-upload';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { List, ListRow, ListText } from '@/components/ui/list';
import { EmptyState } from '@/components/ui/empty-state';
import { HojaOperativa } from '@/components/ui/hoja-operativa';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { Icon } from '@/components/icons';
import { fmtMoney } from '@/lib/money';
import { PLANS, primerPlanConPedidos } from '@/lib/plans';
import {
  actualizarTrabajoGaleria,
  cambiarEstadoEncargo,
  eliminarTrabajoGaleria,
  guardarAjustesEncargos,
  publicarTrabajoGaleria,
  responderCotizacionEncargo,
} from '@/lib/actions/encargos';
import {
  etiquetaAnticipacion,
  formatearFechaEncargo,
  limpiarTelefonoWa,
  type AjustesEncargos,
  type TipoPrecioTrabajo,
  type TrabajoGaleria,
} from '@/lib/encargos/fechas';
import type { EncargoPanelItem } from '@/lib/db/encargos';
import s from './encargos.module.css';

type Vista = 'pendientes' | 'entregas' | 'galeria';

type EditorTrabajoState =
  | { modo: 'nuevo'; desdeEncargo: EncargoPanelItem | null }
  | { modo: 'editar'; trabajo: TrabajoGaleria }
  | null;

export default function EncargosPanel({
  restaurantId,
  faltaTabla,
  ajustes,
  trabajos,
  solicitudes,
  tienePedidos,
  suscripcionHref,
  cartaUrl,
}: {
  restaurantId: string;
  faltaTabla: boolean;
  ajustes: AjustesEncargos;
  trabajos: TrabajoGaleria[];
  solicitudes: EncargoPanelItem[];
  tienePedidos: boolean;
  suscripcionHref: string;
  cartaUrl: string | null;
}) {
  const router = useRouter();
  const { confirm, dialog } = useConfirm();

  const pendientes = useMemo(
    () => solicitudes.filter((x) => x.estado === 'POR_COTIZAR' || x.estado === 'COTIZADO'),
    [solicitudes],
  );
  const entregas = useMemo(
    () =>
      solicitudes
        .filter((x) => x.estado === 'CONFIRMADO')
        .sort((a, b) => a.fechaEntrega.localeCompare(b.fechaEntrega)),
    [solicitudes],
  );
  const entregadosRecientes = useMemo(
    () => solicitudes.filter((x) => x.estado === 'ENTREGADO' && !x.publicadoGaleriaId).slice(0, 5),
    [solicitudes],
  );

  const [vista, setVista] = useState<Vista>(() => {
    if (!tienePedidos) return 'galeria';
    if (pendientes.length > 0) return 'pendientes';
    if (entregas.length > 0) return 'entregas';
    return 'galeria';
  });

  const [solicitudAbiertaId, setSolicitudAbiertaId] = useState<string | null>(null);
  const [reglasAbiertas, setReglasAbiertas] = useState(false);
  const [editorTrabajo, setEditorTrabajo] = useState<EditorTrabajoState>(null);
  const [hecho, setHecho] = useState<string | null>(null);

  const solicitudAbierta = useMemo(
    () => (solicitudAbiertaId ? solicitudes.find((x) => x.id === solicitudAbiertaId) ?? null : null),
    [solicitudes, solicitudAbiertaId],
  );

  const ocupacionPorDia = useMemo(() => {
    const m: Record<string, number> = {};
    for (const x of solicitudes) {
      if (x.estado === 'CONFIRMADO' || x.estado === 'ENTREGADO') {
        m[x.fechaEntrega] = (m[x.fechaEntrega] ?? 0) + 1;
      }
    }
    return m;
  }, [solicitudes]);

  if (faltaTabla) {
    return (
      <div className={s.raiz}>
        <div className={s.avisoError}>
          Falta aplicar la migración <b>211_encargos_y_galeria.sql</b> en esta base de datos.
        </div>
      </div>
    );
  }

  const porCotizarCount = pendientes.filter((x) => x.estado === 'POR_COTIZAR').length;

  return (
    <div className={s.raiz}>
      {dialog}

      {/* Única fila de mandos */}
      <div className={s.mandos}>
        <Tabs.Root value={vista} onValueChange={(v) => setVista(v as Vista)} className={s.pestanasRaiz}>
          <Tabs.List className={s.pestanas} aria-label="Secciones de encargos y galería">
            <Tabs.Tab
              value="pendientes"
              className={s.pestana}
              data-aviso={porCotizarCount > 0 ? '' : undefined}
            >
              <span className={s.soloTelefono}>Cotizar</span>
              <span className={s.soloPc}>Por responder</span>
              {pendientes.length > 0 && <em>{pendientes.length}</em>}
            </Tabs.Tab>
            {tienePedidos && (
              <Tabs.Tab value="entregas" className={s.pestana}>
                Entregas
                {entregas.length > 0 && <em>{entregas.length}</em>}
              </Tabs.Tab>
            )}
            <Tabs.Tab value="galeria" className={s.pestana}>
              Galería
              {trabajos.length > 0 && <em>{trabajos.length}</em>}
            </Tabs.Tab>
          </Tabs.List>
        </Tabs.Root>

        <div className={s.accionesDerecha}>
          <button
            type="button"
            className={s.reglasBtn}
            onClick={() => setReglasAbiertas(true)}
            aria-label="Reglas y visibilidad de encargos"
            title="Reglas y visibilidad"
          >
            <Icon name="settings" size={16} />
            <span className={s.soloPc}>Reglas</span>
          </button>
          <button
            type="button"
            className={s.primarioBtn}
            onClick={() => {
              setHecho(null);
              setEditorTrabajo({ modo: 'nuevo', desdeEncargo: null });
            }}
          >
            <Icon name="plus" size={16} />
            <span className={s.soloTelefono}>Subir</span>
            <span className={s.soloPc}>Subir trabajo</span>
          </button>
        </div>
      </div>

      {/* Línea discreta de contexto */}
      <p className={s.resumen}>
        {ajustes.activo ? (
          <>
            <span>
              <b>Visible en la carta</b>
              {ajustes.soloEncargo ? ' (modo solo encargo)' : ''} · mín. {etiquetaAnticipacion(ajustes.anticipacionHoras)}
              {ajustes.cupoDiario ? ` · máx. ${ajustes.cupoDiario}/día` : ''}
            </span>
            {cartaUrl && (
              <a href={cartaUrl} target="_blank" rel="noopener noreferrer" className={s.resumenLink}>
                Ver en la carta ↗
              </a>
            )}
          </>
        ) : (
          <>
            <span>La galería aún no se muestra en la carta pública.</span>
            <button type="button" className={s.resumenLink} onClick={() => setReglasAbiertas(true)}>
              Activar en reglas
            </button>
          </>
        )}
      </p>

      {hecho && (
        <div className={s.avisoBien} role="status">
          {hecho}
        </div>
      )}

      {/* Pestaña: Por responder en Plan Básico */}
      {vista === 'pendientes' && !tienePedidos && (
        <EmptyState
          icon="calendar"
          title="Recibe encargos y cotizaciones en tu panel"
          desc={`En tu plan actual ya puedes publicar tu galería de trabajos como vitrina pública. Activa el plan ${PLANS[primerPlanConPedidos()].name} para recibir solicitudes con fecha, fotos de referencia y confirmación del cliente.`}
          action={{ label: 'Ver planes y prueba de 14 días', href: suscripcionHref, icon: null }}
        />
      )}

      {/* Pestaña: Por responder (En línea+) */}
      {vista === 'pendientes' && tienePedidos && (
        <>
          {pendientes.length === 0 ? (
            <EmptyState
              icon="sparkle"
              title="Todo al día en cotizaciones"
              desc={
                trabajos.length === 0
                  ? 'Sube tus primeros trabajos realizados para que tus clientes puedan pedirte uno parecido o enviarte su idea.'
                  : 'Cuando un cliente pida un trabajo de tu galería o envíe su propia idea desde la carta, aparecerá aquí.'
              }
              action={
                trabajos.length === 0
                  ? {
                      label: 'Subir primer trabajo',
                      onClick: () => setEditorTrabajo({ modo: 'nuevo', desdeEncargo: null }),
                    }
                  : {
                      label: 'Ver galería publicada',
                      icon: null,
                      onClick: () => setVista('galeria'),
                    }
              }
            />
          ) : (
            <div className={s.card}>
              <ul className={s.lista}>
                {pendientes.map((item) => (
                  <FilaEncargo
                    key={item.id}
                    item={item}
                    onAbrir={() => {
                      setHecho(null);
                      setSolicitudAbiertaId(item.id);
                    }}
                  />
                ))}
              </ul>
            </div>
          )}

          {entregadosRecientes.length > 0 && (
            <>
              <h3 className={s.grupo}>Entregados · listos para publicar en galería</h3>
              <div className={s.card}>
                <ul className={s.lista}>
                  {entregadosRecientes.map((item) => (
                    <FilaEncargo
                      key={item.id}
                      item={item}
                      onAbrir={() => setSolicitudAbiertaId(item.id)}
                      accionRapida={{
                        texto: '+ A galería',
                        onClick: () => setEditorTrabajo({ modo: 'nuevo', desdeEncargo: item }),
                      }}
                    />
                  ))}
                </ul>
              </div>
            </>
          )}
        </>
      )}

      {/* Pestaña: Próximas entregas */}
      {vista === 'entregas' && tienePedidos && (
        <>
          {entregas.length === 0 ? (
            <EmptyState
              icon="calendar"
              title="Sin entregas confirmadas por ahora"
              desc="Los encargos confirmados por el cliente o agendados por ti aparecerán aquí ordenados por fecha de entrega."
              action={{
                label: pendientes.length > 0 ? 'Revisar por responder' : 'Subir trabajo a galería',
                icon: pendientes.length > 0 ? null : 'plus',
                onClick: () =>
                  pendientes.length > 0
                    ? setVista('pendientes')
                    : setEditorTrabajo({ modo: 'nuevo', desdeEncargo: null }),
              }}
            />
          ) : (
            <div className={s.card}>
              <ul className={s.lista}>
                {entregas.map((item) => (
                  <FilaEncargo
                    key={item.id}
                    item={item}
                    onAbrir={() => {
                      setHecho(null);
                      setSolicitudAbiertaId(item.id);
                    }}
                  />
                ))}
              </ul>
            </div>
          )}
        </>
      )}

      {/* Pestaña: Galería de trabajos realizados */}
      {vista === 'galeria' && (
        <>
          {trabajos.length === 0 ? (
            <EmptyState
              icon="sparkle"
              title="Muestra los trabajos que ya has hecho"
              desc="Pasteles personalizados, mesas de postres, charolas o eventos: cada foto sirve de vitrina en tu carta para que te encarguen uno parecido."
              action={{
                label: 'Subir primer trabajo',
                onClick: () => setEditorTrabajo({ modo: 'nuevo', desdeEncargo: null }),
              }}
            />
          ) : (
            <div className={s.galeriaGrid}>
              {trabajos.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  className={s.piezaCard}
                  data-oculta={!t.visible ? '' : undefined}
                  onClick={() => {
                    setHecho(null);
                    setEditorTrabajo({ modo: 'editar', trabajo: t });
                  }}
                >
                  <div className={s.piezaFoto}>
                    <AssetImage src={t.imagenUrl} alt={t.titulo} fill sizes="280px" style={{ objectFit: 'cover' }} />
                    <span className={s.piezaEtiqueta}>{!t.visible ? 'Oculto' : t.ocasion}</span>
                  </div>
                  <div className={s.piezaCuerpo}>
                    <span className={s.piezaTitulo}>{t.titulo}</span>
                    {t.porciones && <span className={s.piezaSub}>{t.porciones}</span>}
                    <span className={s.piezaPrecio}>
                      {t.tipoPrecio === 'COTIZAR' || t.precio == null
                        ? 'Cotizar'
                        : t.tipoPrecio === 'DESDE'
                          ? `Desde ${fmtMoney(t.precio, 'Q')}`
                          : fmtMoney(t.precio, 'Q')}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Hoja operativa: Detalle y cotización de una solicitud */}
      {solicitudAbierta && (
        <HojaDetalleSolicitud
          key={solicitudAbierta.id}
          restaurantId={restaurantId}
          solicitud={solicitudAbierta}
          ajustes={ajustes}
          confirmadosEseDia={ocupacionPorDia[solicitudAbierta.fechaEntrega] ?? 0}
          confirm={confirm}
          onClose={() => setSolicitudAbiertaId(null)}
          onPublicarEnGaleria={() => {
            const actual = solicitudAbierta;
            setSolicitudAbiertaId(null);
            setEditorTrabajo({ modo: 'nuevo', desdeEncargo: actual });
          }}
          onUpdated={(mensaje) => {
            if (mensaje) setHecho(mensaje);
            router.refresh();
          }}
        />
      )}

      {/* Hoja operativa: Reglas y visibilidad */}
      {reglasAbiertas && (
        <HojaAjustesEncargos
          restaurantId={restaurantId}
          ajustes={ajustes}
          tienePedidos={tienePedidos}
          onClose={() => setReglasAbiertas(false)}
          onSaved={() => {
            setReglasAbiertas(false);
            setHecho('Reglas de encargos guardadas.');
            router.refresh();
          }}
        />
      )}

      {/* Hoja operativa: Crear o editar trabajo de galería */}
      {editorTrabajo && (
        <HojaEditorTrabajo
          restaurantId={restaurantId}
          estado={editorTrabajo}
          confirm={confirm}
          onClose={() => setEditorTrabajo(null)}
          onSaved={(msg) => {
            setEditorTrabajo(null);
            setHecho(msg);
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

function FilaEncargo({
  item,
  onAbrir,
  accionRapida,
}: {
  item: EncargoPanelItem;
  onAbrir: () => void;
  accionRapida?: { texto: string; onClick: () => void };
}) {
  const fmt = formatearFechaEncargo(item.fechaEntrega);
  const folioStr = `#E-${String(item.folio).padStart(3, '0')}`;

  const pill =
    item.estado === 'POR_COTIZAR'
      ? { txt: 'Por cotizar', tono: 'warn' }
      : item.estado === 'COTIZADO'
        ? { txt: 'Propuesta enviada', tono: 'info' }
        : item.estado === 'CONFIRMADO'
          ? { txt: item.anticipoRecibido ? 'Anticipo listo' : 'Confirmado', tono: 'ok' }
          : { txt: 'Entregado', tono: 'neutral' };

  return (
    <li className={s.fila}>
      <button type="button" className={s.abrir} onClick={onAbrir}>
        <div className={s.miniatura}>
          {item.imagenReferencia ? (
            <AssetImage src={item.imagenReferencia} alt="" fill sizes="48px" style={{ objectFit: 'cover' }} />
          ) : (
            <Icon name="sparkle" size={18} />
          )}
        </div>

        <div className={s.fechaCol}>
          {fmt.corta}
          {item.horaEntrega && <small>{item.horaEntrega}</small>}
        </div>

        <div className={s.quien}>
          <span className={s.nombre}>{item.clienteNombre}</span>
          <span className={s.meta}>
            {accionRapida && item.precioAcordado != null ? (
              <span>{fmtMoney(item.precioAcordado, 'Q')}</span>
            ) : (
              <span>{folioStr}</span>
            )}
            <span>{item.tituloReferencia}</span>
            {item.porciones && <span>{item.porciones}</span>}
          </span>
        </div>

        {!accionRapida && (
          <div className={s.derechaFila}>
            {item.precioAcordado != null ? (
              <span className={s.importeFila}>{fmtMoney(item.precioAcordado, 'Q')}</span>
            ) : null}
            <span className={s.estadoTexto} data-tono={pill.tono}>
              {pill.txt}
            </span>
            <Icon name="chevronRight" size={16} className={s.chevron} />
          </div>
        )}
      </button>

      {accionRapida && (
        <Button variant="secondary" size="sm" onClick={accionRapida.onClick}>
          {accionRapida.texto}
        </Button>
      )}
    </li>
  );
}

function HojaDetalleSolicitud({
  restaurantId,
  solicitud,
  ajustes,
  confirmadosEseDia,
  confirm,
  onClose,
  onPublicarEnGaleria,
  onUpdated,
}: {
  restaurantId: string;
  solicitud: EncargoPanelItem;
  ajustes: AjustesEncargos;
  confirmadosEseDia: number;
  confirm: ReturnType<typeof useConfirm>['confirm'];
  onClose: () => void;
  onPublicarEnGaleria: () => void;
  onUpdated: (msg?: string) => void;
}) {
  const [precio, setPrecio] = useState<string>(() =>
    solicitud.precioAcordado != null
      ? String(solicitud.precioAcordado)
      : solicitud.precioSugerido != null
        ? String(solicitud.precioSugerido)
        : '',
  );
  const [nota, setNota] = useState<string>(() => solicitud.notaRestaurante ?? ajustes.condicionHabitual);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  const fmt = formatearFechaEncargo(solicitud.fechaEntrega);
  const folioStr = `#E-${String(solicitud.folio).padStart(3, '0')}`;
  const telWa = limpiarTelefonoWa(solicitud.clienteTelefono);

  function enviarPropuesta(confirmarDirecto = false) {
    setError(null);
    const num = Number(precio.replace(/[^0-9.]/g, ''));
    startTransition(async () => {
      const res = await responderCotizacionEncargo({
        restaurantId,
        id: solicitud.id,
        precioAcordado: num,
        notaRestaurante: nota,
        confirmarDirecto,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      if (res.whatsappUrl && !confirmarDirecto) {
        window.open(res.whatsappUrl, '_blank', 'noopener,noreferrer');
      }
      onClose();
      onUpdated(
        confirmarDirecto
          ? `Encargo ${folioStr} confirmado en agenda.`
          : `Propuesta de ${fmtMoney(num, 'Q')} guardada para ${solicitud.clienteNombre}.`,
      );
    });
  }

  function cambiarEstado(nuevo: EncargoPanelItem['estado'], msg?: string) {
    setError(null);
    startTransition(async () => {
      const res = await cambiarEstadoEncargo({ restaurantId, id: solicitud.id, estado: nuevo });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onClose();
      onUpdated(msg);
    });
  }

  function alternarAnticipo() {
    setError(null);
    startTransition(async () => {
      const nuevo = !solicitud.anticipoRecibido;
      const res = await cambiarEstadoEncargo({
        restaurantId,
        id: solicitud.id,
        anticipoRecibido: nuevo,
      });
      if (!res.ok) setError(res.error);
      else onUpdated(nuevo ? 'Anticipo marcado como recibido.' : undefined);
    });
  }

  async function pedirDescartar() {
    const ok = await confirm({
      title: `¿Descartar el encargo ${folioStr}?`,
      description: `La solicitud de ${solicitud.clienteNombre} saldrá de tus pendientes y liberará su espacio si estaba confirmada.`,
      confirmLabel: 'Descartar encargo',
      destructive: true,
    });
    if (ok) cambiarEstado('DESCARTADO', `Encargo ${folioStr} descartado.`);
  }

  const esCotizable = solicitud.estado === 'POR_COTIZAR' || solicitud.estado === 'COTIZADO';

  const footer = esCotizable ? (
    <button
      type="button"
      className={s.waPrimary}
      disabled={pendiente}
      onClick={() => enviarPropuesta(false)}
    >
      <Icon name="whatsapp" size={18} />
      {pendiente ? 'Guardando…' : 'Enviar propuesta por WhatsApp'}
    </button>
  ) : solicitud.estado === 'CONFIRMADO' ? (
    <Button
      variant="primary"
      size="action"
      className="w-full"
      disabled={pendiente}
      onClick={() => cambiarEstado('ENTREGADO', `Encargo de ${solicitud.clienteNombre} marcado como entregado.`)}
    >
      {pendiente ? 'Guardando…' : 'Marcar como entregado'}
    </Button>
  ) : solicitud.estado === 'ENTREGADO' && !solicitud.publicadoGaleriaId ? (
    <Button variant="primary" size="action" className="w-full" onClick={onPublicarEnGaleria}>
      Publicar en galería de trabajos
    </Button>
  ) : (
    <Button variant="secondary" size="touch" className="w-full" onClick={onClose}>
      Cerrar
    </Button>
  );

  return (
    <HojaOperativa
      label={`Encargo ${folioStr} de ${solicitud.clienteNombre}`}
      title={`${solicitud.clienteNombre} · ${folioStr}`}
      resumen={`${fmt.larga}${solicitud.horaEntrega ? ` · ${solicitud.horaEntrega}` : ''} · ${
        solicitud.tipoEntrega === 'DELIVERY' ? 'A domicilio' : 'Para recoger'
      } · Tel. ${solicitud.clienteTelefono}`}
      onClose={onClose}
      footer={footer}
      deslizarParaCerrar
    >
      <div className={s.hojaCuerpo}>
        <div className={s.fichaCaja}>
          {solicitud.imagenReferencia && (
            <div className={s.fichaFoto}>
              <AssetImage
                src={solicitud.imagenReferencia}
                alt={solicitud.tituloReferencia}
                fill
                sizes="64px"
                style={{ objectFit: 'cover' }}
              />
            </div>
          )}
          <div className="min-w-0 flex-1 text-[13px] leading-relaxed text-adm-text-2">
            <div className="text-[14px] font-semibold text-adm-text">{solicitud.tituloReferencia}</div>
            {solicitud.porciones && <div>Porciones: {solicitud.porciones}</div>}
            {solicitud.detallesCliente && <div>Nota: «{solicitud.detallesCliente}»</div>}
            {solicitud.direccionEntrega && <div>Entrega en: {solicitud.direccionEntrega}</div>}
            <div className="mt-1 text-[12px] text-adm-text-3">
              Agenda del {fmt.corta}: <b className="text-adm-text-2 tabular-nums">{confirmadosEseDia}</b>
              {ajustes.cupoDiario ? ` de ${ajustes.cupoDiario}` : ''} confirmados
            </div>
          </div>
        </div>

        {solicitud.fotosReferencia.length > 1 && (
          <div className="flex gap-2">
            {solicitud.fotosReferencia.map((f, idx) => (
              <a
                key={f}
                href={f}
                target="_blank"
                rel="noopener noreferrer"
                className={s.fichaFoto}
                title={`Ver foto ${idx + 1}`}
              >
                <AssetImage src={f} alt={`Referencia ${idx + 1}`} fill sizes="64px" style={{ objectFit: 'cover' }} />
              </a>
            ))}
          </div>
        )}

        {esCotizable && (
          <>
            <div className={s.campo}>
              <label htmlFor="enc-precio">Precio final acordado (Q)</label>
              <Input
                id="enc-precio"
                type="number"
                min="1"
                step="0.50"
                placeholder="Ej. 380"
                value={precio}
                onChange={(e) => setPrecio(e.target.value)}
                className="text-right font-semibold tabular-nums"
              />
            </div>

            <div className={s.campo}>
              <label htmlFor="enc-nota">Condiciones o anticipo</label>
              <Input
                id="enc-nota"
                type="text"
                value={nota}
                onChange={(e) => setNota(e.target.value)}
              />
            </div>
          </>
        )}

        {error && (
          <div className={s.avisoError} role="alert">
            {error}
          </div>
        )}

        <ul className={s.opciones}>
          {esCotizable && (
            <li>
              <button
                type="button"
                className={s.opcion}
                disabled={pendiente}
                onClick={() => enviarPropuesta(true)}
              >
                <Icon name="check" size={17} />
                <span>Confirmar directo en agenda (ya acordado)</span>
              </button>
            </li>
          )}

          {(solicitud.estado === 'COTIZADO' || solicitud.estado === 'CONFIRMADO') && (
            <li>
              <button type="button" className={s.opcion} disabled={pendiente} onClick={alternarAnticipo}>
                <Icon name="wallet" size={17} />
                <span>
                  {solicitud.anticipoRecibido
                    ? 'Anticipo recibido (tocar para desmarcar)'
                    : 'Marcar anticipo como recibido'}
                </span>
              </button>
            </li>
          )}

          {solicitud.estado === 'CONFIRMADO' && telWa && (
            <li>
              <a
                className={s.opcion}
                href={`https://wa.me/${telWa}?text=${encodeURIComponent(
                  `Hola ${solicitud.clienteNombre}, tu encargo ${folioStr} (${solicitud.tituloReferencia}) ya está listo.`,
                )}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="whatsapp" size={17} />
                <span>Avisar por WhatsApp que ya está listo</span>
              </a>
            </li>
          )}

          <li>
            <a
              className={s.opcion}
              href={`/encargo/${solicitud.token}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              <Icon name="receipt" size={17} />
              <span>Abrir enlace de seguimiento del cliente ↗</span>
            </a>
          </li>

          {solicitud.estado !== 'DESCARTADO' && solicitud.estado !== 'ENTREGADO' && (
            <li>
              <button
                type="button"
                className={`${s.opcion} ${s.opcionDanger}`}
                disabled={pendiente}
                onClick={pedirDescartar}
              >
                <Icon name="trash" size={17} />
                <span>Descartar encargo</span>
              </button>
            </li>
          )}
        </ul>
      </div>
    </HojaOperativa>
  );
}

function HojaEditorTrabajo({
  restaurantId,
  estado,
  confirm,
  onClose,
  onSaved,
}: {
  restaurantId: string;
  estado: NonNullable<EditorTrabajoState>;
  confirm: ReturnType<typeof useConfirm>['confirm'];
  onClose: () => void;
  onSaved: (msg: string) => void;
}) {
  const editando = estado.modo === 'editar' ? estado.trabajo : null;
  const desde = estado.modo === 'nuevo' ? estado.desdeEncargo : null;

  const [imagenUrl, setImagenUrl] = useState<string>(
    editando?.imagenUrl ?? desde?.imagenReferencia ?? '',
  );
  const [titulo, setTitulo] = useState<string>(editando?.titulo ?? desde?.tituloReferencia ?? '');
  const [ocasion, setOcasion] = useState<string>(editando?.ocasion ?? 'Cumpleaños');
  const [porciones, setPorciones] = useState<string>(editando?.porciones ?? desde?.porciones ?? '');
  const [descripcion, setDescripcion] = useState<string>(editando?.descripcion ?? '');
  const [tipoPrecio, setTipoPrecio] = useState<TipoPrecioTrabajo>(
    editando?.tipoPrecio ?? 'DESDE',
  );
  const [precio, setPrecio] = useState<string>(
    editando?.precio != null
      ? String(editando.precio)
      : desde?.precioAcordado != null
        ? String(desde.precioAcordado)
        : '',
  );
  const [anticipacionHoras, setAnticipacionHoras] = useState<string>(
    editando?.anticipacionHoras != null ? String(editando.anticipacionHoras) : '',
  );
  const [visible, setVisible] = useState<boolean>(editando ? editando.visible : true);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  function guardar() {
    setError(null);
    startTransition(async () => {
      if (editando) {
        const res = await actualizarTrabajoGaleria({
          restaurantId,
          id: editando.id,
          titulo,
          ocasion,
          descripcion,
          porciones,
          anticipacionHoras: anticipacionHoras ? Number(anticipacionHoras) : null,
          imagenUrl,
          tipoPrecio,
          precio: tipoPrecio === 'COTIZAR' ? null : Number(precio),
          visible,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        onSaved('Trabajo actualizado.');
      } else {
        const res = await publicarTrabajoGaleria({
          restaurantId,
          titulo,
          ocasion,
          descripcion,
          porciones,
          anticipacionHoras: anticipacionHoras ? Number(anticipacionHoras) : null,
          imagenUrl,
          tipoPrecio,
          precio: tipoPrecio === 'COTIZAR' ? null : Number(precio),
          desdeEncargoId: desde?.id ?? null,
        });
        if (!res.ok) {
          setError(res.error);
          return;
        }
        onSaved('Trabajo publicado en la galería.');
      }
    });
  }

  async function borrar() {
    if (!editando) return;
    const ok = await confirm({
      title: `¿Quitar «${editando.titulo}» de la galería?`,
      description: 'Dejará de aparecer en tu carta pública. Los encargos anteriores se conservan.',
      confirmLabel: 'Quitar de la galería',
      destructive: true,
    });
    if (!ok) return;
    startTransition(async () => {
      const res = await eliminarTrabajoGaleria({ restaurantId, id: editando.id });
      if (!res.ok) setError(res.error);
      else onSaved('Trabajo eliminado de la galería.');
    });
  }

  return (
    <HojaOperativa
      label={editando ? `Editar ${editando.titulo}` : 'Subir trabajo realizado'}
      title={editando ? 'Editar trabajo' : desde ? 'Publicar entrega en galería' : 'Subir trabajo realizado'}
      onClose={onClose}
      deslizarParaCerrar
      footer={
        <Button variant="primary" size="action" className="w-full" disabled={pendiente} onClick={guardar}>
          {pendiente ? 'Guardando…' : editando ? 'Guardar cambios' : 'Publicar en galería'}
        </Button>
      }
    >
      <div className={s.hojaCuerpo}>
        <div className={s.campo}>
          <span className={s.campoLabel}>Foto del trabajo</span>
          <ImageUpload
            restaurantId={restaurantId}
            folder="trabajos"
            currentUrl={imagenUrl || null}
            onUpload={(url) => setImagenUrl(url)}
          />
        </div>

        <div className={s.campo}>
          <label htmlFor="tr-titulo">Nombre</label>
          <Input
            id="tr-titulo"
            value={titulo}
            onChange={(e) => setTitulo(e.target.value)}
            placeholder="Ej. Pastel floral de 2 pisos"
          />
        </div>

        <div className={s.fila2}>
          <div className={s.campo}>
            <label htmlFor="tr-ocasion">Ocasión</label>
            <Input
              id="tr-ocasion"
              value={ocasion}
              onChange={(e) => setOcasion(e.target.value)}
              placeholder="Cumpleaños, Bodas, Eventos…"
            />
          </div>
          <div className={s.campo}>
            <label htmlFor="tr-porciones">Porciones (opcional)</label>
            <Input
              id="tr-porciones"
              value={porciones}
              onChange={(e) => setPorciones(e.target.value)}
              placeholder="Ej. 20–25 personas"
            />
          </div>
        </div>

        <div className={s.campo}>
          <span className={s.campoLabel}>Precio en la carta</span>
          <div className={s.seg} role="group" aria-label="Tipo de precio">
            {(
              [
                { k: 'DESDE', lbl: 'Desde Q…' },
                { k: 'FIJO', lbl: 'Precio fijo' },
                { k: 'COTIZAR', lbl: 'Cotizar' },
              ] as const
            ).map((op) => (
              <button
                key={op.k}
                type="button"
                className={s.segBtn}
                aria-pressed={tipoPrecio === op.k}
                onClick={() => setTipoPrecio(op.k)}
              >
                {op.lbl}
              </button>
            ))}
          </div>
          {tipoPrecio !== 'COTIZAR' && (
            <Input
              type="number"
              min="1"
              step="0.50"
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
              placeholder="Importe en quetzales (ej. 340)"
              className="mt-1 text-right font-semibold tabular-nums"
            />
          )}
        </div>

        <div className={s.fila2}>
          <div className={s.campo}>
            <label htmlFor="tr-ant">Anticipación propia (horas)</label>
            <Input
              id="tr-ant"
              type="number"
              min="2"
              max="720"
              value={anticipacionHoras}
              onChange={(e) => setAnticipacionHoras(e.target.value)}
              placeholder="Usa la general"
              className="tabular-nums"
            />
          </div>
          <div className={s.campo}>
            <label htmlFor="tr-desc">Descripción corta (opcional)</label>
            <Input
              id="tr-desc"
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Qué incluye o sabores"
            />
          </div>
        </div>

        {editando && (
          <List>
            <ListRow>
              <ListText
                title="Visible en la carta pública"
                desc="Apágalo para ocultarlo temporalmente sin borrarlo."
              />
              <Switch checked={visible} onCheckedChange={setVisible} />
            </ListRow>
          </List>
        )}

        {error && (
          <div className={s.avisoError} role="alert">
            {error}
          </div>
        )}

        {editando && (
          <ul className={s.opciones}>
            <li>
              <button
                type="button"
                className={`${s.opcion} ${s.opcionDanger}`}
                disabled={pendiente}
                onClick={borrar}
              >
                <Icon name="trash" size={17} />
                <span>Eliminar trabajo de la galería</span>
              </button>
            </li>
          </ul>
        )}
      </div>
    </HojaOperativa>
  );
}

function HojaAjustesEncargos({
  restaurantId,
  ajustes,
  tienePedidos,
  onClose,
  onSaved,
}: {
  restaurantId: string;
  ajustes: AjustesEncargos;
  tienePedidos: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [activo, setActivo] = useState(ajustes.activo);
  const [soloEncargo, setSoloEncargo] = useState(ajustes.soloEncargo);
  const [anticipacionHoras, setAnticipacionHoras] = useState(String(ajustes.anticipacionHoras));
  const [maxDias, setMaxDias] = useState(String(ajustes.maxDiasAdelante));
  const [cupoDiario, setCupoDiario] = useState(
    ajustes.cupoDiario != null ? String(ajustes.cupoDiario) : '',
  );
  const [fechasBloqueadas, setFechasBloqueadas] = useState<string[]>(ajustes.fechasBloqueadas);
  const [nuevaFechaBloq, setNuevaFechaBloq] = useState('');
  const [condicionHabitual, setCondicionHabitual] = useState(ajustes.condicionHabitual);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();

  function guardar() {
    setError(null);
    startTransition(async () => {
      const res = await guardarAjustesEncargos({
        restaurantId,
        activo,
        soloEncargo,
        anticipacionHoras: Number(anticipacionHoras) || 48,
        maxDiasAdelante: Number(maxDias) || 90,
        cupoDiario: cupoDiario.trim() ? Number(cupoDiario) : null,
        fechasBloqueadas,
        condicionHabitual,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onSaved();
    });
  }

  return (
    <HojaOperativa
      label="Reglas y visibilidad de encargos"
      title="Reglas de encargos"
      onClose={onClose}
      deslizarParaCerrar
      footer={
        <Button variant="primary" size="action" className="w-full" disabled={pendiente} onClick={guardar}>
          {pendiente ? 'Guardando…' : 'Guardar reglas'}
        </Button>
      }
    >
      <div className={s.hojaCuerpo}>
        <List>
          <ListRow>
            <ListText
              title="Mostrar «Por encargo» en la carta"
              desc="Enseña el selector y tu galería de trabajos realizados arriba del menú."
            />
            <Switch checked={activo} onCheckedChange={setActivo} />
          </ListRow>
          {activo && (
            <ListRow>
              <ListText
                title="Solo trabajamos bajo encargo"
                desc="Oculta «Para hoy» y abre tu carta directo en la galería."
              />
              <Switch checked={soloEncargo} onCheckedChange={setSoloEncargo} />
            </ListRow>
          )}
        </List>

        <div className={s.fila2}>
          <div className={s.campo}>
            <label htmlFor="aj-horas">Anticipación mínima (horas)</label>
            <Input
              id="aj-horas"
              type="number"
              min="2"
              max="720"
              value={anticipacionHoras}
              onChange={(e) => setAnticipacionHoras(e.target.value)}
              className="tabular-nums"
            />
          </div>
          <div className={s.campo}>
            <label htmlFor="aj-cupo">Cupo máximo por día</label>
            <Input
              id="aj-cupo"
              type="number"
              min="1"
              max="200"
              placeholder="Sin límite"
              value={cupoDiario}
              onChange={(e) => setCupoDiario(e.target.value)}
              className="tabular-nums"
            />
          </div>
        </div>

        <div className={s.campo}>
          <label htmlFor="aj-maxdias">Hasta cuántos días adelante se puede pedir</label>
          <Input
            id="aj-maxdias"
            type="number"
            min="7"
            max="365"
            value={maxDias}
            onChange={(e) => setMaxDias(e.target.value)}
            className="tabular-nums"
          />
        </div>

        {tienePedidos && (
          <>
            <div className={s.campo}>
              <label htmlFor="aj-cond">Condición habitual de anticipo</label>
              <Input
                id="aj-cond"
                value={condicionHabitual}
                onChange={(e) => setCondicionHabitual(e.target.value)}
              />
            </div>

            <div className={s.campo}>
              <label htmlFor="aj-bloq">Fechas bloqueadas (días llenos o descanso)</label>
              <div className="flex gap-2">
                <Input
                  id="aj-bloq"
                  type="date"
                  value={nuevaFechaBloq}
                  onChange={(e) => setNuevaFechaBloq(e.target.value)}
                  className="flex-1"
                />
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => {
                    if (nuevaFechaBloq && !fechasBloqueadas.includes(nuevaFechaBloq)) {
                      setFechasBloqueadas((prev) => [...prev, nuevaFechaBloq].sort());
                      setNuevaFechaBloq('');
                    }
                  }}
                >
                  Bloquear
                </Button>
              </div>
              {fechasBloqueadas.length > 0 && (
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {fechasBloqueadas.map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFechasBloqueadas((prev) => prev.filter((x) => x !== f))}
                      className={s.estadoTexto}
                    >
                      {formatearFechaEncargo(f).corta} ✕
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {error && (
          <div className={s.avisoError} role="alert">
            {error}
          </div>
        )}
      </div>
    </HojaOperativa>
  );
}
