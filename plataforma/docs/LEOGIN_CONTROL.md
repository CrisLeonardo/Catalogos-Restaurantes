# Leogin Control

El super admin en su propia dirección, `control.<dominio>`: el mismo servidor y
las mismas pantallas (`/super` y los paneles de los clientes), con su ícono, sus
avisos y su sesión aparte. Para el dueño de Leogin es una app; para los
restaurantes no existe.

## Qué hace falta fuera del código

- **DNS y Render:** nada nuevo si el comodín `*.<dominio>` ya apunta al servicio
  (es el mismo que usan las cartas).
- **Google:** nada nuevo si Supabase acepta `https://*.<dominio>/**` en Redirect
  URLs (ver [GOOGLE_AUTH.md](./GOOGLE_AUTH.md)).

## Cómo se empieza a usar

1. Abrir `https://control.<dominio>` en el teléfono y entrar con la cuenta de siempre.
2. En Ajustes › App y avisos, agregarla a la pantalla de inicio y encender los avisos.
3. Lo mismo en la computadora.
4. Con las dos listas, en Ajustes › Seguridad › Por dónde se entra, «Cerrar esa
   puerta»: el dominio público deja de abrir el control para esa cuenta.

## Por qué otra dirección

La sesión del dominio público la comparten todos los subdominios, porque cada
carta es uno. La de `control.` no sale de ahí:

| | Dominio público | `control.` |
|---|---|---|
| Cookie de sesión | vale en todos los subdominios | `__Host-control-sesion`, solo en esta dirección |
| La página puede leerla | sí | no (`HttpOnly`) |
| Quién entra | cualquier cuenta | solo el super admin |

Como el navegador no puede leer la sesión, los pedidos en vivo de un panel piden
un pase corto a `/api/super/token`, que nunca entrega el de renovar.

Las piezas: `src/lib/super/control-host.ts` (qué dirección es, qué rutas
atiende), `src/lib/auth/cookie-de-acceso.ts` (nombre de cada cookie),
`src/lib/auth/puerta-del-super.ts` (por dónde se entra) y `src/proxy.ts`.

## Ventas: los prospectos

A quién se le quiere vender, en qué va y qué día toca volver (migración 228).

- **Traer la lista:** en Ventas, «Traer mi Excel» (`.xlsx`). Busca la hoja que
  tenga la columna «Negocio» o «Nombre»; las demás columnas son opcionales. Se
  puede repetir: los que ya están se quedan como están. La lista son datos de
  personas: se sube por ahí, nunca al repositorio.
- **Carta de muestra:** se crea vacía o se une una que ya existe. Con el primer
  platillo, el prospecto pasa solo a «Carta lista».
- **Empezar prueba:** la carta de muestra se vuelve la del cliente, con el mismo
  menú, la misma dirección y el mismo QR.

Las reglas están en `src/lib/super/prospectos.ts` y el alta, compartida con
«Nuevo cliente», en `src/lib/super/alta.ts`.

## Si `control.` no abriera

Con la puerta del dominio público cerrada, poner `SUPER_EN_DOMINIO_PUBLICO=1` en
el servidor la vuelve a abrir sin tocar la base. Quitarla al terminar.

## En local

`http://control.localhost:3000`, sin configurar nada: el navegador resuelve
`*.localhost` solo. Para entrar sin contraseña,
`/api/dev-login?email=super-demo@local.test&next=/super` en esa misma dirección.
