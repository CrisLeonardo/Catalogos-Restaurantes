# Dónde se guarda el contenido de video y publicidad

**Regla:** los archivos pesados de video y publicidad viven **fuera del repo**, en `C:\Users\minec\Documents\Leogin-Contenido\`. El repo solo guarda el código que los genera.

## Qué va en cada lugar

| Qué | Dónde |
|---|---|
| Código de los videos (Remotion, HyperFrames, scripts, guiones) | Repo: `promo-video/`, `docs/negocio/` |
| Videos renderizados | `Leogin-Contenido\renders\` (`promo-video/out` es un enlace a esta carpeta) |
| Videos finales aprobados, recursos, redes sociales, borradores | `Leogin-Contenido\videos-finales\`, `recursos\`, `redes-sociales\`, `en-proceso\` |
| Videos que la web muestra (portada, introducciones) | Repo: `plataforma/public/`, ya comprimidos |

## Para quien trabaje en el repo

- Renderiza como siempre (`out/...`): el enlace lo manda a `Leogin-Contenido\renders`. No borres ni recrees `promo-video/out`; si falta, créalo de nuevo con:

```powershell
New-Item -ItemType Junction -Path promo-video\out -Target C:\Users\minec\Documents\Leogin-Contenido\renders
```

- No subas MP4, MOV, WAV ni MP3 pesados. `promo-video/.gitignore` ya ignora `out`.
## Archivos de video y audio que se quedan en git (verificado 2026-12-05)

Son 11, suman unos 18 MB y **no se mueven**, porque algo del código los usa:

| Archivos | Quién los usa |
|---|---|
| `plataforma/public/un-lugar/` (`bucle.webm`, `bucle-cuadrado.webm`, `horizontal.mp4`, `vertical.mp4`) | La portada: `components/landing.tsx` (`ruta="un-lugar"`) y `components/landing-intro.tsx` |
| `plataforma/public/intro/` (`bucle.webm`, `bucle-cuadrado.webm`, `sonido.webm`) | La ruta `/intro` (`app/intro/intro-html.ts`) |
| `plataforma/public/intro-en-linea/` (`bucle.webm`, `sonido.webm`) | La ruta `/intro-en-linea` (`app/intro-en-linea/intro-html.ts`) |
| `promo-video/public/presentacion/audio/` (`master_con_voz.mp3`, `master_sin_voz.mp3`) | El video de Remotion `src/presentacion/LeoginReel.tsx` y `hyperframes/generar_voces.py` |

Moverlos dejaría la portada y las dos introducciones sin video. Si algún día pesan demasiado, se comprimen o se sirven desde almacenamiento externo; no se sacan sin cambiar el código.

`promo-video/public/` (264 MB de recursos de los videos) también sigue en el repo porque los proyectos lo leen por rutas relativas.
