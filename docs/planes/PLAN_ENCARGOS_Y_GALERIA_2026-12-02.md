# Plan · Encargos y galería de trabajos realizados

Fecha: 2026-12-02

Maqueta aprobada: [`docs/diseno/MAQUETA_ENCARGOS_Y_GALERIA_2026-12-02.html`](../diseno/MAQUETA_ENCARGOS_Y_GALERIA_2026-12-02.html)

## Objetivo

Permitir que pastelerías, reposterías, panaderías artesanales, servicios de catering y restaurantes con charolas o eventos:

1. **Muestren en primer plano su galería de trabajos realizados** (con ocasión, porciones y precio fijo, «Desde Q…» o «Cotizar») sin esconderla y sin saturar las cartas que no trabajan bajo encargo.
2. **Reciban encargos con anticipación y control de cupo diario** desde tres entradas claras:
   - Un trabajo pasado de la galería (*«Encargar uno como este»*).
   - Una idea nueva que el local aún no ha hecho (*«¿Buscas un diseño que no está aquí?»*, con hasta 2 fotos de referencia).
   - Productos por encargo con fecha elegida.
3. **Cierren el acuerdo desde el panel con apoyo de WhatsApp**, enviando precio final y condiciones de anticipo para que el cliente confirme en su enlace `/encargo/[token]`.
4. **Alimenten la galería sola al entregar**, convirtiendo cualquier encargo entregado en una nueva pieza pública en un toque.

## Decisiones de producto (dueño, 2026-12-02)

- **Visibilidad en la carta:** selector limpio arriba (`Para hoy | Por encargo`); si el negocio marca `solo_encargo`, oculta `Para hoy` y entra directo a la galería. Si el local no tiene trabajos ni activó encargos, su carta actual no cambia nada.
- **Cierre y anticipo:** sin pasarela en línea ni obligar al comensal a subir boletas bancarias (respeta migración 153). El dueño responde precio + condición desde el panel, avisa en un toque por WhatsApp y el cliente confirma en `/encargo/[token]`.
- **Precios en galería:** a elección por cada trabajo: `FIJO` (`Q265`), `DESDE` (`Desde Q480`) o `COTIZAR` (`Cotizar`).
- **Planes:**
  - **Básico (Q0):** galería pública de trabajos realizados (vitrina visible).
  - **En línea (Q75), Estándar (Q149), Premium (Q299) y Pro:** galería + recepción de solicitudes, cotización, control de cupo diario y seguimiento `/encargo/[token]`.
- **Convivencia con Pedidos programados (migración 209):** los pedidos programados siguen siendo para pedir comida de la carta del día hasta 7 días adelante; Encargos cubre trabajos con días/semanas de anticipación (hasta 90 días por omisión), cupo diario y cotización a medida.

## Fases

- [x] **Fase 1 · Maqueta interactiva y aprobación** (`docs/diseno/MAQUETA_ENCARGOS_Y_GALERIA_2026-12-02.html`).
- [x] **Fase 2 · Esquema y seguridad en PostgreSQL** (`plataforma/supabase/migrations/211_encargos_y_galeria.sql`):
  - `encargo_ajustes`, `galeria_trabajos` y `encargo_pedidos` con RLS encendido y candado restrictivo `super_admin_segundo_factor`.
- [x] **Fase 3 · Datos, acciones, subida segura de referencias y planes**:
  - Entrada `Encargos` en `admin-nav.ts` dentro de `Menú` (`Platillos · Categorías · Encargos`), disponible desde Básico (Q0) para galería y con solicitudes desde En línea (Q75).
  - Lecturas cacheadas para la carta (`encargos:<restaurantId>`) y acciones de servidor validadas por tenant, rol (`catalogo`) y plan.
  - Endpoint `/api/encargos/referencia` que sanea y comprime con `sharp` hasta 2 fotos de referencia del cliente sin abrir escritura anónima al bucket.
- [x] **Fase 4 · Carta del cliente y seguimiento `/encargo/[token]`**:
  - Selector `Para hoy | Por encargo`, galería filtrable por ocasión, bloque *«¿Buscas un diseño que no está aquí?»* y hoja de solicitud con disponibilidad por fecha.
  - Página `/encargo/[token]` con estado en vivo y confirmación de propuesta en un toque.
- [x] **Fase 5 · Panel `/admin/encargos` y prueba integral en local**:
  - Pestañas *Por responder*, *Próximas entregas* y *Trabajos en galería*, ajuste de cupo/anticipación, aviso por WhatsApp y pase `+ A galería` al entregar.
  - Verificación en local (`typecheck`, `lint`, `audit-rls-candados`, `audit-security-definer`, `type-scale.test.ts` y recorrido real en navegador).
- [x] **Preparación para producción**. La migración 212 protege el cupo al confirmar desde el panel o desde el seguimiento. Las migraciones 211 y 212 se aplican en ese orden antes del código.
- [ ] **Entrada desde un catálogo fijo por encargo**. Queda pendiente en la carta. La versión actual recibe solicitudes desde un trabajo anterior o una idea nueva.
