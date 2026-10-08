!macro customInit

    ; Durante la instalación de una nueva versión, eliminamos
    ; temporalmente las referencias al antiguo desinstalador.

    SetRegView 64

    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "UninstallString"
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "QuietUninstallString"

    DeleteRegValue HKLM "${UNINSTALL_REGISTRY_KEY}" "UninstallString"
    DeleteRegValue HKLM "${UNINSTALL_REGISTRY_KEY}" "QuietUninstallString"

    SetRegView 32

    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "UninstallString"
    DeleteRegValue HKCU "${UNINSTALL_REGISTRY_KEY}" "QuietUninstallString"

    DeleteRegValue HKLM "${UNINSTALL_REGISTRY_KEY}" "UninstallString"
    DeleteRegValue HKLM "${UNINSTALL_REGISTRY_KEY}" "QuietUninstallString"


    ; ============================================================
    ; LIMPIAR NEXT.JS DE LA VERSIÓN ANTERIOR
    ; ============================================================

    RMDir /r "$INSTDIR\resources\next"


!macroend


!macro customInstall

    ; Permitir que los archivos de la nueva versión
    ; sobrescriban los de la instalación anterior.

    SetOverwrite on

!macroend


!macro customInstallMode

    ; Forzar instalación sobre la instalación existente.

    StrCpy $isForceCurrentInstall "1"

!macroend
