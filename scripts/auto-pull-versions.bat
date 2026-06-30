@echo off
setlocal enabledelayedexpansion

echo ===========================================
echo   AUTO-PULL DE VERSIONES
echo ===========================================

REM Obtener la URL del repositorio remoto
for /f "tokens=*" %%i in ('git remote get-url origin 2^>nul') do set "remote_url=%%i"

REM Extraer la organización de la URL
set "organization="
echo !remote_url! | findstr /r "github\.com[:/]" >nul
if !errorlevel! equ 0 (
    for /f "tokens=2 delims=/" %%a in ("!remote_url!") do (
        set "temp=%%a"
        REM Remover posible .git del final
        set "organization=!temp:.git=!"
    )
)

if defined organization (
    echo Organizacion detectada: !organization!
    if not "!organization!"=="xtomanuel" (
        echo ACCESO DENEGADO
        echo Este script solo funciona para repositorios de 'xtomanuel'
        echo Organizacion actual: !organization!
        echo Script cancelado por seguridad
        pause
        exit /b 1
    )
    echo Organizacion autorizada - Continuando...
) else (
    echo No se pudo detectar la organizacion del repositorio
    echo Script cancelado por seguridad
    pause
    exit /b 1
)

echo.
echo Verificando actualizaciones de version...

echo Obteniendo cambios remotos...
git fetch origin dev

git diff --quiet HEAD origin/dev
if %errorlevel% neq 0 (
    echo Nuevos commits encontrados!
    git log --oneline HEAD..origin/dev
    
    git log --oneline HEAD..origin/dev | findstr /i "MAJOR: MINOR: PATCH:" >nul
    if %errorlevel% equ 0 (
        echo Encontrada actualizacion de version!
        set /p RESPONSE="Hacer pull? (y/n): "
        
        if /i "%RESPONSE%"=="y" (
            git pull origin dev
            echo Pull completado!
        )
    ) else (
        echo No hay actualizaciones de version
    )
) else (
    echo Repositorio actualizado
)

echo Verificacion completada
pause
