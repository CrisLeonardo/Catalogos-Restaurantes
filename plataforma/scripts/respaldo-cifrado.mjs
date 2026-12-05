import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { createGzip } from 'node:zlib';
import { createClient } from '@supabase/supabase-js';

const modo = process.argv[2];
const destino = process.env.LEOGIN_RESPALDO_DESTINO;
const rclone = process.env.LEOGIN_RCLONE_EXE;
const cli = process.env.LEOGIN_SUPABASE_EXE;
const ref = process.env.LEOGIN_SUPABASE_PROYECTO;
const prefijo = `${new Date().toISOString().replaceAll(':', '-')}-${randomUUID().slice(0, 8)}`;
const carpeta = `${destino}${modo === 'ensayo' ? 'ensayo/' : 'produccion/'}${prefijo}`;
const archivos = [];

function unProceso(programa, argumentos, descripcion) {
  const hijo = spawn(programa, argumentos, {
    windowsHide: true,
    stdio: ['pipe', 'pipe', 'ignore'],
  });
  const terminado = new Promise((resolve, reject) => {
    hijo.once('error', () => reject(new Error(`No se pudo iniciar ${descripcion}.`)));
    hijo.once('close', (codigo) => {
      if (codigo === 0) resolve();
      else reject(new Error(`${descripcion} terminó con código ${codigo ?? 'de señal'}.`));
    });
  });
  return { hijo, terminado };
}

async function guardar(ruta, entrada, tareas = []) {
  const salida = unProceso(rclone, ['rcat', `${carpeta}/${ruta}`], 'el cifrado de un archivo');
  salida.hijo.stdout.resume();
  const hash = createHash('sha256');
  let bytes = 0;
  const medir = new Transform({
    transform(bloque, _encoding, completar) {
      bytes += bloque.length;
      hash.update(bloque);
      completar(null, bloque);
    },
  });
  try {
    await Promise.all([pipeline(entrada, medir, salida.hijo.stdin), salida.terminado, ...tareas]);
  } catch (error) {
    salida.hijo.kill();
    throw error;
  }
  archivos.push({ ruta, bytes, sha256: hash.digest('hex') });
}

async function guardarSQL(nombre, opciones = []) {
  const comandos = ['db', 'dump', `--remote=${ref}`, ...opciones];
  const origen = unProceso(cli, comandos, `la exportación de ${nombre}`);
  origen.hijo.stdin.end();
  const comprimido = createGzip();
  try {
    await guardar(`postgresql/${nombre}.sql.gz`, comprimido, [
      pipeline(origen.hijo.stdout, comprimido),
      origen.terminado,
    ]);
  } finally {
    if (origen.hijo.exitCode === null) origen.hijo.kill();
  }
}

async function clienteStorage() {
  const { hijo, terminado } = unProceso(cli, [
    'projects', 'api-keys', `--remote=${ref}`, '--reveal', '--output', 'json',
  ], 'la autorización de Storage');
  hijo.stdin.end();
  const datos = [];
  const capturar = async () => {
    for await (const bloque of hijo.stdout) datos.push(bloque);
  };
  await Promise.all([capturar(), terminado]);
  const claves = JSON.parse(Buffer.concat(datos).toString('utf8'));
  const clave = claves.find((item) => item.name === 'service_role' && item.api_key)?.api_key;
  if (!clave) throw new Error('La sesión de Supabase no tiene una clave de servicio para Storage.');
  return createClient(`https://${ref}.supabase.co`, clave, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (url, opciones) => fetch(url, {
        ...opciones,
        signal: AbortSignal.any([AbortSignal.timeout(120_000), ...(opciones?.signal ? [opciones.signal] : [])]),
      }),
    },
  }).storage;
}

async function guardarDirectorio(bucket, bucketId, ruta, objetos) {
  const limite = 100;
  for (let offset = 0; ; offset += limite) {
    const { data, error } = await bucket.list(ruta, { limit: limite, offset, sortBy: { column: 'name', order: 'asc' } });
    if (error || !data) throw new Error('No se pudo listar un directorio de Storage.');
    for (const objeto of data) {
      const path = ruta ? `${ruta}/${objeto.name}` : objeto.name;
      if (!objeto.id) {
        await guardarDirectorio(bucket, bucketId, path, objetos);
        continue;
      }
      const { data: contenido, error: descarga } = await bucket.download(path).asStream();
      if (descarga || !contenido) throw new Error('No se pudo descargar un objeto de Storage.');
      const archivo = `storage/${createHash('sha256').update(bucketId).update('\0').update(path).digest('hex')}`;
      await guardar(archivo, Readable.fromWeb(contenido));
      objetos.push({ path, archivo, metadata: objeto.metadata });
    }
    if (data.length < limite) return;
  }
}

function validarDestino() {
  if (!rclone || !/^[a-z][a-z0-9_]*:$/i.test(destino ?? '')) {
    throw new Error('Configura un destino de Rclone y la ruta de rclone.exe.');
  }
  const tipo = process.env[`RCLONE_CONFIG_${destino.slice(0, -1).toUpperCase()}_TYPE`];
  if (tipo !== 'crypt') throw new Error('El destino de los respaldos debe cifrar datos y nombres.');
}

async function verificar(ruta) {
  if (!/^(ensayo|produccion)\/\d{4}-[0-9TZ.-]+-[a-f0-9]{8}$/.test(ruta ?? '')) {
    throw new Error('Indica el modo y el identificador de una copia completa.');
  }
  const leer = async (archivo, recibir) => {
    const fuente = unProceso(rclone, ['cat', `${destino}${ruta}/${archivo}`], 'la lectura de la copia');
    fuente.hijo.stdin.end();
    const consumir = async () => {
      for await (const bloque of fuente.hijo.stdout) recibir(bloque);
    };
    await Promise.all([consumir(), fuente.terminado]);
  };
  const partes = [];
  await leer('completo.json', (bloque) => partes.push(bloque));
  const manifiesto = JSON.parse(Buffer.concat(partes).toString('utf8'));
  if (!Array.isArray(manifiesto.archivos) || !manifiesto.archivos.length) {
    throw new Error('El respaldo carece de un inventario válido.');
  }
  for (const archivo of manifiesto.archivos) {
    const hash = createHash('sha256');
    let bytes = 0;
    await leer(archivo.ruta, (bloque) => {
      bytes += bloque.length;
      hash.update(bloque);
    });
    if (bytes !== archivo.bytes || hash.digest('hex') !== archivo.sha256) {
      throw new Error('El contenido restaurado no coincide con su inventario.');
    }
  }
  console.log(`Verificación correcta. Archivos: ${manifiesto.archivos.length}.`);
}

async function respaldar() {
  const buckets = [];
  if (modo === 'ensayo') {
    await guardar('postgresql/datos_prueba.sql', Readable.from(['select 42;\n']));
    await guardar('storage/archivo_prueba', Readable.from([Buffer.from([0, 11, 32, 255])]));
  } else if (modo === 'produccion' && cli && /^[a-z0-9]{20}$/.test(ref ?? '')) {
    const storage = await clienteStorage();
    const { data, error } = await storage.listBuckets();
    if (error || !data?.length) throw new Error('No se pudo obtener el inventario de Storage.');
    await guardarSQL('roles', ['--role-only']);
    await guardarSQL('esquema');
    await guardarSQL('datos', ['--data-only', '--use-copy', '-x', 'storage.buckets_vectors', '-x', 'storage.vector_indexes']);
    for (const bucket of data) {
      const objetos = [];
      await guardarDirectorio(storage.from(bucket.id), bucket.id, '', objetos);
      buckets.push({ configuracion: bucket, objetos });
    }
  } else {
    throw new Error('Selecciona ensayo o configura la CLI y el proyecto para producción.');
  }
  const total = archivos.length;
  await guardar('completo.json', Readable.from([JSON.stringify({ prefijo, modo, archivos, buckets })]));
  console.log(`Respaldo ${modo} ${prefijo} completado. Archivos: ${total}.`);
}

async function main() {
  validarDestino();
  if (modo === 'verificar') await verificar(process.argv[3]);
  else await respaldar();
}

main().catch((error) => {
  // Los errores de proveedores y herramientas pueden incluir rutas o claves.
  console.error(error instanceof SyntaxError ? 'La CLI devolvió una respuesta inesperada.' : error.message);
  process.exitCode = 1;
});
