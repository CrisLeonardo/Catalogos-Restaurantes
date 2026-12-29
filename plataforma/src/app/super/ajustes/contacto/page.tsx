import { FormularioDeContacto } from '@/components/super/control/cuenta-bancaria';
import { Titulo } from '@/components/super/control/piezas';
import { getPlatformContactSettings } from '@/lib/db/contacto-plataforma';

export const metadata = { title: 'Tu contacto — Leogin' };
export const dynamic = 'force-dynamic';

export default async function ContactoPage() {
  const c = await getPlatformContactSettings();
  return (
    <>
      <Titulo detalle="Así te escriben tus clientes desde la ayuda de su panel. Al correo te llegan también sus comprobantes.">Tu contacto</Titulo>
      <FormularioDeContacto whatsapp={c.support_whatsapp} correo={c.support_email} />
    </>
  );
}
