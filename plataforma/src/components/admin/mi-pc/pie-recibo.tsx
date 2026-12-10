'use client';

/* Interruptor del pie de Atrae clientes en el recibo de caja (plan
   2026-12-07, fase 3). Sale solo si Lealtad está encendida: sin puntos no
   hay nada que poner en el pie. */

import { useState, useTransition } from 'react';
import { List, ListRow, ListText } from '@/components/ui/list';
import { Section, SectionNote } from '@/components/ui/section';
import { Switch } from '@/components/ui/switch';
import { setPieRecibo } from '@/lib/actions/loyalty';

export default function PieReciboAjuste({ restaurantId, encendido, ejemplo }: {
  restaurantId: string;
  encendido: boolean;
  /** La meta del pie con el premio real («Con 100 puntos: horchata gratis»); null sin premio activo. */
  ejemplo: string | null;
}) {
  const [on, setOn] = useState(encendido);
  const [error, setError] = useState<string | null>(null);
  const [guardando, guardar] = useTransition();

  return (
    <Section title="Recibo de caja">
      <List>
        <ListRow>
          <ListText
            title="Invitar a pedir en línea"
            desc={ejemplo
              ? `Al pie del recibo, con tu QR: cuántos puntos habría ganado pidiendo en línea y «${ejemplo}».`
              : 'Sale cuando tengas un premio activo en Lealtad: sin premio no prometemos puntos.'}
          />
          <Switch
            checked={on}
            disabled={guardando}
            aria-label="Invitar a pedir en línea al pie del recibo"
            onCheckedChange={(v: boolean) => {
              setOn(v);
              setError(null);
              guardar(async () => {
                const r = await setPieRecibo(restaurantId, v);
                if (r.error) { setOn(!v); setError(r.error); }
              });
            }}
          />
        </ListRow>
      </List>
      {error && <SectionNote><span role="alert" style={{ color: 'var(--c-danger)' }}>{error}</span></SectionNote>}
    </Section>
  );
}
