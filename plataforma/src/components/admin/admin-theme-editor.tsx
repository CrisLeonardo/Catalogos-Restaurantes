'use client';

/* Editor de personalización para el dueño del restaurante.
   Tabs bien organizadas, paletas de color, controles orientados al negocio.
   No incluye: plantillas, CSS propio, pedidos/moneda (esos van en /admin/perfil). */

import { useEffect, useMemo, useRef, useState, useTransition, type ReactNode } from 'react';
import { List, ListRow, ListText } from '@/components/ui/list';
import { Section as UiSection, SectionNote } from '@/components/ui/section';
import { Switch } from '@/components/ui/switch';
import { Icon } from '@/components/icons';
import ImageUpload from '@/components/admin/image-upload';
import { useThemePreviewChannel } from '@/components/super/preview-pane';
import Recomendados from '@/components/admin/personalizar/recomendados';
import { VistaRapida, type PlatoMuestra } from '@/components/admin/personalizar/muestra';
import { nombreDelDiseno, type SenalesDeCarta } from '@/lib/theme/recomendaciones';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { useRouter } from 'next/navigation';
import TemplateGallery from '@/components/admin/template-gallery';
import OwnerTemplates from '@/components/admin/owner-templates';
import { saveAdminRestaurantTheme, volverAlDisenoAnterior, type RestaurantThemeTemplate } from '@/lib/actions/restaurant';
import { cerrarYArchivarEdicion, listarEdiciones, quitarEdicion, type EdicionDelPanel } from '@/lib/actions/vitrina';
import { fontsForRole, SHADOW_OPTIONS, type ThemeConfig, type ThemeContent } from '@/lib/theme/defaults';
import { isLight } from '@/lib/theme/resolve';
import { applyTemplateToConfig, BUILTIN_TEMPLATES, structureOfConfig, type BuiltinTemplate } from '@/lib/theme/templates';
import { useLeaveGuard } from '@/components/admin/save-bar';

/* ── Contraste WCAG (asistente de legibilidad) ─────────────
   El dueño no sabe de ratios: si elige colores que no se leen,
   se lo decimos en su idioma y le damos un botón para arreglarlo. */
function relLum(hex: string): number {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return 1;
  const chan = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * chan((n >> 16) & 255) + 0.7152 * chan((n >> 8) & 255) + 0.0722 * chan(n & 255);
}
function contrast(a: string, b: string): number {
  const la = relLum(a), lb = relLum(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/* ── Paletas de color prediseñadas ───────────────────────── */
const PALETTES: { name: string; colorBg: string; colorBg2: string; colorText: string; colorAccent: string; onAccent: string; scheme: ThemeConfig['scheme'] }[] = [
  { name: 'Carbón',    colorBg: '#0b0b0c', colorBg2: '#141416', colorText: '#F5F3EF', colorAccent: '#D97757', onAccent: '#0b0b0c', scheme: 'dark' },
  { name: 'Medianoche',colorBg: '#0d0e1a', colorBg2: '#12142a', colorText: '#e8e6ff', colorAccent: '#7c6af5', onAccent: '#fff',    scheme: 'dark' },
  { name: 'Bosque',    colorBg: '#0a120e', colorBg2: '#121f16', colorText: '#d8ede1', colorAccent: '#3dba72', onAccent: '#0a120e', scheme: 'dark' },
  { name: 'Vino',      colorBg: '#120812', colorBg2: '#1e0e1e', colorText: '#f0dff0', colorAccent: '#c44fb8', onAccent: '#fff',    scheme: 'dark' },
  { name: 'Miel',      colorBg: '#fdf8f0', colorBg2: '#f4ece0', colorText: '#1a1208', colorAccent: '#c47b28', onAccent: '#fff',    scheme: 'light' },
  { name: 'Nieve',     colorBg: '#f8fafc', colorBg2: '#eef2f8', colorText: '#0f172a', colorAccent: '#2563eb', onAccent: '#fff',    scheme: 'light' },
  { name: 'Oliva',     colorBg: '#f5f4ed', colorBg2: '#e8e7da', colorText: '#1a1a0d', colorAccent: '#5c6b00', onAccent: '#fff',    scheme: 'light' },
  { name: 'Rojo fuego',colorBg: '#120405', colorBg2: '#1e080a', colorText: '#fde8e8', colorAccent: '#e53e3e', onAccent: '#fff',    scheme: 'dark' },
];

/* ── Tipos ────────────────────────────────────────────────── */
interface Props {
  restaurantId: string;
  config: ThemeConfig;
  content: ThemeContent;
  customCss: string;
  ownerTemplates: RestaurantThemeTemplate[];
  /** La carta de verdad para las recomendaciones y la vista rápida (ficha 2.7). */
  carta: { senales: SenalesDeCarta; platos: PlatoMuestra[] };
  /** Hay un diseño anterior guardado (migración 185). */
  hayAnterior: boolean;
}

/* ── Las cinco pestañas ──────────────────────────────────────
   Eran SIETE (Plantillas · Identidad · Visual · Portada · Catálogo ·
   Tipografía · Textos), 708 px de fila en un teléfono de 347. Y estaban
   ordenadas por parecido técnico, no por el orden en que se toman las
   decisiones: «Visual» (fondo, vidrio, grano, marca de agua) salía TERCERA,
   antes que decidir siquiera cómo se recorre la carta.

   Ahora van en el orden real: de qué parto → quién soy → cómo se ve mi
   carta → qué dice → los remates. «Avanzado» junta lo que antes eran
   «Visual» y «Tipografía»: fondo, vidrio, esquinas y familias tipográficas.
   No se perdió ni un control; bajaron un nivel, igual que hicimos con los
   35 destinos del menú lateral. */
type Tab = 'diseno' | 'marca' | 'menu' | 'textos' | 'avanzado';
const TABS: { key: Tab; label: string; icon: string }[] = [
  { key: 'diseno',   label: 'Diseño',   icon: 'grid'    },
  { key: 'marca',    label: 'Marca',    icon: 'sparkle' },
  { key: 'menu',     label: 'Menú',     icon: 'phone'   },
  { key: 'textos',   label: 'Textos',   icon: 'list'    },
  { key: 'avanzado', label: 'Avanzado', icon: 'image'   },
];

/* ── Componente principal ─────────────────────────────────── */
export default function AdminThemeEditor({ restaurantId, config: initialConfig, content: initialContent, customCss: initialCss, ownerTemplates: initialOwnerTemplates, carta, hayAnterior }: Props) {
  const router = useRouter();
  /* Ficha 2.7: el catálogo completo y las plantillas propias van un nivel
     más adentro; al publicar se puede volver al diseño anterior. */
  const [verTodos, setVerTodos] = useState(false);
  const [nombrando, setNombrando] = useState(false);
  const [anterior, setAnterior] = useState(hayAnterior);
  const [publicado, setPublicado] = useState<string | null>(null);
  const [volviendo, startVolver] = useTransition();
  const [config, setConfig] = useState<ThemeConfig>(initialConfig);
  const [content, setContent] = useState<ThemeContent>(initialContent);
  const [ownerTemplates, setOwnerTemplates] = useState<RestaurantThemeTemplate[]>(initialOwnerTemplates);
  // El CSS a medida (lo escribe solo Leogin) vive en estado porque aplicar una
  // plantilla lo RESETEA: ese CSS se inyecta al final del documento y le gana
  // a las variables de cualquier plantilla — con un CSS hecho para el look
  // anterior, la plantilla salía como mezcla ilegible (fondo/texto viejos +
  // tarjetas del esquema nuevo) tanto en la vista previa como al publicar.
  const [customCss, setCustomCss] = useState(initialCss);
  const [tab, setTab] = useState<Tab>('diseno');
  const [isPending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [appliedTpl, setAppliedTpl] = useState<string | null>(null);
  // ¿Este restaurante tenía CSS a medida y el dueño lo quitó al aplicar una
  // plantilla? El server action solo permite al dueño LIMPIARLO (nunca
  // escribir CSS arbitrario), por eso viaja como flag y no como texto.
  const cssWasReset = initialCss.trim() !== '' && customCss === '';

  const setC = <K extends keyof ThemeConfig>(k: K, v: ThemeConfig[K]) => setConfig((p) => ({ ...p, [k]: v }));
  const setT = (section: keyof ThemeContent, key: string, v: string) =>
    setContent((p) => ({ ...p, [section]: { ...p[section], [key]: v } }));

  const previewState = useMemo(() => ({ config, content, customCss }), [config, content, customCss]);
  useThemePreviewChannel(restaurantId, previewState);

  /* Las siete pestañas no caben en un teléfono (708 px de pestañas en 347 px
     de fila), así que la fila se desplaza. Sin esto se podía estar en
     "Textos" con su pestaña fuera de cuadro. Igual que en section-tabs.tsx:
     solo se toca el scroll HORIZONTAL de la fila, nunca el de la página. */
  const tabsRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = tabsRef.current;
    if (!box || box.scrollWidth <= box.clientWidth) return;
    const active = box.querySelector<HTMLElement>('[data-active="1"]');
    if (!active) return;
    box.scrollLeft = active.offsetLeft - (box.clientWidth - active.offsetWidth) / 2;
  }, [tab]);

  /* ¿Hay algo sin publicar? Se compara contra la foto con la que abrió la
     pantalla, no con una bandera que se enciende al primer toque: quien mueve
     un color y lo devuelve a su sitio no dejó nada pendiente. */
  const dirty = useMemo(
    () =>
      JSON.stringify(config) !== JSON.stringify(initialConfig) ||
      JSON.stringify(content) !== JSON.stringify(initialContent) ||
      customCss !== initialCss,
    [config, content, customCss, initialConfig, initialContent, initialCss],
  );

  const leaveDialog = useLeaveGuard(dirty && !isPending);

  function save() {
    setMsg(null);
    start(async () => {
      const res = await saveAdminRestaurantTheme({ restaurantId, config, content, customCss, resetCustomCss: cssWasReset });
      if (res.error) { setMsg(`Error: ${res.error}`); return; }
      setMsg('Publicado');
      // Ya no hay nada «aplicado sin guardar»: la tarjeta pasa a «El tuyo hoy».
      setAppliedTpl(null);
      router.refresh();
      if (res.hayAnterior) {
        setAnterior(true);
        const d = nombreDelDiseno(config);
        setPublicado(d.colores ? `${d.estructura} · ${d.colores}` : d.estructura);
      }
    });
  }

  function volver() {
    startVolver(async () => {
      const res = await volverAlDisenoAnterior(restaurantId);
      if ('error' in res) { setMsg(`Error: ${res.error}`); return; }
      setConfig(res.config);
      setAppliedTpl(null);
      setPublicado(null);
      setMsg('Volviste al diseño anterior');
      router.refresh();
    });
  }

  function applyBuiltinTemplate(tpl: BuiltinTemplate) {
    setConfig((prev) => applyTemplateToConfig(prev, tpl));
    // El CSS a medida se desactiva: pisa las variables de la plantilla y
    // producía la mezcla ilegible (ver comentario en el estado customCss).
    setCustomCss('');
    setAppliedTpl(tpl.id);
    setMsg(null);
  }

  function applyPalette(p: typeof PALETTES[0]) {
    setConfig((prev) => ({
      ...prev,
      colorBg: p.colorBg,
      colorBg2: p.colorBg2,
      colorText: p.colorText,
      colorAccent: p.colorAccent,
      onAccent: p.onAccent,
      scheme: p.scheme,
    }));
  }

  return (
    <div className="theme-editor-layout">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 0, minWidth: 0 }}>

        {/* ── Pestañas ──
            Usan `.admin-tabs`, el MISMO control segmentado que la barra de
            sección del panel, en vez del que este editor se dibujaba aparte:
            siete botones de 35 px que envolvían a tres filas en el teléfono y
            que en activo se pintaban con el negro del texto, un contraste que
            no aparece en ninguna otra pantalla del panel. */}
        <div ref={tabsRef} className="admin-tabs adm-tabs-wide" data-tour-step="personalizar-tabs" role="tablist" style={{ marginBottom: 16 }}>
          {TABS.map(({ key, label, icon }) => {
            const on = tab === key;
            return (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(key)}
                className="admin-tab press"
                data-active={on ? '1' : '0'}
              >
                <Icon name={icon} size={14} />
                <span>{label}</span>
              </button>
            );
          })}
        </div>

        {/* ── Tab: Diseño (punto de partida: estructura × paleta) ── */}
        {/* Recién publicado: qué quedó y cómo volver (ficha 2.7). */}
        {publicado && anterior && (
          <div role="status" className="mb-3.5 flex flex-wrap items-center gap-2.5 rounded-adm-lg px-4 py-3"
            style={{ background: 'var(--c-ok-bg)', border: '1px solid var(--c-ok-line)', color: 'var(--c-ok)' }}>
            <Icon name="checkCircle" size={16} />
            <span className="flex-1 text-[14px] font-semibold">Publicado: «{publicado}». Tu logo, tus textos y tus pedidos no cambiaron.</span>
            <button type="button" onClick={volver} disabled={volviendo} className="press min-h-10 text-[14px] font-semibold underline underline-offset-2"
              style={{ color: 'var(--c-ok)', background: 'none', border: 'none', cursor: 'pointer' }}>
              {volviendo ? 'Volviendo…' : 'Volver al anterior'}
            </button>
          </div>
        )}

        {/* ── Tab: Diseño ──
            Ficha 2.7: arriba, tres diseños recomendados para ESTA carta con
            sus platillos de verdad; el catálogo de 208 combinaciones queda un
            nivel más adentro, intacto. */}
        {tab === 'diseno' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <Recomendados
              senales={carta.senales}
              platos={carta.platos}
              nombre={config.brandName}
              logo={config.logoUrl}
              config={config}
              appliedId={appliedTpl}
              onApply={applyBuiltinTemplate}
              acciones={
                <DropdownMenu>
                  <DropdownMenuTrigger className="press grid size-11 shrink-0 place-items-center rounded-adm-lg border border-adm-border-2 bg-adm-card text-adm-text" aria-label="Más opciones de diseño" title="Más opciones">
                    <Icon name="more" size={18} />
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="min-w-[240px] [&_[data-slot=dropdown-menu-item]]:min-h-11">
                    <DropdownMenuItem onClick={() => { setNombrando(true); setVerTodos(false); }}>
                      <Icon name="plus" size={16} /> Guardar este diseño como plantilla
                    </DropdownMenuItem>
                    {anterior && (
                      <DropdownMenuItem onClick={volver} disabled={volviendo}>
                        <Icon name="undo" size={16} /> Volver al diseño anterior
                      </DropdownMenuItem>
                    )}
                  </DropdownMenuContent>
                </DropdownMenu>
              }
            />
            {appliedTpl && (
              <div role="status" className="flex items-start gap-2.5 rounded-adm-lg px-4 py-3"
                style={{ background: 'var(--c-ok-bg)', border: '1px solid var(--c-ok-line)' }}>
                <span style={{ color: 'var(--c-ok)', flexShrink: 0, marginTop: 1 }}><Icon name="checkCircle" size={16} /></span>
                <span className="text-[13px] leading-relaxed text-adm-text-2">
                  Aplicado. Revísalo en «Así queda» y toca <strong>Guardar</strong> para publicarlo.
                  {cssWasReset && <> Este sitio tenía un diseño a medida que pisaba los colores; se quita al guardar.</>}
                </span>
              </div>
            )}

            {(ownerTemplates.length > 0 || nombrando) && (
              <OwnerTemplates
                restaurantId={restaurantId}
                currentConfig={config}
                templates={ownerTemplates}
                onTemplatesChange={setOwnerTemplates}
                onApply={applyBuiltinTemplate}
                appliedId={appliedTpl}
                nombrarAlAbrir={nombrando}
                onCancelar={() => setNombrando(false)}
              />
            )}

            <button type="button" onClick={() => setVerTodos((v) => !v)} aria-expanded={verTodos}
              className="press flex min-h-12 w-full items-center gap-3 rounded-adm-lg border border-adm-border bg-adm-card px-4 text-left shadow-adm-xs">
              <Icon name="grid" size={16} />
              <span className="flex-1 text-[14px] font-semibold text-adm-text">
                {verTodos ? 'Ocultar el catálogo completo' : `Ver todos los diseños (${BUILTIN_TEMPLATES.length})`}
              </span>
              <Icon name="chevronDown" size={16} style={{ transform: verTodos ? 'rotate(180deg)' : undefined, transition: 'transform 150ms' }} />
            </button>
            {verTodos && (
              <TemplateGallery onApply={applyBuiltinTemplate} appliedId={appliedTpl} initialStructure={structureOfConfig(initialConfig)} brandName={config.brandName} />
            )}
          </div>
        )}

        {tab === 'marca' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Section title="Logos e imágenes">
              <Field label="Logo principal (portada y encabezado)">
                <ImageUpload restaurantId={restaurantId} currentUrl={config.logoUrl} folder="logo" bgColor={config.colorBg} onUpload={(u) => setC('logoUrl', u)} />
              </Field>
              <Field label="Ícono de app instalada (PWA)">
                <ImageUpload restaurantId={restaurantId} currentUrl={config.pwaIconUrl} folder="pwa-icon" mode="icon" bgColor={config.colorBg} onUpload={(u) => setC('pwaIconUrl', u)} />
                <Note>
                  Aparece en la pantalla de inicio cuando el cliente instala la app. Se adapta automáticamente al color de fondo del tema.
                </Note>
              </Field>
              <Field label="Marca de agua (watermark de fondo)">
                <ImageUpload restaurantId={restaurantId} currentUrl={config.markUrl} folder="mark" bgColor={config.colorBg} onUpload={(u) => setC('markUrl', u)} />
                <Note>
                  Ícono pequeño que rota en el fondo cuando activas el watermark. Si no se sube, usa el logo.
                </Note>
              </Field>
            </Section>

            <Section title="Información de marca">
              <TextCtl label="Nombre de marca" value={config.brandName} onChange={(v) => setC('brandName', v)} />
              <TextCtl label="Lema" value={config.tagline} onChange={(v) => setC('tagline', v)} placeholder="Sabor que enamora…" />
              <TextCtl label="Zona / ubicación" value={config.zone} onChange={(v) => setC('zone', v)} placeholder="Zona 1, Centro…" />
            </Section>

            <Section title="Colores de marca">
              <Note>
                Paletas listas para aplicar de un toque — siempre puedes ajustar los colores individualmente después.
              </Note>
              {/* Paletas */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                {PALETTES.map((p) => (
                  <button
                    key={p.name}
                    type="button"
                    onClick={() => applyPalette(p)}
                    title={`Aplicar paleta "${p.name}"`}
                    className="press"
                    style={{
                      display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 5,
                      border: '1.5px solid var(--u-hair-2)', borderRadius: 'var(--radius-md)', padding: '8px 10px',
                      background: 'color-mix(in srgb, var(--u-text) 4%, transparent)', cursor: 'pointer', minWidth: 68,
                    }}
                  >
                    <div style={{ display: 'flex', gap: 3 }}>
                      <span style={{ width: 16, height: 16, borderRadius: 4, background: p.colorBg, border: '1px solid color-mix(in srgb, var(--u-text) 10%, transparent)' }} />
                      <span style={{ width: 16, height: 16, borderRadius: 4, background: p.colorAccent }} />
                      <span style={{ width: 16, height: 16, borderRadius: 4, background: p.colorText, border: '1px solid rgba(0,0,0,0.1)' }} />
                    </div>
                    <span style={{ fontSize: 11, color: 'var(--u-text-3)', fontWeight: 600 }}>{p.name}</span>
                  </button>
                ))}
              </div>

              <div style={{ height: 1, background: 'var(--u-hair)', margin: '4px 0' }} />

              <ColorCtl label="Color de fondo" value={config.colorBg} onChange={(v) => setC('colorBg', v)} />
              <ColorCtl label="Fondo 2 (gradientes)" value={config.colorBg2} onChange={(v) => setC('colorBg2', v)} />
              <ColorCtl label="Color de texto" value={config.colorText} onChange={(v) => setC('colorText', v)} />
              <ColorCtl label="Color de acento / marca" value={config.colorAccent} onChange={(v) => setC('colorAccent', v)} />
              <ColorCtl label="Texto sobre acento" value={config.onAccent} onChange={(v) => setC('onAccent', v)} />
              <Segmented
                label="Modo de color"
                value={config.scheme}
                options={[['dark', 'Oscuro'], ['light', 'Claro']]}
                onChange={(v) => setC('scheme', v as ThemeConfig['scheme'])}
              />

              {/* Asistente de legibilidad: avisa combinaciones ilegibles y las
                  arregla con un toque, sin cambiar nada por sorpresa. */}
              {contrast(config.colorText, config.colorBg) < 4.5 && (
                <ContrastHint
                  text="El color de texto casi no se distingue del fondo — el menú costará leerse."
                  actionLabel="Corregir texto"
                  onFix={() => setC('colorText', isLight(config.colorBg) ? '#15130f' : '#F5F3EF')}
                />
              )}
              {contrast(config.onAccent, config.colorAccent) < 3 && (
                <ContrastHint
                  text="El texto sobre el acento no es legible (botones y badges de marca)."
                  actionLabel="Corregir contraste"
                  onFix={() => setC('onAccent', isLight(config.colorAccent) ? '#15130f' : '#ffffff')}
                />
              )}
              {isLight(config.colorBg) !== (config.scheme === 'light') && (
                <ContrastHint
                  text={isLight(config.colorBg)
                    ? 'Tu fondo es claro pero el modo de color está en "Oscuro": las tarjetas y sombras se verán lavadas.'
                    : 'Tu fondo es oscuro pero el modo de color está en "Claro": las tarjetas y sombras se verán sucias.'}
                  actionLabel={`Cambiar a ${isLight(config.colorBg) ? 'Claro' : 'Oscuro'}`}
                  onFix={() => setC('scheme', isLight(config.colorBg) ? 'light' : 'dark')}
                />
              )}
            </Section>
          </div>
        )}

        {/* ── Tab: Avanzado · fondo, vidrio y forma ── */}
        {tab === 'avanzado' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Section title="Fondo del sitio">
              <Segmented
                label="Tipo de fondo"
                value={config.backgroundType}
                options={[['asphalt', 'Asphalt (textura)'], ['solid', 'Sólido'], ['gradient', 'Gradiente'], ['image', 'Imagen']]}
                onChange={(v) => setC('backgroundType', v as ThemeConfig['backgroundType'])}
              />
              {config.backgroundType === 'image' && (
                <Field label="Imagen de fondo">
                  <ImageUpload restaurantId={restaurantId} currentUrl={config.backgroundImage} folder="bg" onUpload={(u) => setC('backgroundImage', u)} />
                </Field>
              )}
              {config.backgroundType === 'image' && (
                <Slider label="Oscuridad del velo sobre la imagen" value={config.bgOverlayOpacity} min={0} max={1} step={0.05} onChange={(v) => setC('bgOverlayOpacity', v)} />
              )}
              {config.backgroundType === 'gradient' && (
                <TextCtl
                  label="CSS del gradiente"
                  value={config.backgroundGradient ?? ''}
                  onChange={(v) => setC('backgroundGradient', v || null)}
                  placeholder="linear-gradient(160deg, #111, #333)"
                />
              )}
              <Toggle label="Luz ambiental (efecto glow)" value={config.ambientGlow} onChange={(v) => setC('ambientGlow', v)} />
              <Toggle label="Grano / textura" value={config.grain} onChange={(v) => setC('grain', v)} />
              {config.grain && (
                <Segmented
                  label="Estilo del grano"
                  value={config.grainStyle}
                  options={[['fino', 'Fino (concreto)'], ['grueso', 'Grueso (asfalto/parrilla)'], ['papel', 'Papel (fibra cálida)']]}
                  onChange={(v) => setC('grainStyle', v as ThemeConfig['grainStyle'])}
                />
              )}
              <Toggle label="Marca de agua girando" value={config.watermark} onChange={(v) => setC('watermark', v)} />
              {config.watermark && (
                <>
                  <Slider label="Opacidad de la marca de agua" value={config.watermarkOpacity} min={0.01} max={0.15} step={0.01} onChange={(v) => setC('watermarkOpacity', v)} />
                  <Slider label="Tamaño de la marca de agua" value={config.watermarkSize} min={40} max={120} step={5} onChange={(v) => setC('watermarkSize', v)} />
                </>
              )}
            </Section>

            <Section title="Estilo de tarjetas (glass)">
              <Note>
                Las tarjetas de platillo, el carrito y los modales usan este estilo de cristal.
              </Note>
              <Segmented
                label="Estilo"
                value={config.glassIntensity}
                options={[['translucido', 'Translúcido'], ['esmerilado', 'Esmerilado'], ['solido', 'Denso']]}
                onChange={(v) => setC('glassIntensity', v as ThemeConfig['glassIntensity'])}
              />
              <Slider label="Cantidad de glass" value={config.glassAmount ?? 100} min={0} max={100} step={1} onChange={(v) => setC('glassAmount', v)} />
              <Note>
                100 % = efecto completo · 0 % = sólido puro (sin blur ni transparencia)
              </Note>
              <Slider label="Redondeo de esquinas" value={config.cornerRadius} min={0.4} max={1.8} step={0.1} onChange={(v) => setC('cornerRadius', v)} />
              <Toggle label="Brillo que sigue al cursor" value={config.sheen} onChange={(v) => setC('sheen', v)} />
              <Toggle label="Animaciones del menú" value={config.animations} onChange={(v) => setC('animations', v)} />
            </Section>
          </div>
        )}

        {/* ── Tab: Portada ── */}
        {/* ── Tab: Menú · la portada y la carta, en el orden en que se ven ── */}
        {tab === 'menu' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Section title="Portada del menú">
              <Note>
                La portada es lo primero que ve el cliente al abrir el menú QR.
              </Note>
              <Segmented
                label="Estilo de portada"
                value={config.portadaVariant}
                options={[
                  ['spotlight', 'Spotlight'], ['poster', 'Poster'], ['stack', 'Stack'],
                  ['fullbleed', 'Foto a sangre'], ['vitrina', 'Vitrina'], ['ticket', 'Comanda'],
                  ['directo', 'Directo al menú'], ['none', 'Sin portada'],
                ]}
                onChange={(v) => setC('portadaVariant', v as ThemeConfig['portadaVariant'])}
              />
              <Note>
                {PORTADA_HINT[config.portadaVariant] ?? ''}
              </Note>
              {config.portadaVariant !== 'none' && config.portadaVariant !== 'directo' && config.portadaVariant !== 'vitrina' && (
                <>
                  <Toggle label="Portada a pantalla completa" value={config.portadaCompleta === true} onChange={(v) => setC('portadaCompleta', v)} />
                  <Note>
                    {config.portadaCompleta
                      ? 'El enlace general abre en esta portada; el QR de la mesa entra directo a la carta.'
                      : 'Apagado, la carta abre con una franja con tu logo y tu nombre, y la comida se ve de inmediato. Es lo que más vende.'}
                  </Note>
                </>
              )}
              {config.portadaVariant !== 'none' && (
                <>
                  <Toggle label="Mostrar logo" value={config.portadaShowLogo} onChange={(v) => setC('portadaShowLogo', v)} />
                  <Toggle label="Mostrar badge 'Abierto / Cerrado'" value={config.portadaShowBadge} onChange={(v) => setC('portadaShowBadge', v)} />
                  <Toggle label="Punto de estado (indicador en vivo)" value={config.portadaShowStatus} onChange={(v) => setC('portadaShowStatus', v)} />
                </>
              )}
              <Segmented
                label="Estilo del botón 'Ver el menú'"
                value={config.ctaStyle}
                options={[['white', 'Blanco'], ['accent', 'Color de acento'], ['outline', 'Contorno']]}
                onChange={(v) => setC('ctaStyle', v as ThemeConfig['ctaStyle'])}
              />
            </Section>

          </div>
        )}

        {tab === 'menu' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Section title="Estructura del menú">
              <Note>
                Esto no toca los colores: cambia cómo está <em>armado</em> el menú. Es lo que
                hace que tu carta no se parezca a la del restaurante de al lado.
              </Note>

              <Segmented
                label="Cómo se recorre la carta"
                value={config.catalogNav}
                options={[['chips', 'Píldoras'], ['secciones', 'Secciones'], ['acordeon', 'Acordeón'], ['portadas', 'Portadas']]}
                onChange={(v) => setC('catalogNav', v as ThemeConfig['catalogNav'])}
              />
              <Note>
                {NAV_HINT[config.catalogNav] ?? ''}
              </Note>

              <Segmented
                label="Forma de cada platillo"
                value={config.cardStyle}
                options={[['tarjeta', 'Tarjeta'], ['fila', 'Fila'], ['texto', 'Texto'], ['mosaico', 'Mosaico'], ['carrusel', 'Carrusel'], ['pieza', 'Pieza grande']]}
                onChange={(v) => setC('cardStyle', v as ThemeConfig['cardStyle'])}
              />
              <Note>
                {CARD_HINT[config.cardStyle] ?? ''}
              </Note>

              <Segmented
                label="Ancho de la página"
                value={config.layoutWidth}
                options={[['movil', 'Columna de móvil'], ['ancho', 'Ancho'], ['revista', 'Revista']]}
                onChange={(v) => setC('layoutWidth', v as ThemeConfig['layoutWidth'])}
              />
              <Note>
                Cuando compartes el menú por link se abre también en tablet y computadora.
                «Columna de móvil» lo deja en 460 px siempre; las otras dos aprovechan la
                pantalla en vez de dejar dos franjas vacías a los lados.
              </Note>

              {/* Las columnas solo mandan en la columna de móvil: en lienzos anchos
                  se reparten por ancho disponible o cada tarjeta saldría enorme. */}
              {(config.cardStyle === 'tarjeta' || config.cardStyle === 'mosaico') && config.layoutWidth === 'movil' && (
                <Segmented
                  label="Columnas"
                  value={String(config.catalogColumns)}
                  options={[['2', '2 columnas'], ['3', '3 columnas']]}
                  onChange={(v) => setC('catalogColumns', Number(v) as 2 | 3)}
                />
              )}

              {config.cardStyle === 'texto' ? (
                <Note>
                  La forma «Texto» no muestra ninguna imagen, así que el arte de platillos no
                  aplica aquí.
                </Note>
              ) : (
                <Segmented
                  label="Arte de platillos"
                  value={config.productArt}
                  options={[['auto', 'Auto (foto o patrón)'], ['pattern', 'Solo patrón'], ['photo', 'Solo foto']]}
                  onChange={(v) => setC('productArt', v as ThemeConfig['productArt'])}
                />
              )}
            </Section>

            <Section title="Elementos visibles">
              <Toggle label="Buscador de platillos" value={config.showSearch} onChange={(v) => setC('showSearch', v)} />
              <Toggle label="Íconos de categoría" value={config.showCategoryIcons} onChange={(v) => setC('showCategoryIcons', v)} />
              <Toggle label="Etiquetas (Picante, Nuevo, Veggie…)" value={config.showTags} onChange={(v) => setC('showTags', v)} />
              <Toggle label="Favoritos como tarjeta destacada" value={config.featuredFavorites} onChange={(v) => setC('featuredFavorites', v)} />
              <Note>
                Los platillos con etiqueta «Favorito» o «Destacado» guían al cliente hacia tus platillos
                estrella: en grande y a todo lo ancho (máximo 3) o, si tu carta se navega con botones de
                categoría, en una sección «Favoritos» al inicio de «Todo» (de 2 a 4).
              </Note>
              <Toggle label="Sugerir acompañamientos («Acompáñalo con…»)" value={config.suggestPairings} onChange={(v) => setC('suggestPairings', v)} />
              <Note>
                Al abrir un platillo y en el carrito se ofrece una bebida, un acompañamiento o un postre de
                tu carta, según el nombre de tus categorías (Bebidas, Café, Extras, Postres…). Solo lo que
                está disponible y se agrega de un toque.
              </Note>
            </Section>

            <Section title="Cinta y lanzamientos">
              <Note>
                Para vender como una tienda de lanzamientos: una cinta de anuncios que corre arriba del
                menú, ediciones con cuenta regresiva y el aviso de que quedan pocas. Todo es opcional y
                funciona con cualquier estructura; luce más con «Vitrina».
              </Note>
              <TextCtl
                label="Cinta de anuncios"
                value={content.vitrina.ticker}
                placeholder="Pedidos hasta las 18:00 · Envíos a zona 10 y 14 · Recoge sin costo"
                onChange={(v) => setT('vitrina', 'ticker', v)}
              />
              <Note>Separa las frases con «·». Déjala vacía para no mostrar la cinta.</Note>

              <Toggle label="Modo lanzamiento (drop)" value={config.launchMode} onChange={(v) => setC('launchMode', v)} />
              <Note>
                Para quien vende por ediciones: la portada Vitrina anuncia la edición con su cuenta
                regresiva y cada platillo lleva su número (Nº 01 / 06). Apágalo si vendes todos los días.
              </Note>
              {config.launchMode && (
                <>
                  <TextCtl label="Nombre de la edición" value={content.vitrina.launchTitle} placeholder="Drop 007" onChange={(v) => setT('vitrina', 'launchTitle', v)} />
                  <TextCtl label="Línea de arriba" value={content.vitrina.launchKicker} placeholder="Edición limitada · 18 oct" onChange={(v) => setT('vitrina', 'launchKicker', v)} />
                  <Row label="Abre el" stacked>
                    <input
                      type="datetime-local"
                      value={aHoraLocal(config.launchOpensAt)}
                      onChange={(e) => setC('launchOpensAt', aInstante(e.target.value))}
                      className="adm-field"
                    />
                  </Row>
                  <Row label="Cierra el" stacked>
                    <input
                      type="datetime-local"
                      value={aHoraLocal(config.launchEndsAt)}
                      onChange={(e) => setC('launchEndsAt', aInstante(e.target.value))}
                      className="adm-field"
                    />
                  </Row>
                  <Note>
                    Antes de abrir, el menú enseña la edición con «Abre en…» y no deja pedir. Al cerrar ya
                    no se aceptan pedidos en línea (en caja sí puedes cobrar) y la edición pasa sola al
                    archivo en unos minutos. Deja una fecha vacía si no la necesitas.
                  </Note>
                  <TextCtl label="Texto cuando ya cerró" value={content.vitrina.launchClosed} onChange={(v) => setT('vitrina', 'launchClosed', v)} />

                  <TextCtl label="Próxima edición (opcional)" value={content.vitrina.nextTitle} placeholder="Drop 008" onChange={(v) => setT('vitrina', 'nextTitle', v)} />
                  {content.vitrina.nextTitle.trim() && (
                    <TextCtl label="Cuándo sale" value={content.vitrina.nextDate} placeholder="Viernes 25 oct · 12:00" onChange={(v) => setT('vitrina', 'nextDate', v)} />
                  )}
                  <Note>
                    La próxima se anuncia al final del menú con «Avísame por WhatsApp»: el cliente te escribe
                    con el mensaje listo y tú le avisas cuando salga.
                  </Note>

                  <EdicionesArchivadas
                    restaurantId={restaurantId}
                    onCerrada={(cierre) => setC('launchEndsAt', cierre)}
                  />
                </>
              )}

              <Toggle label="Avisar cuando quedan pocas" value={config.showStockLeft} onChange={(v) => setC('showStockLeft', v)} />
              {config.showStockLeft && (
                <Slider
                  label={`Avisar desde ${config.stockLeftBelow} ${config.stockLeftBelow === 1 ? 'unidad' : 'unidades'}`}
                  value={config.stockLeftBelow}
                  min={1}
                  max={50}
                  step={1}
                  onChange={(v) => setC('stockLeftBelow', v)}
                />
              )}
              <Note>
                Muestra «¡Solo quedan 4!» en los platillos con cupo o inventario. El cliente solo ve el
                número cuando ya quedan pocas; tu inventario completo no sale del panel.
              </Note>
            </Section>

            <Section title="Textos del menú">
              <TextCtl label="Título del menú" value={content.catalog.heading} onChange={(v) => setT('catalog', 'heading', v)} />
              <TextCtl label="Placeholder del buscador" value={content.catalog.searchPlaceholder} onChange={(v) => setT('catalog', 'searchPlaceholder', v)} />
              <TextCtl label="Etiqueta 'Todos'" value={content.catalog.allLabel} onChange={(v) => setT('catalog', 'allLabel', v)} />
              <TextCtl label="Mensaje cuando no hay resultados" value={content.catalog.empty} onChange={(v) => setT('catalog', 'empty', v)} />
            </Section>

            <Section title="Etiquetas de platillo">
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <TextCtl label="Picante" value={content.tags.hot} onChange={(v) => setT('tags', 'hot', v)} />
                <TextCtl label="Nuevo" value={content.tags.new} onChange={(v) => setT('tags', 'new', v)} />
                <TextCtl label="Favorito" value={content.tags.fav} onChange={(v) => setT('tags', 'fav', v)} />
                <TextCtl label="Veggie" value={content.tags.veg} onChange={(v) => setT('tags', 'veg', v)} />
              </div>
            </Section>

            <Section title="Pago del pedido">
              <Segmented
                label="Color del estado activo (tabs / opciones)"
                value={config.checkoutActiveColor}
                options={[['text', 'Blanco / texto'], ['accent', 'Acento']]}
                onChange={(v) => setC('checkoutActiveColor', v as ThemeConfig['checkoutActiveColor'])}
              />
              <Toggle label="Glass en opciones de pago (efectivo / tarjeta)" value={config.checkoutPayGlass !== false} onChange={(v) => setC('checkoutPayGlass', v)} />
              <Toggle label="Glass en los campos del formulario" value={config.checkoutFormGlass} onChange={(v) => setC('checkoutFormGlass', v)} />
              <Segmented
                label="Sombra de texto (legibilidad)"
                value={config.checkoutTextShadow ?? 'soft'}
                options={SHADOW_OPTIONS}
                onChange={(v) => setC('checkoutTextShadow', v as ThemeConfig['checkoutTextShadow'])}
              />
              <Note>
                La sombra hace que el texto resalte sobre fondos vivos o con imagen. El glass distingue las opciones de pago con cualquier paleta.
              </Note>
            </Section>
          </div>
        )}

        {/* ── Tab: Fuentes ── */}
        {tab === 'avanzado' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <Section title="Tipografía">
              <Note>
                Las fuentes se cargan desde Google Fonts. Úsalas para dar personalidad a tu menú.
              </Note>
              <FontCtl label="Titulares y encabezados" role="display" value={config.fontDisplay} onChange={(v) => setC('fontDisplay', v)} />
              <FontCtl label="Kickers y etiquetas grandes" role="poster" value={config.fontPoster} onChange={(v) => setC('fontPoster', v)} />
              <FontCtl label="Texto del cuerpo" role="body" value={config.fontBody} onChange={(v) => setC('fontBody', v)} />
              <FontCtl label="Cursivas y texto literario" role="serif" value={config.fontSerif} onChange={(v) => setC('fontSerif', v)} />
              <FontCtl label="Precios y números" role="mono" value={config.fontMono} onChange={(v) => setC('fontMono', v)} />
              <Slider label="Escala de texto global" value={config.fontScale} min={0.85} max={1.25} step={0.05} onChange={(v) => setC('fontScale', v)} />
            </Section>
          </div>
        )}

        {/* ── Tab: Textos ── */}
        {tab === 'textos' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <SectionNote className="px-1">
              Personaliza cada texto que ve el cliente. Deja en blanco para usar el texto por defecto.
            </SectionNote>

            {([
              ['portada', 'Portada', [
                ['title', 'Título (vacío = nombre del restaurante)'],
                ['subtitle', 'Subtítulo (vacío = el lema)'],
                ['cta', 'Texto del botón'],
                ['badgeOpen', 'Etiqueta «Abierto»'],
                ['badgeClosed', 'Etiqueta «Cerrado»'],
              ]],
              ['product', 'Platillo', [
                ['add', 'Botón "Agregar"'],
                ['soldOut', 'Agotado'],
                ['chooseOne', 'Opción obligatoria'],
                ['optional', 'Opción opcional'],
              ]],
              ['cart', 'Carrito', [
                ['title', 'Título del carrito'],
                ['empty', 'Carrito vacío'],
                ['subtotal', 'Subtotal'],
                ['shipping', 'Envío'],
                ['free', 'Gratis'],
                ['total', 'Total'],
                ['checkout', 'Botón «Continuar con el pedido»'],
                ['barCta', 'Barra flotante'],
              ]],
              ['checkout', 'Al pagar', [
                ['title', 'Título'],
                ['typeLabel', 'Tipo de pedido'],
                ['delivery', 'A domicilio'],
                ['pickup', 'Para llevar'],
                ['name', 'Campo nombre'],
                ['namePh', 'Placeholder nombre'],
                ['phone', 'Campo teléfono'],
                ['phonePh', 'Placeholder teléfono'],
                ['address', 'Campo dirección'],
                ['addressPh', 'Placeholder dirección'],
                ['notes', 'Campo notas'],
                ['notesPh', 'Placeholder notas'],
                ['payLabel', 'Forma de pago'],
                ['payCash', 'Pago en efectivo'],
                ['payCashSub', 'Sub-texto efectivo'],
                ['confirm', 'Botón confirmar'],
                ['closedTitle', 'Cerrado: título'],
                ['closedMsg', 'Cerrado: mensaje'],
                ['pausedTitle', 'En pausa: título'],
                ['pausedMsg', 'En pausa: mensaje'],
              ]],
              ['confirmation', 'Confirmación', [
                ['title', 'Título'],
                ['orderNo', 'Número de pedido'],
                ['payment', 'Forma de pago'],
                ['track', 'Botón seguimiento'],
                ['again', 'Hacer otro pedido'],
              ]],
              ['tracking', 'Seguimiento', [
                ['title', 'Título'],
                ['subtitle', 'Subtítulo'],
                ['statusNew', 'Estado: recibido'],
                ['statusPrep', 'Estado: en preparación'],
                ['statusReady', 'Estado: listo'],
                ['statusReadyPickup', 'Estado: listo para recoger'],
                ['statusTransit', 'Estado: en camino'],
                ['statusDelivered', 'Estado: entregado'],
                ['statusCancel', 'Estado: cancelado'],
                ['back', 'Volver al menú'],
              ]],
            ] as [keyof ThemeContent, string, [string, string][]][]).map(([section, label, fields]) => (
              <Section key={section} title={label}>
                {fields.map(([key, fieldLabel]) => (
                  <TextCtl
                    key={key}
                    label={fieldLabel}
                    value={(content[section] as Record<string, string>)[key] ?? ''}
                    onChange={(v) => setT(section, key, v)}
                  />
                ))}
              </Section>
            ))}
          </div>
        )}

        {/* (La apariencia del panel admin ya no se edita aquí: el panel usa 2
            temas fijos claro/oscuro que se alternan desde la barra superior.) */}

        {/* ── Guardar ──
            `.adm-savebar`, la misma barra que usan las demás pantallas de
            ajustes, en vez de un velo en degradado propio. Y solo aparece si
            hay algo sin publicar: un "Guardar cambios" permanente no dice
            nada, y en esta pantalla —donde todo se ve en vivo en la vista
            previa— la pregunta real es justamente "¿esto ya está publicado?". */}
        {leaveDialog}
        {/* Sin cambios pendientes, el hueco de abajo lo ocupa «Ver cómo
            queda»; con cambios, la barra de guardar (que trae su «Ver»). */}
        {!(dirty || isPending || msg) && (
          <a href="#vista-previa" className="preview-jump press">
            <Icon name="eye" size={15} /> Ver cómo queda
          </a>
        )}
        {(dirty || isPending || msg) && (
          <div className="adm-savebar" style={{ marginTop: 14 }}>
            <span
              className="flex-1 text-[13px]"
              style={{ color: msg?.startsWith('Error') ? 'var(--c-danger)' : msg ? 'var(--c-ok)' : 'var(--u-text-3)' }}
            >
              {msg ?? (isPending ? 'Publicando…' : 'Cambios sin publicar')}
            </span>
            <a
              href={`/preview/${restaurantId}`}
              target="_blank"
              rel="noopener noreferrer"
              className="press adm-desk-only"
              style={{ fontSize: 13, fontWeight: 600, color: 'var(--u-text-2)', textDecoration: 'none', padding: '11px 16px', borderRadius: 'var(--radius-full)', border: '1px solid var(--u-hair-2)' }}
            >
              Ver sitio ↗
            </a>
            {/* En el teléfono «Ver sitio ↗» no cabe: este «Ver» baja a la
                vista previa de la misma página. */}
            <a
              href="#vista-previa"
              className="press preview-jump-inline"
              style={{ fontSize: 13, fontWeight: 600, color: 'var(--u-text-2)', textDecoration: 'none', padding: '11px 14px', borderRadius: 'var(--radius-full)', border: '1px solid var(--u-hair-2)' }}
            >
              Ver
            </a>
            <button
              onClick={save}
              disabled={isPending}
              className="press btn-accent"
              data-tour-step="personalizar-guardar"
              style={{ padding: '12px 24px', borderRadius: 'var(--radius-full)', fontWeight: 700, fontSize: 14, border: 'none', cursor: isPending ? 'not-allowed' : 'pointer', opacity: isPending ? 0.7 : 1, flexShrink: 0 }}
            >
              {isPending ? 'Guardando…' : 'Guardar'}
            </button>
          </div>
        )}
      </div>

      {/* ── Así queda ──
          Ficha 2.7: la vista rápida está siempre encendida (portada, un
          platillo y el carrito con la carta real) y no carga la carta
          entera. La interactiva se abre en otra pestaña y recibe los
          cambios sin guardar por el mismo canal de siempre. */}
      <aside className="preview-pane" id="vista-previa">
        <span className="adm-label">Así queda</span>
        <VistaRapida config={config} platos={carta.platos} nombre={content.portada?.title || config.brandName}
          lema={content.portada?.subtitle || config.tagline} logo={config.logoUrl} />
        <a href={`/preview/${restaurantId}`} target="_blank" rel="noopener noreferrer"
          className="press flex min-h-12 items-center justify-center gap-2 rounded-adm-lg border border-adm-border-2 bg-adm-card text-[14px] font-semibold text-adm-text no-underline">
          Probar como cliente <Icon name="arrowUpRight" size={15} />
        </a>
      </aside>
    </div>
  );
}

/* ── Controles reutilizables ─────────────────────────────── */

/* Panel colapsable: reduce el ruido visual del editor. El estado (abierto/
   cerrado) se recuerda por título en localStorage para que cada quien deje
   abierto solo lo que usa. */
/* Ayudas de los ejes de estructura. "Acordeón" o "mosaico" no le dicen nada a
   un dueño de restaurante leyendo solo la etiqueta de un botón, y estas tres
   decisiones son las que más cambian el menú — conviene que se elijan sabiendo
   qué se está eligiendo, no probando a ver qué sale. */
const NAV_HINT: Record<string, string> = {
  chips: 'Píldoras arriba que filtran una categoría a la vez. Es la vista de siempre.',
  secciones: 'Toda la carta de corrido, una sección por categoría, con un índice que se queda pegado arriba.',
  acordeon: 'Categorías plegadas: se abre una a la vez. Para cartas con muchísimos platillos.',
  portadas: 'El menú arranca eligiendo sección en tarjetas grandes, como una app de comida.',
};

const CARD_HINT: Record<string, string> = {
  tarjeta: 'Rejilla de tarjetas con la imagen arriba.',
  fila: 'Una fila por platillo, con miniatura a la izquierda.',
  texto: 'Carta impresa: sin imágenes, nombre y precio unidos por una línea de puntos.',
  mosaico: 'Tarjetas de alturas desiguales que encajan como una revista.',
  carrusel: 'Cada categoría es una fila que se desliza de lado.',
  pieza: 'Un platillo por pantalla: foto enorme, nombre de cartel y un botón grande. Para vender con la pura vista.',
};

const PORTADA_HINT: Record<string, string> = {
  spotlight: 'Logo y nombre centrados, con un halo detrás.',
  poster: 'El nombre enorme alineado a la izquierda, como un cartel.',
  stack: 'Logo arriba y tres tarjetas con lo que te distingue.',
  fullbleed: 'Tu imagen de fondo a pantalla completa con el nombre encima (súbela en «Fondo»).',
  vitrina: 'Foto a pantalla completa con tu nombre a tamaño de cartel. Si no subes imagen de fondo, usa la de tu platillo favorito.',
  ticket: 'Una comanda de papel, con bordes dentados y letra de máquina.',
  directo: 'Solo un encabezado pequeño: el menú empieza de inmediato, sin pantalla de bienvenida.',
  none: 'Sin ninguna cabecera: el menú arranca en seco.',
};

/* ════════════════════════════════════════════════════════════
   PIEZAS DEL EDITOR
   ------------------------------------------------------------
   Antes esta pantalla se dibujaba sus propios Section, Field, Toggle,
   Segmented y Slider: quintos primos de los del panel, parecidos pero
   nunca iguales. Y su `Section` era un ACORDEON con memoria en
   localStorage — el mismo patron que se saco de Ajustes el 22 de agosto,
   por el mismo motivo: un ajuste plegado es un ajuste que no existe.

   Ahora todo sale de `components/ui`. Un grupo = <Section> + <List>, y
   cada control es una FILA de esa lista: etiqueta a la izquierda, control
   a la derecha. Los controles que no caben al lado de su etiqueta (una
   fila de pildoras, un deslizador, un campo de texto) se apilan debajo,
   pero siguen siendo una fila de la misma lista.
   ════════════════════════════════════════════════════════════ */

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <UiSection title={title}>
      <List>{children}</List>
    </UiSection>
  );
}

/** La letra pequena que explica un grupo. No es un control, asi que no se
    pinta como una fila con divisoria: va dentro de la lista pero callada. */
function Note({ children }: { children: ReactNode }) {
  return (
    <div className="px-4 py-3 text-[12px] leading-snug text-adm-text-3">{children}</div>
  );
}

/** Fila de control. `stacked` la parte en dos alturas cuando el control es
    ancho (pildoras, deslizador, campo de texto): la etiqueta arriba y el
    control debajo, sin salirse de la lista. */
function Row({
  label, hint, children, stacked = false,
}: {
  label?: string;
  hint?: string;
  children: ReactNode;
  stacked?: boolean;
}) {
  if (stacked) {
    return (
      <ListRow className="flex-col items-stretch gap-2">
        {label && (
          <div className="text-[14px] font-medium text-adm-text">{label}</div>
        )}
        {hint && <div className="-mt-1 text-[12px] leading-snug text-adm-text-3">{hint}</div>}
        {children}
      </ListRow>
    );
  }
  return (
    <ListRow>
      <ListText title={label} desc={hint} />
      {children}
    </ListRow>
  );
}

/** Aviso de legibilidad con arreglo de un toque (asistente de contraste). */
function ContrastHint({ text, actionLabel, onFix }: { text: string; actionLabel: string; onFix: () => void }) {
  return (
    <div
      role="alert"
      style={{
        display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px',
        borderRadius: 'var(--radius-md)',
        background: 'color-mix(in srgb, var(--c-warn, #fbbf24) 10%, transparent)',
        border: '1px solid color-mix(in srgb, var(--c-warn, #fbbf24) 35%, transparent)',
      }}
    >
      <span style={{ color: 'var(--c-warn)', flexShrink: 0, display: 'grid', placeItems: 'center' }}>
        <Icon name="alertCircle" size={16} />
      </span>
      <span style={{ flex: 1, fontSize: 12, color: 'var(--u-text-2)', lineHeight: 1.45 }}>{text}</span>
      <button
        type="button"
        onClick={onFix}
        className="press"
        style={{
          flexShrink: 0, padding: '7px 12px', borderRadius: 'var(--radius-full)', border: 'none', cursor: 'pointer',
          background: 'var(--u-text)', color: 'var(--admin-content-bg-solid, var(--brand-bg))',
          fontSize: 11, fontWeight: 700, whiteSpace: 'nowrap',
        }}
      >
        {actionLabel}
      </button>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return <Row label={label} stacked>{children}</Row>;
}

/* El select nativo (con `.adm-field`) sigue el esquema efectivo del
   contenido del panel (--admin-content-scheme): así el popup del sistema no
   sale blanco en un panel oscuro ni negro en un panel claro. */
const selectStyle: React.CSSProperties = {
  background: 'var(--admin-content-bg-solid, #1a1a1a)',
  colorScheme: 'var(--admin-content-scheme, dark)' as React.CSSProperties['colorScheme'],
};

const optionStyle: React.CSSProperties = {
  background: 'var(--admin-content-bg-solid, #1a1a1a)',
  color: 'var(--u-text, #e5e5e5)',
};

/* Las fechas del lanzamiento se guardan como instante ISO (con zona), pero
   el campo `datetime-local` habla en la hora del aparato del dueño, que es
   la del restaurante. Estas dos traducen de ida y de vuelta. */
function aHoraLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dos = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}T${dos(d.getHours())}:${dos(d.getMinutes())}`;
}
function aInstante(local: string): string | null {
  if (!local) return null;
  const d = new Date(local);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** Archivo de ediciones: lo que ya cerró, con lo vendido, y el botón para
    cerrar la edición viva ahora mismo (migración 141). */
function EdicionesArchivadas({ restaurantId, onCerrada }: { restaurantId: string; onCerrada: (cierre: string) => void }) {
  const [ediciones, setEdiciones] = useState<EdicionDelPanel[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmar, setConfirmar] = useState(false);
  const [pending, startTransition] = useTransition();

  const cargar = () => {
    listarEdiciones(restaurantId).then((r) => {
      if (r.error) setError(r.error);
      else setEdiciones(r.ediciones ?? []);
    });
  };
  useEffect(cargar, [restaurantId]);

  const cerrar = () => startTransition(async () => {
    setError(null);
    const r = await cerrarYArchivarEdicion(restaurantId);
    setConfirmar(false);
    if (r.error) { setError(r.error); return; }
    if (r.closesAt) onCerrada(r.closesAt);
    cargar();
  });

  const quitar = (id: string) => startTransition(async () => {
    const r = await quitarEdicion(restaurantId, id);
    if (r.error) setError(r.error);
    cargar();
  });

  return (
    <>
      <Row label="Archivo de ediciones" hint="Lo que ya cerró. En el menú sale al final, en gris, con cuánto duró." stacked>
        {ediciones === null && !error && <span className="text-[13px] text-adm-text-3">Cargando…</span>}
        {ediciones?.length === 0 && <span className="text-[13px] text-adm-text-3">Todavía no hay ediciones cerradas.</span>}
        {ediciones && ediciones.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {ediciones.map((e) => (
              <div key={e.id} style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <strong>{e.title}</strong>
                  <span className="text-adm-text-3"> · {new Date(e.closesAt).toLocaleDateString('es-GT', { day: 'numeric', month: 'short' })} · {e.vendidas} vendidas{e.soldOutAt ? ' · agotada' : ''}</span>
                </span>
                <button type="button" className="press adm-btn-ghost" disabled={pending} onClick={() => quitar(e.id)} style={{ fontSize: 12, padding: '6px 10px', borderRadius: 999, border: '1px solid var(--adm-border-2, var(--u-hair))', background: 'transparent', color: 'inherit', cursor: 'pointer' }}>
                  Quitar
                </button>
              </div>
            ))}
          </div>
        )}
        {error && <span role="alert" className="text-[13px]" style={{ color: 'var(--c-danger, #dc2626)' }}>{error}</span>}
      </Row>
      <Row label="Cerrar la edición ahora" hint="Deja de aceptar pedidos en línea y la guarda en el archivo. No necesita «Guardar»." stacked>
        {confirmar ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="press" disabled={pending} onClick={cerrar} style={{ padding: '9px 14px', borderRadius: 999, border: 0, background: 'var(--c-danger, #dc2626)', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
              {pending ? 'Cerrando…' : 'Sí, cerrar y archivar'}
            </button>
            <button type="button" className="press" disabled={pending} onClick={() => setConfirmar(false)} style={{ padding: '9px 14px', borderRadius: 999, border: '1px solid var(--adm-border-2, var(--u-hair))', background: 'transparent', color: 'inherit', cursor: 'pointer' }}>
              Cancelar
            </button>
          </div>
        ) : (
          <button type="button" className="press" onClick={() => setConfirmar(true)} style={{ alignSelf: 'flex-start', padding: '9px 14px', borderRadius: 999, border: '1px solid var(--adm-border-2, var(--u-hair))', background: 'transparent', color: 'inherit', fontWeight: 700, cursor: 'pointer' }}>
            Cerrar y archivar ahora
          </button>
        )}
      </Row>
    </>
  );
}

function TextCtl({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <Row label={label} stacked>
      <input type="text" value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} className="adm-field" />
    </Row>
  );
}

function ColorCtl({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <ListRow>
      <input
        type="color"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={label}
        style={{ width: 34, height: 34, borderRadius: 'var(--radius-sm)', border: 'none', cursor: 'pointer', padding: 2, flexShrink: 0, background: 'transparent' }}
      />
      <ListText title={label} />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label={`${label} en hexadecimal`}
        className="adm-field" style={{ width: 96, fontFamily: 'var(--ui-font-mono)', fontSize: 12, padding: '7px 9px' }}
      />
    </ListRow>
  );
}

/* El interruptor de aqui era un <button> con dos <span> dentro: sin <input>
   real, sin estado anunciado y sin soporte de teclado propio. `Switch` (Base
   UI) es el mismo que usa el resto del panel. */
function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Row label={label}>
      <Switch checked={value} onCheckedChange={onChange} />
    </Row>
  );
}

/* `role="radiogroup"`: eran botones sueltos, asi que una lectura asistida
   leia siete botones sin decir que son alternativas de la MISMA decision ni
   cual esta elegida. */
function Segmented({ label, hint, value, options, onChange }: { label: string; hint?: string; value: string; options: [string, string][]; onChange: (v: string) => void }) {
  return (
    <Row label={label} hint={hint} stacked>
      <div role="radiogroup" aria-label={label} style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
        {options.map(([val, lbl]) => {
          const on = value === val;
          return (
            <button
              key={val}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(val)}
              className="press"
              style={{ padding: '9px 14px', minHeight: 38, borderRadius: 'var(--radius-full)', fontSize: 13, fontWeight: 600, cursor: 'pointer', border: `1px solid ${on ? 'transparent' : 'var(--adm-border)'}`, background: on ? 'var(--adm-accent-fill)' : 'transparent', color: on ? 'var(--c-on-solid)' : 'var(--u-text-2)', transition: 'all 150ms' }}
            >
              {lbl}
            </button>
          );
        })}
      </div>
    </Row>
  );
}

function Slider({ label, value, min, max, step, onChange }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void }) {
  return (
    <ListRow className="flex-col items-stretch gap-2">
      <div className="flex items-center gap-3">
        <div className="flex-1 text-[14px] font-medium text-adm-text">{label}</div>
        {/* El valor en la mono con cifras tabulares: al arrastrar, el numero
            no baila de ancho. Es la regla del panel para todas las cifras. */}
        <span className="t-mono text-[13px] text-adm-text-2">
          {value % 1 === 0 ? value : value.toFixed(2)}
        </span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        aria-label={label}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ width: '100%', accentColor: 'var(--adm-accent-500)' }}
      />
    </ListRow>
  );
}

function FontCtl({ label, role, value, onChange }: { label: string; role: 'display' | 'poster' | 'body' | 'serif' | 'mono'; value: string; onChange: (v: string) => void }) {
  const opts = fontsForRole(role);
  const has = opts.some((o) => o.family === value);
  return (
    <Row label={label}>
      <select value={value} onChange={(e) => onChange(e.target.value)} aria-label={label} className="adm-field adm-field-auto" style={{ ...selectStyle, maxWidth: 190 }}>
        {!has && <option value={value} style={optionStyle}>{value}</option>}
        {opts.map((o) => <option key={o.family} value={o.family} style={optionStyle}>{o.label}</option>)}
      </select>
    </Row>
  );
}
