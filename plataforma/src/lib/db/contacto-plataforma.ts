import 'server-only';

import { createServiceClient } from '@/lib/supabase/service';

/* Vivía en `lib/actions/super-admin.ts`, un archivo 'use server': cada función
   exportada ahí es una dirección pública que cualquiera puede llamar sin
   sesión, y esta devolvía la cuenta bancaria. Es una lectura del servidor, no
   una acción (auditoría 2026-12-29). */

export interface PlatformContactSettings {
  support_whatsapp: string;
  support_email: string;
  /** Cómo pagan los restaurantes su mensualidad (banco, cuenta, a nombre de
   *  quién). Se les enseña en Mi suscripción cuando tienen algo pendiente. */
  payment_instructions: string;
  /** Cuenta a la que se transfiere (Mi suscripción la enseña con botón de
   *  copiar). Si falta el banco o el número, se cae a payment_instructions. */
  pay_bank: string;
  pay_account_type: string;
  pay_account_number: string;
  pay_account_holder: string;
}

/** Lee los datos de contacto del soporte desde platform_settings. */
export async function getPlatformContactSettings(): Promise<PlatformContactSettings> {
  const db = createServiceClient();
  const { data } = await db.from('platform_settings').select('key, value');
  const map = Object.fromEntries(
    (data ?? []).map((r: { key: string; value: string }) => [r.key, r.value]),
  );
  return {
    support_whatsapp: (map.support_whatsapp as string) ?? '',
    support_email: (map.support_email as string) ?? '',
    payment_instructions: (map.payment_instructions as string) ?? '',
    pay_bank: (map.pay_bank as string) ?? '',
    pay_account_type: (map.pay_account_type as string) ?? '',
    pay_account_number: (map.pay_account_number as string) ?? '',
    pay_account_holder: (map.pay_account_holder as string) ?? '',
  };
}
