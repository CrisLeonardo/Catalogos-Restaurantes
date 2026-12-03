'use client';

import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import AssetImage from '@/components/asset-image';
import { PRODUCT_ART_SIZES } from '@/lib/asset-image';
import { Icon } from '@/components/icons-carta';
import { useThemeConfig } from '@/lib/theme/context';
import { formatPriceCarta } from '@/lib/theme/resolve';
import { crearSolicitudEncargo } from '@/lib/actions/encargos';
import {
  calcularDiasEncargo,
  etiquetaAnticipacion,
  limpiarTelefonoWa,
  type DatosEncargosCarta,
  type TipoEntregaEncargo,
  type TrabajoGaleria,
} from '@/lib/encargos/fechas';
import styles from './encargos-carta.module.css';

export function EncargosModoSelector({
  vista,
  onChange,
}: {
  vista: 'hoy' | 'encargo';
  onChange: (v: 'hoy' | 'encargo') => void;
}) {
  return (
    <div className={styles.selectorWrap}>
      <div className={styles.selector} role="tablist" aria-label="Modo de compra">
        <button
          type="button"
          role="tab"
          aria-selected={vista === 'hoy'}
          className={styles.tabBtn}
          onClick={() => onChange('hoy')}
        >
          Para hoy
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={vista === 'encargo'}
          className={styles.tabBtn}
          onClick={() => onChange('encargo')}
        >
          Por encargo
        </button>
      </div>
    </div>
  );
}

type HojaActiva =
  | { tipo: 'trabajo'; trabajo: TrabajoGaleria }
  | { tipo: 'idea' }
  | null;

export default function EncargosGaleria({
  restaurantId,
  datos,
  ordersEnabled,
  deliveryEnabled,
  timezone = 'America/Guatemala',
  whatsappNumber = null,
  initialTrabajoId = null,
}: {
  restaurantId: string;
  datos: DatosEncargosCarta;
  ordersEnabled: boolean;
  deliveryEnabled: boolean;
  timezone?: string;
  whatsappNumber?: string | null;
  initialTrabajoId?: string | null;
}) {
  const config = useThemeConfig();
  const router = useRouter();
  const [ocasionActiva, setOcasionActiva] = useState<string>('TODO');
  const [hoja, setHoja] = useState<HojaActiva>(() => {
    if (initialTrabajoId) {
      const encontrado = datos.trabajos.find((t) => t.id === initialTrabajoId);
      if (encontrado) return { tipo: 'trabajo', trabajo: encontrado };
    }
    return null;
  });

  const ocasiones = useMemo(() => {
    const unicas = new Set<string>();
    for (const t of datos.trabajos) {
      if (t.ocasion.trim()) unicas.add(t.ocasion.trim());
    }
    return Array.from(unicas);
  }, [datos.trabajos]);

  const trabajosFiltrados = useMemo(() => {
    if (ocasionActiva === 'TODO') return datos.trabajos;
    return datos.trabajos.filter((t) => t.ocasion.trim() === ocasionActiva);
  }, [datos.trabajos, ocasionActiva]);

  const diasGenerales = useMemo(
    () =>
      calcularDiasEncargo({
        timezone,
        anticipacionHoras: datos.anticipacionHoras,
        maxDiasAdelante: datos.maxDiasAdelante,
        cupoDiario: datos.cupoDiario,
        fechasBloqueadas: datos.fechasBloqueadas,
        ocupacionPorFecha: datos.ocupacionPorFecha,
      }),
    [
      timezone,
      datos.anticipacionHoras,
      datos.maxDiasAdelante,
      datos.cupoDiario,
      datos.fechasBloqueadas,
      datos.ocupacionPorFecha,
    ],
  );

  const proximoLibre = useMemo(
    () => diasGenerales.find((d) => d.estado === 'disponible' || d.estado === 'pocos') ?? null,
    [diasGenerales],
  );

  function renderPrecio(t: TrabajoGaleria) {
    if (t.tipoPrecio === 'COTIZAR' || t.precio == null) {
      return <span className={styles.price}>Cotizar</span>;
    }
    const importe = formatPriceCarta(t.precio, config);
    if (t.tipoPrecio === 'DESDE') {
      return (
        <span className={styles.price}>
          <small>Desde</small>
          {importe}
        </span>
      );
    }
    return <span className={styles.price}>{importe}</span>;
  }

  return (
    <section className={styles.wrap} aria-label="Trabajos realizados y encargos">
      {ocasiones.length > 1 && (
        <div className={styles.chips} role="group" aria-label="Filtrar por ocasión">
          <button
            type="button"
            className={styles.chip}
            aria-pressed={ocasionActiva === 'TODO'}
            onClick={() => setOcasionActiva('TODO')}
          >
            Todo ({datos.trabajos.length})
          </button>
          {ocasiones.map((oc) => (
            <button
              key={oc}
              type="button"
              className={styles.chip}
              aria-pressed={ocasionActiva === oc}
              onClick={() => setOcasionActiva(oc)}
            >
              {oc}
            </button>
          ))}
        </div>
      )}

      <div className={styles.regla}>
        <span>
          <Icon name="clock" size={14} /> Mínimo {etiquetaAnticipacion(datos.anticipacionHoras)}
        </span>
        {ordersEnabled && proximoLibre && (
          <span>Próximo espacio: {proximoLibre.etiquetaCorta}</span>
        )}
      </div>

      {trabajosFiltrados.length > 0 && (
        <div className={styles.grid}>
          {trabajosFiltrados.map((t) => (
            <button
              key={t.id}
              type="button"
              className={styles.card}
              onClick={() => setHoja({ tipo: 'trabajo', trabajo: t })}
            >
              <div className={styles.media}>
                <AssetImage
                  src={t.imagenUrl}
                  alt={t.titulo}
                  fill
                  sizes={PRODUCT_ART_SIZES}
                  style={{ objectFit: 'cover' }}
                />
                {t.ocasion && <span className={styles.ocasionBadge}>{t.ocasion}</span>}
              </div>
              <div className={styles.body}>
                <b className={styles.title}>{t.titulo}</b>
                {(t.porciones || t.anticipacionHoras) && (
                  <span className={styles.meta}>
                    {[
                      t.porciones,
                      t.anticipacionHoras ? etiquetaAnticipacion(t.anticipacionHoras) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                )}
                <div className={styles.foot}>
                  {renderPrecio(t)}
                  <span className={styles.ctaMini}>
                    {ordersEnabled
                      ? t.tipoPrecio === 'COTIZAR'
                        ? 'Cotizar →'
                        : 'Encargar →'
                      : 'Ver →'}
                  </span>
                </div>
              </div>
            </button>
          ))}
        </div>
      )}

      {ordersEnabled && (
        <button
          type="button"
          className={styles.ideaBanner}
          onClick={() => setHoja({ tipo: 'idea' })}
        >
          <div>
            <b className={styles.ideaTitle}>¿Buscas un diseño que no está aquí?</b>
            <span className={styles.ideaSub}>
              Sube tu foto de referencia, elige fecha y personas y te enviamos cotización.
            </span>
          </div>
          <span className={styles.ideaBtn}>Cotizar idea</span>
        </button>
      )}

      {hoja && (
        <HojaSolicitudEncargo
          restaurantId={restaurantId}
          hoja={hoja}
          datos={datos}
          ordersEnabled={ordersEnabled}
          deliveryEnabled={deliveryEnabled}
          timezone={timezone}
          whatsappNumber={whatsappNumber}
          onClose={() => setHoja(null)}
          onCreated={(token) => {
            setHoja(null);
            router.push(`/encargo/${token}`);
          }}
        />
      )}
    </section>
  );
}

function HojaSolicitudEncargo({
  restaurantId,
  hoja,
  datos,
  ordersEnabled,
  deliveryEnabled,
  timezone,
  whatsappNumber,
  onClose,
  onCreated,
}: {
  restaurantId: string;
  hoja: NonNullable<HojaActiva>;
  datos: DatosEncargosCarta;
  ordersEnabled: boolean;
  deliveryEnabled: boolean;
  timezone: string;
  whatsappNumber: string | null;
  onClose: () => void;
  onCreated: (token: string) => void;
}) {
  const config = useThemeConfig();
  const trabajo = hoja.tipo === 'trabajo' ? hoja.trabajo : null;
  const anticipacionEfectiva = Math.max(
    datos.anticipacionHoras,
    trabajo?.anticipacionHoras ?? 0,
  );

  const dias = useMemo(
    () =>
      calcularDiasEncargo({
        timezone,
        anticipacionHoras: anticipacionEfectiva,
        maxDiasAdelante: datos.maxDiasAdelante,
        cupoDiario: datos.cupoDiario,
        fechasBloqueadas: datos.fechasBloqueadas,
        ocupacionPorFecha: datos.ocupacionPorFecha,
      }),
    [
      timezone,
      anticipacionEfectiva,
      datos.maxDiasAdelante,
      datos.cupoDiario,
      datos.fechasBloqueadas,
      datos.ocupacionPorFecha,
    ],
  );

  const primerLibre = useMemo(
    () => dias.find((d) => d.estado === 'disponible' || d.estado === 'pocos')?.fecha ?? '',
    [dias],
  );

  const [fecha, setFecha] = useState<string>(primerLibre);
  const [verMasFechas, setVerMasFechas] = useState(false);
  const [hora, setHora] = useState('4:00 p. m.');
  const [porciones, setPorciones] = useState(trabajo?.porciones ?? '');
  const [tituloIdea, setTituloIdea] = useState('');
  const [detalles, setDetalles] = useState('');
  const [fotosRef, setFotosRef] = useState<string[]>([]);
  const [subiendoFoto, setSubiendoFoto] = useState(false);
  const [nombre, setNombre] = useState('');
  const [telefono, setTelefono] = useState('');
  const [tipoEntrega, setTipoEntrega] = useState<TipoEntregaEncargo>('PICKUP');
  const [direccion, setDireccion] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pendiente, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  async function manejarSubidaReferencia(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (fotosRef.length >= 2) {
      setError('Puedes adjuntar hasta 2 fotos de referencia.');
      return;
    }
    setError(null);
    setSubiendoFoto(true);
    try {
      const form = new FormData();
      form.append('file', file);
      form.append('restaurantId', restaurantId);
      const res = await fetch('/api/encargos/referencia', { method: 'POST', body: form });
      const json = (await res.json()) as { ok?: boolean; url?: string; error?: string };
      if (!res.ok || !json.ok || !json.url) {
        setError(json.error || 'No se pudo subir la imagen.');
      } else {
        setFotosRef((prev) => [...prev, json.url!].slice(0, 2));
      }
    } catch {
      setError('Revisa tu conexión e intenta subir la foto otra vez.');
    } finally {
      setSubiendoFoto(false);
    }
  }

  function enviar() {
    setError(null);
    startTransition(async () => {
      const res = await crearSolicitudEncargo({
        restaurantId,
        origen: trabajo ? 'TRABAJO' : 'IDEA',
        trabajoId: trabajo?.id ?? null,
        tituloIdea: trabajo ? null : tituloIdea || 'Diseño personalizado',
        fechaEntrega: fecha,
        horaEntrega: hora,
        porciones,
        detallesCliente: detalles,
        fotosReferencia: fotosRef,
        clienteNombre: nombre,
        clienteTelefono: telefono,
        tipoEntrega,
        direccionEntrega: tipoEntrega === 'DELIVERY' ? direccion : null,
      });
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onCreated(res.token);
    });
  }

  // En plan Básico (sin pedidos en línea), la hoja funciona como ficha de vitrina limpia.
  if (!ordersEnabled && trabajo) {
    const waNum = limpiarTelefonoWa(whatsappNumber);
    const waHref = waNum
      ? `https://wa.me/${waNum}?text=${encodeURIComponent(`Hola, vi «${trabajo.titulo}» en su galería y quisiera consultar disponibilidad.`)}`
      : null;

    return (
      <div
        className={styles.backdrop}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="enc-sh-title">
          <div className={styles.sheetTop}>
            <h2 id="enc-sh-title">{trabajo.titulo}</h2>
            <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Cerrar">
              <Icon name="x" size={18} />
            </button>
          </div>
          <div className={styles.sheetBody}>
            <div style={{ position: 'relative', aspectRatio: '4 / 3.5', borderRadius: 16, overflow: 'hidden', background: 'var(--surface-2)' }}>
              <AssetImage src={trabajo.imagenUrl} alt={trabajo.titulo} fill sizes="(max-width: 520px) 100vw, 480px" style={{ objectFit: 'cover' }} />
            </div>
            {trabajo.descripcion && <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: 'var(--u-text-2)' }}>{trabajo.descripcion}</p>}
            <div className={styles.regla}>
              {trabajo.porciones && <span>{trabajo.porciones}</span>}
              <span>
                {trabajo.tipoPrecio === 'COTIZAR' || trabajo.precio == null
                  ? 'Precio a cotizar'
                  : trabajo.tipoPrecio === 'DESDE'
                    ? `Desde ${formatPriceCarta(trabajo.precio, config)}`
                    : formatPriceCarta(trabajo.precio, config)}
              </span>
            </div>
          </div>
          {waHref && (
            <div className={styles.sheetFoot}>
              <a href={waHref} target="_blank" rel="noopener noreferrer" className={styles.actionBtn} style={{ textDecoration: 'none' }}>
                <Icon name="whatsapp" size={18} /> Consultar por WhatsApp
              </a>
            </div>
          )}
        </div>
      </div>
    );
  }

  const diasMostrados = verMasFechas ? dias.slice(0, 18) : dias.slice(0, 6);

  return (
    <div
      className={styles.backdrop}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={styles.sheet} role="dialog" aria-modal="true" aria-labelledby="enc-sh-title">
        <div className={styles.sheetTop}>
          <h2 id="enc-sh-title">
            {trabajo
              ? trabajo.tipoPrecio === 'COTIZAR'
                ? 'Solicitar cotización'
                : 'Encargar uno como este'
              : 'Cotizar mi propia idea'}
          </h2>
          <button type="button" className={styles.closeBtn} onClick={onClose} aria-label="Cerrar">
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className={styles.sheetBody}>
          {trabajo ? (
            <div className={styles.previewRow}>
              <div className={styles.previewThumb}>
                <AssetImage src={trabajo.imagenUrl} alt={trabajo.titulo} fill sizes="64px" style={{ objectFit: 'cover' }} />
              </div>
              <div style={{ minWidth: 0 }}>
                <b style={{ display: 'block', fontSize: 14 }}>{trabajo.titulo}</b>
                <span style={{ fontSize: 12, color: 'var(--u-text-2)' }}>
                  {trabajo.tipoPrecio === 'COTIZAR' || trabajo.precio == null
                    ? 'Precio según diseño'
                    : trabajo.tipoPrecio === 'DESDE'
                      ? `Referencia: Desde ${formatPriceCarta(trabajo.precio, config)}`
                      : `Precio base: ${formatPriceCarta(trabajo.precio, config)}`}
                  {trabajo.porciones ? ` · ${trabajo.porciones}` : ''}
                </span>
              </div>
            </div>
          ) : (
            <>
              <div className={styles.field}>
                <label htmlFor="enc-idea-titulo">¿Qué celebración o producto tienes en mente?</label>
                <input
                  id="enc-idea-titulo"
                  className={styles.input}
                  placeholder="Ej. Pastel infantil temática espacial"
                  value={tituloIdea}
                  onChange={(e) => setTituloIdea(e.target.value)}
                />
              </div>

              <div className={styles.field}>
                <label>Fotos de referencia (opcional, máx. 2)</label>
                <div className={styles.uploadRow}>
                  {fotosRef.map((u, idx) => (
                    <div key={u} className={styles.refThumbWrap}>
                      <AssetImage src={u} alt={`Referencia ${idx + 1}`} fill sizes="64px" style={{ objectFit: 'cover' }} />
                      <button
                        type="button"
                        className={styles.refRemove}
                        aria-label="Quitar foto"
                        onClick={() => setFotosRef((prev) => prev.filter((x) => x !== u))}
                      >
                        ✕
                      </button>
                    </div>
                  ))}
                  {fotosRef.length < 2 && (
                    <>
                      <input
                        ref={fileRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        hidden
                        onChange={manejarSubidaReferencia}
                      />
                      <button
                        type="button"
                        className={styles.uploadBtn}
                        disabled={subiendoFoto}
                        onClick={() => fileRef.current?.click()}
                      >
                        <Icon name="upload" size={16} />
                        {subiendoFoto ? 'Subiendo…' : 'Subir referencia'}
                      </button>
                    </>
                  )}
                </div>
              </div>
            </>
          )}

          <div className={styles.field}>
            <label>1. ¿Para qué día lo necesitas?</label>
            <div className={styles.fechasScroller} role="group" aria-label="Fechas disponibles">
              {diasMostrados.map((d) => {
                const ocupado = d.estado === 'lleno' || d.estado === 'bloqueado';
                return (
                  <button
                    key={d.fecha}
                    type="button"
                    disabled={ocupado}
                    aria-pressed={fecha === d.fecha}
                    className={styles.diaBtn}
                    onClick={() => setFecha(d.fecha)}
                  >
                    <b>{d.etiquetaCorta}</b>
                    <small>
                      {d.estado === 'lleno'
                        ? 'Cupo lleno'
                        : d.estado === 'bloqueado'
                          ? 'No disponible'
                          : d.estado === 'pocos'
                            ? 'Último espacio'
                            : 'Disponible'}
                    </small>
                  </button>
                );
              })}
            </div>
            {dias.length > 6 && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setVerMasFechas((v) => !v)}
                  style={{ border: 0, background: 'none', padding: 0, fontSize: 12, fontWeight: 700, color: 'var(--brand-accent-ink, var(--brand-accent))', cursor: 'pointer' }}
                >
                  {verMasFechas ? 'Ver menos días' : 'Ver más fechas o elegir en calendario'}
                </button>
                <input
                  type="date"
                  aria-label="Elegir otra fecha"
                  min={dias[0]?.fecha}
                  max={dias[dias.length - 1]?.fecha}
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  style={{ borderRadius: 10, border: '1px solid var(--u-hair-2)', background: 'var(--surface-1)', color: 'var(--u-text)', padding: '4px 8px', fontSize: 12 }}
                />
              </div>
            )}
          </div>

          <div className={styles.row2}>
            <div className={styles.field}>
              <label htmlFor="enc-porciones">2. Porciones / cantidad</label>
              <input
                id="enc-porciones"
                className={styles.input}
                placeholder="Ej. 25 personas"
                value={porciones}
                onChange={(e) => setPorciones(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="enc-hora">Hora aproximada</label>
              <input
                id="enc-hora"
                className={styles.input}
                placeholder="Ej. 4:00 p. m."
                value={hora}
                onChange={(e) => setHora(e.target.value)}
              />
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor="enc-detalles">
              3. {trabajo ? 'Sabores, colores o dedicatoria' : 'Cuéntanos los detalles de tu idea'}
            </label>
            <textarea
              id="enc-detalles"
              className={styles.textarea}
              rows={2}
              placeholder={
                trabajo
                  ? 'Ej. Relleno de frutos rojos y texto «Feliz cumpleaños Ana»'
                  : 'Sabores preferidos, colores, temática o dedicatoria…'
              }
              value={detalles}
              onChange={(e) => setDetalles(e.target.value)}
            />
          </div>

          {deliveryEnabled && (
            <div className={styles.field}>
              <label>Entrega</label>
              <div className={styles.row2}>
                <button
                  type="button"
                  className={styles.diaBtn}
                  aria-pressed={tipoEntrega === 'PICKUP'}
                  onClick={() => setTipoEntrega('PICKUP')}
                >
                  <b>Para llevar</b>
                  <small>Pasar a recoger</small>
                </button>
                <button
                  type="button"
                  className={styles.diaBtn}
                  aria-pressed={tipoEntrega === 'DELIVERY'}
                  onClick={() => setTipoEntrega('DELIVERY')}
                >
                  <b>A domicilio</b>
                  <small>Enviar dirección</small>
                </button>
              </div>
              {tipoEntrega === 'DELIVERY' && (
                <input
                  className={styles.input}
                  style={{ marginTop: 8 }}
                  placeholder="Dirección completa y zona / referencias"
                  value={direccion}
                  onChange={(e) => setDireccion(e.target.value)}
                />
              )}
            </div>
          )}

          <div className={styles.row2}>
            <div className={styles.field}>
              <label htmlFor="enc-nombre">Tu nombre</label>
              <input
                id="enc-nombre"
                className={styles.input}
                placeholder="Ej. María López"
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="enc-tel">Tu WhatsApp</label>
              <input
                id="enc-tel"
                className={styles.input}
                type="tel"
                placeholder="Ej. 5512 8890"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
              />
            </div>
          </div>

          {error && <p className={styles.errMsg} role="alert">{error}</p>}
        </div>

        <div className={styles.sheetFoot}>
          <button
            type="button"
            className={styles.actionBtn}
            disabled={pendiente || subiendoFoto || !fecha}
            onClick={enviar}
          >
            {pendiente
              ? 'Enviando solicitud…'
              : `Enviar solicitud a ${config.brandName || 'la tienda'}`}
          </button>
        </div>
      </div>
    </div>
  );
}
