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

Push-Location (Join-Path $PSScriptRoot '..')
try {
    if ($Registrar) {
        $registro = Join-Path $directorio 'ejecuciones.log'
        Add-Content -LiteralPath $registro -Value "[$((Get-Date).ToString('o'))] Inicio de $Modo."
        $scriptRespaldo = Join-Path $PSScriptRoot 'respaldo-cifrado.mjs'
        $salida = & $config.node $scriptRespaldo $Modo $Copia 2>> $registro
        $resultado = $LASTEXITCODE
        if ($salida) { Add-Content -LiteralPath $registro -Value $salida }
        if ($resultado -eq 0 -and $Modo -eq 'produccion' -and ($salida -join ' ') -match 'produccion (\S+) completado') {
            & $config.node $scriptRespaldo verificar ("produccion/" + $Matches[1]) *>> $registro
            $resultado = $LASTEXITCODE
        }
        exit $resultado
    } else {
        & $config.node (Join-Path $PSScriptRoot 'respaldo-cifrado.mjs') $Modo $Copia
    }
    exit $LASTEXITCODE
} finally {
    Pop-Location
    Remove-Item Env:RCLONE_CONFIG_LEOGIN_CIFRADO_PASSWORD -ErrorAction SilentlyContinue
}
