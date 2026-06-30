# Script de autoarranque que ejecuta pull y luego inicia el monitor de versiones
# Se ejecuta automaticamente al abrir VS Code
#
# El monitor de versiones funciona para el repositorio del propietario XtoManuel

# Configurar la codificacion para caracteres especiales
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

# Configurar codigo de pagina UTF-8
if ($Host.UI.RawUI.WindowTitle -notmatch "UTF") {
    try {
        [Console]::OutputEncoding = [System.Text.Encoding]::GetEncoding(65001)
        $env:PYTHONIOENCODING = "utf-8"
    } catch {
        # Silencioso si no se puede configurar
    }
}

function Get-GitRemoteOwner {
    try {
        $remoteUrl = git remote get-url origin 2>$null
        if ($remoteUrl -match "github\.com[:/]([^/]+)/") {
            return $matches[1]
        }
        return $null
    }
    catch {
        return $null
    }
}

function Get-CurrentBranch {
    try {
        $branch = git branch --show-current 2>$null
        return $branch
    }
    catch {
        return $null
    }
}

# Banner de inicio
Write-Host "===========================================" -ForegroundColor Cyan
Write-Host "  AUTOARRANQUE DEL PROYECTO" -ForegroundColor Green
Write-Host "===========================================" -ForegroundColor Cyan

# Verificar propietario y rama
$owner = Get-GitRemoteOwner
$currentBranch = Get-CurrentBranch
$canUseVersionMonitor = $false

if ($owner -and $currentBranch) {
    $ownerText = "Propietario detectado: {0}" -f $owner
    Write-Host $ownerText -ForegroundColor Yellow
    $branchText = "Rama actual: {0}" -f $currentBranch
    Write-Host $branchText -ForegroundColor Yellow
    
    if ($owner -eq "XtoManuel" -and $currentBranch -eq "dev") {
        $authText = "Repositorio autorizado en rama dev - Monitor de versiones disponible"
        Write-Host $authText -ForegroundColor Green
        $canUseVersionMonitor = $true
    } else {
        $noMonitorText = "Monitor de versiones solo disponible para XtoManuel en rama dev"
        Write-Host $noMonitorText -ForegroundColor Yellow
        $onlyPullText = "Solo git pull ser{0} ejecutado" -f [char]0x00E1
        Write-Host $onlyPullText -ForegroundColor Gray
    }
} else {
    $noDetectText = "No se pudo detectar el propietario del repositorio o rama"
    Write-Host $noDetectText -ForegroundColor Yellow
    $onlyPullText = "Solo git pull ser{0} ejecutado" -f [char]0x00E1
    Write-Host $onlyPullText -ForegroundColor Gray
}

Write-Host ""

# PASO 1: Git Pull
Write-Host "PASO 1: Actualizando repositorio..." -ForegroundColor Cyan
try {
    $pullResult = git pull origin dev 2>&1
    if ($LASTEXITCODE -eq 0) {
        if ($pullResult -match "Already up to date") {
            $alreadyUpdatedText = "Repositorio ya est{0} actualizado" -f [char]0x00E1
            Write-Host $alreadyUpdatedText -ForegroundColor Green
        } else {
            Write-Host "Repositorio actualizado exitosamente" -ForegroundColor Green
        }
    } else {
        Write-Host "Advertencia en git pull: $pullResult" -ForegroundColor Yellow
    }
} catch {
    Write-Host "Error al hacer pull: $_" -ForegroundColor Red
}

Write-Host ""

# PASO 2: Iniciar monitor de versiones
if ($canUseVersionMonitor) {
    Write-Host "PASO 2: Iniciando monitor de versiones..." -ForegroundColor Cyan
    Write-Host ""
    
    # Ejecutar el script del monitor de versiones
    $monitorScript = Join-Path $PSScriptRoot "version-monitor.ps1"
    if (Test-Path $monitorScript) {
        & $monitorScript
    } else {
        Write-Host "Error: No se encuentra el archivo version-monitor.ps1" -ForegroundColor Red
    }
} else {
    Write-Host "PASO 2: Monitor de versiones omitido (solo disponible para el propietario XtoManuel en rama dev)" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Autoarranque completado - Solo git pull ejecutado" -ForegroundColor Green
}
