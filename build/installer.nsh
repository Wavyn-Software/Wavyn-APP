!include "nsDialogs.nsh"
!include "FileFunc.nsh"

Var WavynInstallDirectoryControl
Var WavynInstallDirectoryBrowseButton
Var WavynInstallDirectoryApplyButton

!macro customPageAfterChangeDir
    !insertmacro skipPageIfUpdated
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

Function WavynInstallDirectoryApply
    ${NSD_GetText} $WavynInstallDirectoryControl $0

    ${If} $0 == ""
        Return
    ${EndIf}

    Push $0
    Call WavynNormalizeInstallDirectory
    Pop $0

    ${NSD_SetText} $WavynInstallDirectoryControl "$0"
FunctionEnd

Function WavynInstallDirectoryPageShow
    nsDialogs::Create 1018
    Pop $0

    ${If} $0 == error
        Abort
    ${EndIf}

    ${NSD_CreateLabel} 0 0 100% 18u "Elige una carpeta base. La ruta final incluirá Wavyn - APP al final:"
    Pop $0

    ${NSD_CreateText} 0 24u 62% 14u "$INSTDIR"
    Pop $WavynInstallDirectoryControl

    ${NSD_CreateButton} 64% 24u 17% 14u "Examinar..."
    Pop $WavynInstallDirectoryBrowseButton
    ${NSD_OnClick} $WavynInstallDirectoryBrowseButton WavynInstallDirectoryBrowse

    ${NSD_CreateButton} 83% 24u 17% 14u "Completar ruta"
    Pop $WavynInstallDirectoryApplyButton
    ${NSD_OnClick} $WavynInstallDirectoryApplyButton WavynInstallDirectoryApply

    ${NSD_CreateLabel} 0 48u 100% 18u "Usa «Completar ruta» para ver la carpeta final antes de continuar."
    Pop $0

    nsDialogs::Show
FunctionEnd

Function WavynInstallDirectoryPageLeave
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

    SetOverwrite on

    DetailPrint "Wavyn - APP está listo en $INSTDIR."

!macroend


!macro customInstallMode

    ; Forzar instalación sobre la instalación existente.

    StrCpy $isForceCurrentInstall "1"

!macroend
