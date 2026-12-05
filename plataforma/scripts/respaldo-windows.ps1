param(
    [Parameter(Mandatory)]
    [ValidateSet('ensayo', 'produccion', 'verificar')]
    [string]$Modo,
    [string]$Copia,
    [switch]$Registrar
)

$ErrorActionPreference = 'Stop'
$directorio = Join-Path $env:LOCALAPPDATA 'Leogin\Respaldos'
$config = Get-Content -Raw -LiteralPath (Join-Path $directorio 'config.json') | ConvertFrom-Json
if (!(Test-Path -LiteralPath $config.destino -PathType Container)) {
    throw 'No está disponible la carpeta privada de Drive.'
}

$secreto = (Get-Content -Raw -LiteralPath (Join-Path $directorio 'cifrado.dpapi')).Trim() | ConvertTo-SecureString
$credencial = [PSCredential]::new('respaldo', $secreto)
$env:LEOGIN_RESPALDO_DESTINO = 'leogin_cifrado:'
$env:LEOGIN_RCLONE_EXE = $config.rclone
$env:LEOGIN_SUPABASE_EXE = $config.supabase
$env:LEOGIN_SUPABASE_PROYECTO = $config.proyecto
$env:RCLONE_CONFIG_LEOGIN_CIFRADO_TYPE = 'crypt'
$env:RCLONE_CONFIG_LEOGIN_CIFRADO_REMOTE = $config.destino
$env:RCLONE_CONFIG_LEOGIN_CIFRADO_PASSWORD = $credencial.GetNetworkCredential().Password

function Invoke-RespaldoRegistrado([string]$Accion, [string]$Identificador) {
    $ErrorActionPreference = 'Continue'
    $salida = & $config.node $scriptRespaldo $Accion $Identificador 2>&1
    $resultado = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    $lineas = @($salida | ForEach-Object { [string]$_ })
    if ($lineas.Count) { Add-Content -LiteralPath $registro -Encoding UTF8 -Value $lineas }
    return @{ Salida = $lineas; Codigo = $resultado }
}

Push-Location (Join-Path $PSScriptRoot '..')
try {
    if ($Registrar) {
        [Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
        $registro = Join-Path $directorio 'ejecuciones.log'
        Add-Content -LiteralPath $registro -Encoding UTF8 -Value "[$((Get-Date).ToString('o'))] Inicio de $Modo."
        $scriptRespaldo = Join-Path $PSScriptRoot 'respaldo-cifrado.mjs'
        $ejecucion = Invoke-RespaldoRegistrado $Modo $Copia
        if ($ejecucion.Codigo -eq 0 -and $Modo -eq 'produccion' -and ($ejecucion.Salida -join ' ') -match 'produccion (\S+) completado') {
            $ejecucion = Invoke-RespaldoRegistrado verificar ("produccion/" + $Matches[1])
        }
        Add-Content -LiteralPath $registro -Encoding UTF8 -Value "[$((Get-Date).ToString('o'))] Estado final de $Modo = $($ejecucion.Codigo)."
        exit $ejecucion.Codigo
    } else {
        & $config.node (Join-Path $PSScriptRoot 'respaldo-cifrado.mjs') $Modo $Copia
    }
    exit $LASTEXITCODE
} finally {
    Pop-Location
    Remove-Item Env:RCLONE_CONFIG_LEOGIN_CIFRADO_PASSWORD -ErrorAction SilentlyContinue
}
