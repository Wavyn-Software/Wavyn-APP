# Script PowerShell para hacer auto-pull de actualizaciones de versión
# Uso: .\scripts\auto-pull-versions.ps1

# Configurar la codificación para caracteres especiales
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

function Get-GitRemoteOrganization {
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

# Verificar organización antes de proceder
$organization = Get-GitRemoteOrganization
Write-Host "===========================================" -ForegroundColor Cyan
Write-Host "  AUTO-PULL DE VERSIONES" -ForegroundColor Green
Write-Host "===========================================" -ForegroundColor Cyan

if ($organization) {
    Write-Host "📍 Organización detectada: $organization" -ForegroundColor Yellow
    if ($organization -ne "xtomanuel") {
        Write-Host "❌ ACCESO DENEGADO" -ForegroundColor Red
        Write-Host "Este script solo funciona para repositorios de 'xtomanuel'" -ForegroundColor Red
        Write-Host "Organización actual: $organization" -ForegroundColor Yellow
        Write-Host "Script cancelado por seguridad" -ForegroundColor Red
        Read-Host "Presiona Enter para salir"
        exit 1
    }
    Write-Host "✅ Organización autorizada - Continuando..." -ForegroundColor Green
} else {
    Write-Host "❌ No se pudo detectar la organización del repositorio" -ForegroundColor Red
    Write-Host "Script cancelado por seguridad" -ForegroundColor Red
    Read-Host "Presiona Enter para salir"
    exit 1
}

Write-Host ""
Write-Host "🔍 Verificando actualizaciones de versión..." -ForegroundColor Cyan

# Obtener el commit actual
$localCommit = git rev-parse HEAD
Write-Host "Commit local: $localCommit" -ForegroundColor Gray

# Fetch para obtener cambios remotos
Write-Host "Obteniendo cambios remotos..." -ForegroundColor Yellow
git fetch origin dev

# Obtener el commit remoto
$remoteCommit = git rev-parse origin/dev
Write-Host "Commit remoto: $remoteCommit" -ForegroundColor Gray

# Verificar si hay cambios
if ($localCommit -ne $remoteCommit) {
    Write-Host "Nuevos commits encontrados!" -ForegroundColor Green
    
    # Obtener los nuevos commits
    $newCommits = git log --pretty=format:"%s" "$localCommit..$remoteCommit"
    Write-Host "Nuevos commits:" -ForegroundColor Yellow
    $newCommits | ForEach-Object { Write-Host "  - $_" -ForegroundColor White }
    Write-Host ""
    
    # Verificar si hay commits de versionado
    $versionCommits = $newCommits | Where-Object { $_ -match "(MAJOR:|MINOR:|PATCH:)" }
    
    if ($versionCommits) {
        Write-Host "Encontrada actualizacion de version!" -ForegroundColor Green
        
        # Extraer información completa de la versión
        $versionInfo = $versionCommits[0]
        Write-Host "Informacion de version: $versionInfo" -ForegroundColor Cyan
        
        # Extraer solo el número de versión si existe
        if ($versionInfo -match "(\d+\.\d+\.\d+)") {
            $versionNumber = $matches[1]
            Write-Host "Nueva version disponible: v$versionNumber" -ForegroundColor Green
        }
        
        # Preguntar al usuario si quiere hacer pull
        Write-Host ""
        $response = Read-Host "Quieres hacer pull de esta actualizacion? (y/n)"
        
        if ($response -eq "y" -or $response -eq "Y") {
            Write-Host "Haciendo pull..." -ForegroundColor Yellow
            git pull origin dev
            
            if ($LASTEXITCODE -eq 0) {
                Write-Host "Pull completado exitosamente!" -ForegroundColor Green
                
                # Mostrar la nueva versión del package.json
                if (Test-Path "package.json") {
                    try {
                        $packageJson = Get-Content "package.json" | ConvertFrom-Json
                        $newVersion = $packageJson.version
                        Write-Host "Nueva version actualizada: v$newVersion" -ForegroundColor Green
                    }
                    catch {
                        Write-Host "No se pudo leer la version del package.json" -ForegroundColor Yellow
                    }
                }
                
                # Mostrar los últimos commits
                Write-Host ""
                Write-Host "Ultimos commits:" -ForegroundColor Yellow
                git log --oneline -n 5
            }
            else {
                Write-Host "Error al hacer pull" -ForegroundColor Red
                exit 1
            }
        }
        else {
            Write-Host "Pull cancelado por el usuario" -ForegroundColor Yellow
        }
    }
    else {
        Write-Host "Hay nuevos commits pero no son actualizaciones de version" -ForegroundColor Blue
        $showDiff = Read-Host "Quieres ver los cambios? (y/n)"
        
        if ($showDiff -eq "y" -or $showDiff -eq "Y") {
            git log --oneline "$localCommit..$remoteCommit"
        }
    }
}
else {
    Write-Host "Tu repositorio esta actualizado - no hay nuevos commits" -ForegroundColor Green
}

Write-Host ""
Write-Host "Verificacion completada" -ForegroundColor Cyan
