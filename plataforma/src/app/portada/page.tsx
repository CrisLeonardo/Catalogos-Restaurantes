import Portada from '@/components/propuesta/portada';
import { metadataPortada } from '@/lib/seo/portada-metadata';

/* La portada comercial de Leogin. El proxy reescribe `/` del dominio raíz a
   esta ruta, así su CSS vive aparte de la carta de los restaurantes (que
   también se sirven en `/`). Se puede abrir directo, pero el canónico es `/`. */
export const metadata = metadataPortada();

/* Con precios vigentes en cada visita: nunca la copia de la compilación. */
export const dynamic = 'force-dynamic';

export default Portada;
