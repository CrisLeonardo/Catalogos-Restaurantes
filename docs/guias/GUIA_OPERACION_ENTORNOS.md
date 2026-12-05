# Operación de los entornos de Leogin

## Desarrollo, preproducción y producción

| Entorno | App | Datos |
| --- | --- | --- |
| Desarrollo | Next.js en la PC, Node 24 y `npm ci` | Supabase local, Docker y datos de demostración |
| CI | Compilación y Playwright en GitHub Actions | Supabase temporal recreado por cada corrida |
| Preproducción | Servicio propio de Render cuando se habilite, o una copia local aislada | Base, Storage y secretos propios. Datos ficticios para probar cajas, pedidos y alertas |
| Producción | Servicio Catalogos-Restaurantes desde `main` | Supabase de producción y sus credenciales |

Las pruebas y vistas previas deben usar sus propias credenciales. En preproducción se usan destinatarios de prueba y, si se necesitan, proveedores en modo de pruebas para avisos, facturación y cobros.

## Despliegue

1. Abre el PR con el orden de aplicación de las migraciones y el plan de recuperación. Espera el check obligatorio `ci`.
2. Coteja el esquema remoto con `plataforma/supabase/verificar_migraciones.sql` y las funciones críticas con `plataforma/supabase/verificar_huellas.sql`. Revisa cualquier diferencia antes de aplicar cambios.
3. Si el cambio requiere SQL antes del código, ensáyalo en una base aislada y aplica solo las migraciones verificadas en el orden del PR. Conserva los archivos que ya se aplicaron.
4. Con **After CI Checks Pass**, Render espera el CI de `main`. Verifica el commit activo en Render y en la cabecera `X-Leogin-Commit` de `/api/health/deep`.
5. Comprueba con datos autorizados el flujo afectado. Si hay que revertir, usa un PR con el commit de reversión y verifica que el código anterior también funcione con el esquema vigente.

El historial de migraciones del CLI solo se puede conciliar después de verificar qué SQL está aplicado. Un historial vacío no permite asumir que el esquema está vacío. Registra como aplicadas únicamente las migraciones comprobadas, con las herramientas oficiales y primero en una copia aislada.

## Copia y restauración

1. Programa copias de la base según el plan operativo. Si el plan de Supabase no incluye copias programadas, usa el procedimiento oficial del CLI desde un equipo o ejecutor de confianza. Usa credenciales del gestor de secretos y una ubicación cifrada con acceso restringido.
2. Copia los objetos de cada bucket desde Supabase Storage por separado. Conserva un inventario de buckets y archivos junto con la hora de las copias. Incluye configuración y secretos mediante su gestor, sin volcarlos en el repositorio.
3. Restaura una copia en un destino aislado con correos, trabajos programados y pagos deshabilitados. Coteja pedidos confirmados, último corte de caja, acceso y una muestra de los archivos restaurados.
4. Registra la antigüedad de la copia, el tiempo de restauración y cualquier dato pendiente de conciliar. El ensayo inicial del piloto plantea una copia de hasta 24 horas y una restauración de hasta dos horas. Repite la prueba cuando cambie el procedimiento.

Consulta los [respaldos de Supabase](https://supabase.com/docs/guides/platform/backups) y su [procedimiento de copia y restauración con CLI](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore).

## Monitoreo

- Render usa `/api/health` para comprobar que la app acepta tráfico. Un monitor externo puede vigilar `/api/health/deep` para detectar fallos de la base o del inicio de sesión.
- Para que la tarea **Salud de los clientes** funcione, guarda `SALUD_CRON_SECRET` en Render y en GitHub Actions y define `SALUD_CRON_URL` en GitHub Actions con la URL del endpoint de producción. Haz una corrida manual, comprueba el HTTP 200 y ensaya la recepción del aviso con un restaurante de prueba.
