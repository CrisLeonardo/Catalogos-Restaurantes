# Programación y carga de Leogin · 11 de diciembre de 2026

## Nueva medición de producción

Versión confirmada por `/api/health/deep`: `c12ce220` (PR #273), con base de
datos y autenticación sanas. Navegación de lectura en el navegador integrado,
sin limitar CPU ni red, con sus archivos estáticos ya cacheados. No se hicieron
pedidos, cobros ni cambios de configuración de producción.

| Superficie | TTFB observado | Primer contenido (FCP) |
|---|---|---|
| Carta, primera navegación de esta tanda | 2,119 ms | 2,508 ms |
| Carta, cuatro recargas | 966 / 1,050 / 1,164 / 843 ms | 1,276 / 1,168 / 1,296 / 972 ms |
| Pedidos, cuatro cargas | 562 / 432 / 788 / 295 ms | 820 / 584 / 924 / 436 ms |

Mediana de las cuatro recargas de carta: **1,008 ms** hasta el primer byte.
Las descargas cacheadas de JS/CSS tardaron aproximadamente 40–120 ms en la
primera muestra. No hubo errores de JavaScript. Una consulta HTTP anónima
independiente a la carta también esperó aproximadamente 800–1,270 ms hasta
cabeceras: la espera no requiere una sesión del dueño.

Estas muestras localizan una espera persistente del servidor. No son una
prueba de carga ni un antes/después controlado del PR #273. La primera visita
de la tanda no garantiza cachés frías de servidor/CDN. No se midió teléfono
físico, red móvil, p95 ni acciones de imprimir o cobrar.

## Causa reproducida

Al cargar la carta y el checkout se llamaba a `franjasProgramables()` solo
para preguntar si su lista estaba vacía. Esa función recorre hasta siete
días de cuartos de hora: comprueba apertura y comienzo de preparación,
agrupa por día y forma las etiquetas de todas las horas.

Cada comprobación volvía a construir motores `Intl.DateTimeFormat`, y las
fechas locales también se formateaban desde cero. El mismo trabajo se repetía
al validar UNA hora al confirmar un pedido. El selector sí necesita la lista
completa; las otras tres comprobaciones no.

## Mejora implementada en esta rama

- `hayHorasProgramables`: busca el primer instante válido y termina; carta y
  checkout ya no generan las etiquetas de toda la semana para un booleano.
- `esHoraProgramableAhora`: comprueba una sola hora contra la ventana, los
  cuartos de hora, apertura, excepciones y anticipo vigentes. La acción del
  pedido conserva la lectura actual de configuración y sus controles de acceso.
- `franjasProgramables`: mantiene todas las opciones del selector y usa la
  misma regla de instantes válidos que las comprobaciones anteriores.
- `formatoFecha`: reutiliza el motor por idioma, zona y opciones, con un
  máximo de 64 combinaciones. No guarda una fecha, una apertura ni una tarifa:
  cada instante sigue calculándose. Las zonas inválidas conservan los respaldos
  de cada función llamadora.

No hay cambios visuales, nuevas dependencias, migraciones ni ampliación de
caché de datos de negocio. Esta rama todavía no está desplegada.

## Comparación local del cálculo completo

Los mismos casos de `programados.test.ts`, antes y después, en este equipo.
No se agregan umbrales de milisegundos al CI: los tiempos varían con el equipo.

| Caso | Antes | Después |
|---|---:|---:|
| Listar abierto (primer formato de la tanda) | 161.78 ms | 30.50 ms |
| Apertura y comienzo de preparación | 136.31 ms | 7.52 ms |
| Sábado de noche | 140.41 ms | 8.97 ms |
| Ventana de siete días | 133.26 ms | 7.13 ms |
| Feriado cerrado | 249.60 ms | 11.10 ms |
| Validar una hora contra la lista | 155.30 ms | 7.10 ms |

Esto mide las pruebas de la lista completa, que ahora aprovecha motores de
formato compartidos. La carta pasa a la comprobación corta; su prueba verifica
que, con el local abierto, no recorra ni formatee todas las horas restantes.
Estos factores de mejora del cálculo no se trasladan directamente al tiempo
total de producción.

## Verificación y pendientes

Con el build de producción local y Supabase local, `curl --resolve` contra
`rincon502.localhost:3105`, sin cookies y sin limitar la red:

| Build | Primera petición de la tanda | Recargas posteriores (TTFB) |
|---|---:|---|
| Base `c12ce220` | 1,541 ms | 459 / 449 ms |
| Esta rama | 738 ms | 87 / 86 / 93 / 61 / 60 ms |

Las tandas se hicieron secuencialmente en el mismo equipo y servidor/puerto,
con instrumentación temporal idéntica para leer tiempos de consultas. Son
pocas muestras y las cachés iniciales pueden diferir; no se presenta ese cambio
como porcentaje de mejora garantizado para producción.

En pantalla, con el build local, se agregó un Espresso al carrito, se abrió
el checkout, se eligió Programar → Mañana → 13:00 y se revisó a 390 y 1280 px.
La lista de días y horas siguió disponible, sin errores de JavaScript. No se
confirmó el pedido y se retiró el producto de prueba al finalizar.

Pruebas de paridad entre comprobación directa y lista: abierto, cerrado,
sin horario, feriados, turno que cruza medianoche, anticipo mayor que la
ventana, salto/repetición de hora en Nueva York y zona con desfase de 45
minutos. Se comprueban instantes ofrecidos, desalineados, pasados, fuera
de ventana y fechas inválidas.

También se comprueban separación entre zonas/idiomas/opciones, formato
local idéntico al nativo, horario de verano y límite de memoria de los motores.

Validación general: build de producción con TypeScript correcto; **2,232
pruebas pasan y una está omitida** en 181 archivos (`npm test -- --maxWorkers=2`).
ESLint sin errores, con los tres avisos previos de ambas introducciones y
`checkout-form.tsx`. Auditoría de dependencias sin avisos altos/críticos fuera
de las excepciones existentes.

Pendiente repetir producción después de aprobar y desplegar esta rama.
Continúan abiertos los ensayos con red móvil, concurrencia y dispositivos reales.
