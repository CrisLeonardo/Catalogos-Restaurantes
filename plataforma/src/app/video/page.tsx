import { PortadaContenido } from '@/components/propuesta/portada';
import { metadataVideo } from '@/lib/seo/portada-metadata';

/* Enlace directo al video de presentación («En su lugar», 1:57).
   Al compartirlo por WhatsApp muestra su propia portada del video, abre el
   reproductor al entrar y al cerrarlo deja al visitante en la portada de
   Leogin para que pueda seguir explorando. */
export const metadata = metadataVideo();
export const dynamic = 'force-dynamic';

export default function VideoPage() {
  return <PortadaContenido abrirVideoAlEntrar />;
}
