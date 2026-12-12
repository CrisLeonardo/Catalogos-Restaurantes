'use client';

/* ============================================================
   ¿CÓMO TRABAJA TU EQUIPO? — Ajustes › Pedidos y cobro
   ------------------------------------------------------------
   Dos respuestas ya puestas (Directo, Por etapas) y, debajo, las
   preguntas una por una. Elegir una forma solo mueve los
   interruptores; nada se guarda hasta tocar Guardar, igual que el
   resto de la pantalla. Si alguien cambia una pregunta a mano, la
   forma pasa a «Personalizado» y lo dice.
   Maqueta: docs/diseno/MAQUETA_PEDIDOS_DOS_MODOS_2026-12-12.html
   ============================================================ */

import { List, ListRow, ListText } from '@/components/ui/list';
import { Section, SectionNote } from '@/components/ui/section';
import { Switch } from '@/components/ui/switch';
import { FORMAS, formaDeTrabajo, type AjustesDeFlujo } from '@/lib/pedido/forma-de-trabajo';

export interface FlujoPatch extends AjustesDeFlujo {
  autoConfirmMinutes: number;
  cocinaConPantalla: boolean;
}

const OPCIONES = [
  {
    id: 'directo' as const,
    titulo: 'Directo',
    texto: 'Tomas el pedido, cocina lo prepara y cobras. Sin pasos de en medio.',
    para: 'Fondas, cafeterías, mostrador',
  },
  {
    id: 'etapas' as const,
    titulo: 'Por etapas',
    texto: 'Cada avance queda registrado: aceptar, listo, servir, cobrar y limpiar.',
    para: 'Salón con meseros, varias estaciones',
  },
];

function Pregunta({ titulo, desc, valor, onCambio }: {
  titulo: string; desc: string; valor: boolean; onCambio: (v: boolean) => void;
}) {
  return (
    <ListRow>
      <ListText title={titulo} desc={desc} />
      <Switch checked={valor} onCheckedChange={onCambio} aria-label={titulo} />
    </ListRow>
  );
}

export function FormaDeTrabajoCtl({ valor, conMesas, onCambio }: {
  valor: FlujoPatch;
  conMesas: boolean;
  onCambio: (cambios: Partial<FlujoPatch>) => void;
}) {
  const forma = formaDeTrabajo(valor);

  return (
    <Section title="¿Cómo trabaja tu equipo?">
      <div role="radiogroup" aria-label="Forma de trabajar" className="grid gap-2 sm:grid-cols-2">
        {OPCIONES.map((o) => {
          const elegida = forma === o.id;
          return (
            <button
              key={o.id}
              type="button"
              role="radio"
              aria-checked={elegida}
              onClick={() => onCambio(FORMAS[o.id])}
              className="press grid min-h-11 grid-cols-[20px_1fr] gap-3 rounded-adm-xl border bg-adm-card px-4 py-3.5 text-left shadow-adm-sm transition-[border-color,background-color] duration-150"
              style={elegida ? {
                borderColor: 'var(--brand-accent-ink, var(--adm-accent-500))',
                background: 'color-mix(in oklab, var(--brand-accent-ink, var(--adm-accent-500)) 8%, var(--adm-card, transparent))',
              } : { borderColor: 'var(--u-hair-2)' }}
            >
              <span
                aria-hidden
                className="mt-0.5 size-5 rounded-full transition-[box-shadow] duration-150"
                style={{
                  boxShadow: elegida
                    ? 'inset 0 0 0 6px var(--brand-accent-ink, var(--adm-accent-500))'
                    : 'inset 0 0 0 1.5px var(--u-hair-2)',
                }}
              />
              <span className="min-w-0">
                <span className="block text-[15px] font-semibold" style={{ color: 'var(--u-text)' }}>{o.titulo}</span>
                <span className="mt-0.5 block text-[13px] leading-snug" style={{ color: 'var(--u-text-2)' }}>{o.texto}</span>
                <span className="mt-1.5 block text-[12px]" style={{ color: 'var(--u-text-3)' }}>{o.para}</span>
              </span>
            </button>
          );
        })}
      </div>
      <p className="mt-2 px-1 text-[12.5px] leading-snug" style={{ color: 'var(--u-text-3)' }} aria-live="polite">
        {forma === 'personalizado'
          ? 'Personalizado: tus respuestas de abajo no coinciden con ninguna de las dos. Funciona igual.'
          : 'Puedes ajustar cada respuesta abajo. No se pierde ningún pedido ni reporte al cambiar.'}
      </p>

      <List className="mt-3">
        <Pregunta
          titulo="Los pedidos en línea pasan solos a cocina"
          desc={valor.autoConfirmEnabled
            ? `Si nadie lo confirma en ${valor.autoConfirmMinutes} min, pasa a cocina. Los de mesa por QR siempre los confirmas tú.`
            : 'Alguien confirma cada pedido que entra.'}
          valor={valor.autoConfirmEnabled}
          onCambio={(v) => onCambio({ autoConfirmEnabled: v })}
        />
        {valor.autoConfirmEnabled && (
          <ListRow>
            <ListText title="Esperar antes de pasarlo" />
            <div className="flex shrink-0 items-center gap-2">
              <input
                type="number" inputMode="numeric" min={1} max={60}
                value={valor.autoConfirmMinutes}
                onChange={(e) => onCambio({ autoConfirmMinutes: Math.max(1, Math.min(60, parseInt(e.target.value, 10) || 1)) })}
                aria-label="Minutos antes de pasarlo a cocina"
                className="adm-field adm-field-auto adm-field-mono" style={{ width: 72, textAlign: 'center', padding: '8px 6px' }}
              />
              <span className="text-[13px] text-adm-text-3">min</span>
            </div>
          </ListRow>
        )}
        <Pregunta
          titulo="Hay una pantalla en la cocina"
          desc={valor.cocinaConPantalla
            ? 'Cocina ve los pedidos en su pantalla y marca cuando están listos.'
            : 'Cocina trabaja con la comanda impresa. La pestaña Cocina no aparece.'}
          valor={valor.cocinaConPantalla}
          onCambio={(v) => onCambio({ cocinaConPantalla: v })}
        />
        {valor.cocinaConPantalla && (
          <Pregunta
            titulo="Cocina solo ve lo ya confirmado"
            desc={valor.kdsConfirmFirst
              ? 'Los pedidos se aceptan en un solo sitio, en Pedidos.'
              : 'Cocina también ve y acepta los pedidos que acaban de entrar.'}
            valor={valor.kdsConfirmFirst}
            onCambio={(v) => onCambio({ kdsConfirmFirst: v })}
          />
        )}
        <Pregunta
          titulo="Quien prepara también entrega"
          desc={valor.entregaQuienPrepara
            ? 'De «En cocina» se pasa directo a entregarlo, sin marcar «Listo».'
            : 'Cocina marca «Listo» y otra persona lo lleva.'}
          valor={valor.entregaQuienPrepara}
          onCambio={(v) => onCambio({ entregaQuienPrepara: v })}
        />
        {conMesas && (
          <Pregunta
            titulo="Registrar la limpieza de la mesa"
            desc={valor.pasoLimpieza
              ? 'La mesa pagada queda «por limpiar» hasta que alguien confirma que está lista.'
              : 'La mesa pagada y entregada se libera de un toque.'}
            valor={valor.pasoLimpieza}
            onCambio={(v) => onCambio({ pasoLimpieza: v })}
          />
        )}
      </List>
      <SectionNote>
        Sin marcar «Listo», los tiempos de cocina solo cuentan los pedidos que
        sí se marcaron. Todo lo demás (caja, ventas y puntos) queda igual.
      </SectionNote>
    </Section>
  );
}
