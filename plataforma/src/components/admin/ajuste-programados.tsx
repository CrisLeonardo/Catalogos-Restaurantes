'use client';

/* Ajustes › Pedidos y cobro: «Pedidos programados» (migración 209).
   Apagado de entrada (decisión del 30 de noviembre): un restaurante que no
   lo espera no debe recibir pedidos para mañana sin saberlo. Se guarda al
   tocar, como el arqueo ciego, porque no hay nada más que llenar. */

import { useState, useTransition } from 'react';
import { List, ListRow, ListText } from '@/components/ui/list';
import { Section, SectionNote } from '@/components/ui/section';
import { Switch } from '@/components/ui/switch';
import { setAceptaProgramados } from '@/lib/actions/programados';

export default function AjusteProgramados({ activo }: { activo: boolean }) {
  const [on, setOn] = useState(activo);
  const [error, setError] = useState<string | null>(null);
  const [guardando, guardar] = useTransition();

  return (
    <Section title="Pedidos programados">
      <List>
        <ListRow>
          <ListText
            title="Permitir programar pedidos"
            desc="Para recoger o a domicilio, hasta 7 días adelante y también con el local cerrado. Pasan solos a cocina con tu tiempo estimado de anticipación (mínimo 20 minutos)."
          />
          <Switch
            checked={on}
            disabled={guardando}
            aria-label="Permitir programar pedidos"
            onCheckedChange={(v: boolean) => {
              setOn(v);
              setError(null);
              guardar(async () => {
                const r = await setAceptaProgramados(v);
                if (r.error) { setOn(!v); setError(r.error); }
              });
            }}
          />
        </ListRow>
      </List>
      {error
        ? <SectionNote><span role="alert" style={{ color: 'var(--c-danger)' }}>{error}</span></SectionNote>
        : <SectionNote>Los ves en Pedidos, en «Programados», hasta su hora. En el mostrador, «¿Cuándo pasa?» funciona siempre.</SectionNote>}
    </Section>
  );
}
