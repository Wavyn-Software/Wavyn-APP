#!/bin/bash

# Script para hacer auto-pull de actualizaciones de versión
# Uso: ./scripts/auto-pull-versions.sh

# Función para obtener la organización del repositorio
get_git_organization() {
    local remote_url
    remote_url=$(git remote get-url origin 2>/dev/null)
    if [[ $remote_url =~ github\.com[:/]([^/]+)/ ]]; then
        echo "${BASH_REMATCH[1]}"
    else
        echo ""
    fi
}

# Verificar organización antes de proceder
organization=$(get_git_organization)

echo "==========================================="
echo "  AUTO-PULL DE VERSIONES"
echo "==========================================="

if [ -n "$organization" ]; then
    echo "📍 Organización detectada: $organization"
    if [ "$organization" != "xtomanuel" ]; then
        echo "❌ ACCESO DENEGADO"
        echo "Este script solo funciona para repositorios de 'xtomanuel'"
        echo "Organización actual: $organization"
        echo "Script cancelado por seguridad"
        read -p "Presiona Enter para salir..."
        exit 1
    fi
    echo "✅ Organización autorizada - Continuando..."
else
    echo "❌ No se pudo detectar la organización del repositorio"
    echo "Script cancelado por seguridad"
    read -p "Presiona Enter para salir..."
    exit 1
fi

echo ""
echo "🔍 Verificando actualizaciones de versión..."

# Obtener el commit actual
LOCAL_COMMIT=$(git rev-parse HEAD)
echo "Commit local: $LOCAL_COMMIT"

# Fetch para obtener cambios remotos
echo "📡 Obteniendo cambios remotos..."
git fetch origin dev

# Obtener el commit remoto
REMOTE_COMMIT=$(git rev-parse origin/dev)
echo "Commit remoto: $REMOTE_COMMIT"

# Verificar si hay cambios
if [ "$LOCAL_COMMIT" != "$REMOTE_COMMIT" ]; then
    echo "✨ Nuevos commits encontrados!"
    
    # Obtener los nuevos commits
    NEW_COMMITS=$(git log --pretty=format:"%s" $LOCAL_COMMIT..$REMOTE_COMMIT)
    echo "Nuevos commits:"
    echo "$NEW_COMMITS"
    echo ""
    
    # Verificar si hay commits de versionado
    if echo "$NEW_COMMITS" | grep -qE "(🚨 MAJOR:|✨ MINOR:|🔧 PATCH:)"; then
        echo "🎯 ¡Encontrada actualización de versión!"
        
        # Extraer información de la versión
        VERSION_INFO=$(echo "$NEW_COMMITS" | grep -E "(🚨 MAJOR:|✨ MINOR:|🔧 PATCH:)" | head -n1)
        echo "📋 Información de versión: $VERSION_INFO"
        
        # Extraer número de versión si existe
        if [[ $VERSION_INFO =~ ([0-9]+\.[0-9]+\.[0-9]+) ]]; then
            VERSION_NUMBER="${BASH_REMATCH[1]}"
            echo "🏷️  Nueva versión disponible: v$VERSION_NUMBER"
        fi
        
        # Preguntar al usuario si quiere hacer pull
        echo ""
        read -p "¿Quieres hacer pull de esta actualización? (y/n): " -n 1 -r
        echo ""
        
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            echo "🔄 Haciendo pull..."
            git pull origin dev
            
            if [ $? -eq 0 ]; then
                echo "✅ ¡Pull completado exitosamente!"
                
                # Mostrar la nueva versión del package.json
                if [ -f "package.json" ]; then
                    NEW_VERSION=$(node -p "require('./package.json').version" 2>/dev/null)
                    if [ $? -eq 0 ]; then
                        echo "🏷️  Nueva versión actualizada: v$NEW_VERSION"
                    fi
                fi
                
                # Mostrar los últimos commits
                echo ""
                echo "📝 Últimos commits:"
                git log --oneline -n 5
            else
                echo "❌ Error al hacer pull"
                exit 1
            fi
        else
            echo "⏭️  Pull cancelado por el usuario"
        fi
    else
        echo "ℹ️  Hay nuevos commits pero no son actualizaciones de versión"
        echo "🤔 ¿Quieres ver los cambios?"
        read -p "Mostrar diferencias? (y/n): " -n 1 -r
        echo ""
        
        if [[ $REPLY =~ ^[Yy]$ ]]; then
            git log --oneline $LOCAL_COMMIT..$REMOTE_COMMIT
        fi
    fi
else
    echo "✅ Tu repositorio está actualizado - no hay nuevos commits"
fi

echo ""
echo "🏁 Verificación completada"
