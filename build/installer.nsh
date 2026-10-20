!include "nsDialogs.nsh"
!include "FileFunc.nsh"

!ifndef BUILD_UNINSTALLER
  ShowInstDetails show

  !macro WavynSetInstallStatus TEXT
    SetDetailsPrint textonly
    DetailPrint "${TEXT}"
    SetDetailsPrint listonly
  !macroend

  # Keep the app files in use check, then clean stale Next.js assets before extraction.
  !include "getProcessInfo.nsh"
  Var pid

  !macro customCheckAppRunning
    !insertmacro WavynSetInstallStatus "Paso 1/5: Cerrando Wavyn..."
    DetailPrint "Comprobando los archivos en uso..."
    !insertmacro IS_POWERSHELL_AVAILABLE
    !insertmacro _CHECK_APP_RUNNING

    !insertmacro WavynSetInstallStatus "Paso 2/5: Preparando la instalación..."
    DetailPrint "Preparando la sustitución de los archivos de la versión anterior."
    !insertmacro WavynSetInstallStatus "Paso 3/5: Borrando archivos antiguos..."
    DetailPrint "Eliminando $INSTDIR\resources\next"
    RMDir /r "$INSTDIR\resources\next"
    DetailPrint "Recursos web antiguos eliminados."
    SetOverwrite on
    !insertmacro WavynSetInstallStatus "Paso 4/5: Copiando archivos de Wavyn..."
    DetailPrint "Copiando y sobrescribiendo los archivos de la aplicación."
  !macroend
!endif

!ifndef BUILD_UNINSTALLER
Var WavynInstallDirectoryControl
Var WavynInstallDirectoryBrowseButton
Var WavynInstallDirectoryWasFocused

!macro customPageAfterChangeDir
    Page custom WavynInstallDirectoryPageShow WavynInstallDirectoryPageLeave
!macroend

Function WavynNormalizeInstallDirectory
    Exch $0

    GetFullPathName $0 "$0"

    Push $1
    ${GetFileName} "$0" $1
    System::Call 'KERNEL32::lstrcmpiW(w "$1", w "${APP_FILENAME}")i.r2'
    StrCmp $2 0 wavynInstallDirectoryNormalized
    StrCpy $0 "$0\${APP_FILENAME}"

wavynInstallDirectoryNormalized:
    Pop $1
    Exch $0
FunctionEnd

Function WavynInstallDirectoryBrowse
    ${NSD_GetText} $WavynInstallDirectoryControl $0
    ${GetFileName} "$0" $1
    System::Call 'KERNEL32::lstrcmpiW(w "$1", w "${APP_FILENAME}")i.r2'
    StrCmp $2 0 wavynInstallDirectoryBrowseUseParent
    Goto wavynInstallDirectoryBrowseSelectFolder

wavynInstallDirectoryBrowseUseParent:
    ${GetParent} "$0" $0

wavynInstallDirectoryBrowseSelectFolder:
    nsDialogs::SelectFolderDialog "Selecciona la carpeta donde se instalará Wavyn - APP" "$0"
    Pop $0

    StrCmp "$0" "error" wavynInstallDirectoryBrowseDone
    StrCmp "$0" "" wavynInstallDirectoryBrowseDone

    Push $0
    Call WavynNormalizeInstallDirectory
    Pop $0

    ${NSD_SetText} $WavynInstallDirectoryControl "$0"

wavynInstallDirectoryBrowseDone:
FunctionEnd

Function WavynCompleteInstallDirectory
    ${NSD_GetText} $WavynInstallDirectoryControl $0

    ${If} $0 == ""
        Return
    ${EndIf}

    Push $0
    Call WavynNormalizeInstallDirectory
    Pop $0

    ${NSD_SetText} $WavynInstallDirectoryControl "$0"
FunctionEnd

Function WavynInstallDirectoryFocusTimer
    Push $0
    System::Call 'user32::GetFocus() i.r0'

    ${If} $0 == $WavynInstallDirectoryControl
        StrCpy $WavynInstallDirectoryWasFocused "true"
    ${Else}
        ${If} $WavynInstallDirectoryWasFocused == "true"
            StrCpy $WavynInstallDirectoryWasFocused "false"
            Call WavynCompleteInstallDirectory
        ${EndIf}
    ${EndIf}

    Pop $0
FunctionEnd

Function WavynInstallDirectoryPageShow
    ${GetParameters} $R0
    ${GetOptions} "$R0" "--updated" $R1
    ${IfNot} ${Errors}
        Abort
    ${EndIf}

    nsDialogs::Create 1018
    Pop $0

    ${If} $0 == error
        Abort
    ${EndIf}

    ${NSD_CreateLabel} 0 0 100% 18u "Elige una carpeta base. La ruta final incluirá Wavyn - APP al final:"
    Pop $0

    ${NSD_CreateText} 0 24u 78% 14u "$INSTDIR"
    Pop $WavynInstallDirectoryControl

    ${NSD_CreateButton} 80% 24u 20% 14u "Examinar..."
    Pop $WavynInstallDirectoryBrowseButton
    ${NSD_OnClick} $WavynInstallDirectoryBrowseButton WavynInstallDirectoryBrowse

    ${NSD_CreateLabel} 0 48u 100% 18u "La ruta final se completará automáticamente al salir del campo."
    Pop $0

    StrCpy $WavynInstallDirectoryWasFocused "true"
    ${NSD_SetFocus} $WavynInstallDirectoryControl
    ${NSD_CreateTimer} WavynInstallDirectoryFocusTimer 100

    nsDialogs::Show
FunctionEnd

Function WavynInstallDirectoryPageLeave
    ${NSD_KillTimer} WavynInstallDirectoryFocusTimer
    Call WavynCompleteInstallDirectory
    ${NSD_GetText} $WavynInstallDirectoryControl $0

    ${If} $0 == ""
        MessageBox MB_ICONEXCLAMATION "Selecciona una carpeta para instalar Wavyn - APP."
        Abort
    ${EndIf}

    Push $0
    Call WavynNormalizeInstallDirectory
    Pop $0

    StrCpy $INSTDIR "$0"
FunctionEnd
!endif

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


!macroend


!macro customInstall

    ; Permitir que los archivos de la nueva versión
    ; sobrescriban los de la instalación anterior.

    !insertmacro WavynSetInstallStatus "Paso 5/5: Actualizando configuración y accesos directos..."
    DetailPrint "Configuración y accesos directos actualizados."
    SetOverwrite on

    DetailPrint "Wavyn - APP está listo en $INSTDIR."

!macroend


!macro customInstallMode

    ; Forzar instalación sobre la instalación existente.

    StrCpy $isForceCurrentInstall "1"

!macroend
