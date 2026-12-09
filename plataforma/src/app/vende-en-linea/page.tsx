import { permanentRedirect } from 'next/navigation';

/* ============================================================
   /vende-en-linea — retirada tras pausar el plan En línea (Q75)
   ------------------------------------------------------------
   Esta página pertenecía a la web anterior y al plan En línea de Q75.
   Hoy la venta para llevar y a domicilio está incluida en Estándar y toda
   la oferta pública vive en la portada nueva (/#planes). Redirigir aquí
   evita que enlaces antiguos o marcadores aterricen en la web vieja.
   ============================================================ */
export default function VendeEnLineaRedirect() {
  permanentRedirect('/#planes');
}
