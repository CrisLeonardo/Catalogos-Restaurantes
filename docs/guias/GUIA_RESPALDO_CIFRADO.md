# Respaldo cifrado de Leogin en Windows

Google Drive para escritorio sincroniza una carpeta privada en una cuenta gratuita. Rclone cifra el contenido y los nombres antes de que lleguen a la carpeta. El exportador lee PostgreSQL y los objetos de Storage directamente. Cada copia lleva un manifiesto cifrado con la configuración de los buckets, las rutas originales de los objetos y un SHA-256 de cada archivo.

## Operación

- Usa Node 24, Rclone, la CLI oficial de Supabase y Docker Desktop. La CLI debe tener una sesión autorizada para el proyecto que se va a respaldar.
- El lanzador toma la configuración de `%LOCALAPPDATA%\Leogin\Respaldos\config.json`. Contiene las rutas absolutas a `node`, `rclone`, `supabase` y la carpeta `destino` de Drive, más la referencia del `proyecto`.
- El archivo `cifrado.dpapi` contiene la contraseña de Rclone protegida por Windows para el usuario que ejecuta la tarea. Conserva una copia de la configuración de cifrado en un gestor de contraseñas o en un medio cifrado separado. Si pierdes la sesión de Windows y solo tienes el archivo DPAPI, podrías perder la capacidad de abrir los respaldos.

Desde la raíz del repositorio:

```powershell
pwsh -NoProfile -File plataforma/scripts/respaldo-windows.ps1 -Modo ensayo
pwsh -NoProfile -File plataforma/scripts/respaldo-windows.ps1 -Modo produccion -Registrar
pwsh -NoProfile -File plataforma/scripts/respaldo-windows.ps1 -Modo verificar -Copia 'produccion/ID-DE-LA-COPIA'
```

La verificación descifra y lee todos los archivos para cotejarlos con las sumas del manifiesto. Una copia incompleta carece de `completo.json` en la vista descifrada. Comprueba también que la sincronización termine en Drive. Si Windows queda apagado o la sesión está cerrada, comprueba el registro `ejecuciones.log` al volver a usar la PC.

Revisa el espacio disponible en Drive y el consumo de transferencia de Supabase antes de ampliar la frecuencia o la retención. Esta tarea conserva las copias. Las revisiones de espacio y el retiro de copias se hacen aparte.

## Restauración a un destino aislado

1. Descifra la copia en un destino de pruebas protegido, o transmite el contenido descifrado al proceso de restauración sin guardar archivos planos.
2. Sigue el [orden de restauración de Supabase](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) para aplicar roles, esquema y datos. Los tres archivos PostgreSQL están comprimidos con gzip. Repasa las personalizaciones de Auth y Storage, migraciones y secretos en el gestor original.
3. Usa el inventario de buckets y objetos de `completo.json` para subir los archivos a las rutas originales desde el destino de pruebas. La copia de PostgreSQL contiene metadatos de Storage y la carpeta `storage` contiene los objetos.
4. Comprueba la recuperación de pedidos, el último corte y los archivos. Deja deshabilitados los correos, pagos y trabajos programados de producción durante la prueba.
