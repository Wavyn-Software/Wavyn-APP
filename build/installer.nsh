!include "nsDialogs.nsh"
!include "FileFunc.nsh"

!ifndef BUILD_UNINSTALLER
  # This file is included before electron-builder's common.nsh, which sets `ShowInstDetails nevershow`.
  # customHeader is inserted after it, so the details list under the progress bar is shown.
  !macro customHeader
    ShowInstDetails show
  !macroend

  # Step above the progress bar; the details list below it gets the actions done within the step.
  !macro WavynSetInstallStatus TEXT
    SetDetailsPrint textonly
    DetailPrint "${TEXT}"
    SetDetailsPrint listonly
  !macroend

  # Deletes a folder of the previous version's resources, listing only the action: RMDir /r would print every deleted file.
  !macro WavynRemoveOldDirectory NAME DESCRIPTION
    ${If} ${FileExists} "$INSTDIR\resources\${NAME}\*.*"
      DetailPrint "Eliminando ${DESCRIPTION} de la versión anterior..."
      SetDetailsPrint none
      RMDir /r "$INSTDIR\resources\${NAME}"
      SetDetailsPrint listonly
    ${EndIf}
  !macroend

  # Keep the app files in use check, then clean the previous version's resources before extraction.
  !include "getProcessInfo.nsh"
  Var pid

  !macro customCheckAppRunning
    # Replaces extractUsing7za to list the actions of the copy step (see extractWithDetails.nsh).
    !ifndef EXTRACT_WITH_DETAILS_OVERRIDE
      !define EXTRACT_WITH_DETAILS_OVERRIDE
      !include "extractWithDetails.nsh"
    !endif

    !insertmacro WavynSetInstallStatus "Paso 1/5: Cerrando Wavyn..."
    DetailPrint "Comprobando si Wavyn está en ejecución..."
    !insertmacro IS_POWERSHELL_AVAILABLE
    !insertmacro _CHECK_APP_RUNNING
    DetailPrint "Wavyn no está en ejecución."

    !insertmacro WavynSetInstallStatus "Paso 2/5: Preparando la instalación..."
    DetailPrint "Carpeta de instalación: $INSTDIR"

    !insertmacro WavynSetInstallStatus "Paso 3/5: Borrando archivos antiguos..."
    # The files are extracted over the previous installation, so files a new version no longer ships stay behind.
    # In node_modules that breaks native modules: better-sqlite3 13 loads a leftover build\Release\better_sqlite3.node
    # (from 12.x) before its prebuilds and fails with "addon.initialize is not a function".
    # User data lives in %APPDATA%\Wavyn-APP, never in resources.
    ${If} ${FileExists} "$INSTDIR\resources\*.*"
      !insertmacro WavynRemoveOldDirectory "next" "los recursos web"
      !insertmacro WavynRemoveOldDirectory "server" "el servidor"
      !insertmacro WavynRemoveOldDirectory "node_modules" "las dependencias de Node.js"
      !insertmacro WavynRemoveOldDirectory "shared" "los módulos compartidos"
      !insertmacro WavynRemoveOldDirectory "config" "la configuración"
      !insertmacro WavynRemoveOldDirectory "public" "los archivos públicos"
      !insertmacro WavynRemoveOldDirectory "utils" "las utilidades"
      DetailPrint "Archivos de la versión anterior eliminados."
    ${Else}
      DetailPrint "No hay una versión anterior que borrar."
    ${EndIf}
    SetOverwrite on
    !insertmacro WavynSetInstallStatus "Paso 4/5: Copiando archivos de Wavyn..."
    DetailPrint "Copiando y sobrescribiendo los archivos de la aplicación."
  !macroend
!endif

!ifdef BUILD_UNINSTALLER
  # Same as the installer: common.nsh sets `ShowUninstDetails nevershow` after this file is included.
  !macro customHeader
    ShowUninstDetails show
  !macroend

  # Step above the progress bar; the details list below it gets the actions done within the step.
  !macro WavynSetUninstallStatus TEXT
    SetDetailsPrint textonly
    DetailPrint "${TEXT}"
    SetDetailsPrint listonly
  !macroend

  # Deletes a folder of the installation listing only the action: RMDir /r would print every deleted file.
  !macro WavynRemoveDirectory DIR DESCRIPTION
    ${If} ${FileExists} "${DIR}\*.*"
      DetailPrint "Eliminando ${DESCRIPTION}..."
      SetDetailsPrint none
      RMDir /r "${DIR}"
      SetDetailsPrint listonly
    ${EndIf}
  !macroend

  !macro customUnInstall
    !insertmacro WavynSetUninstallStatus "Paso 1/3: Preparando la desinstalación..."
    DetailPrint "Desinstalando ${PRODUCT_NAME} de $INSTDIR"
  !macroend

  # Replaces electron-builder's file removal (a single RMDir /r that doesn't say anything) to list what is being deleted.
  !macro customRemoveFiles
    # Same as electron-builder: when updating, the files are moved away first so they can be restored if any is busy.
    ${if} ${isUpdated}
      DetailPrint "Apartando los archivos de la versión anterior..."
      CreateDirectory "$PLUGINSDIR\old-install"

      # Each Rename of un.atomicRMDir would print a line in the list.
      SetDetailsPrint none
      Push ""
      Call un.atomicRMDir
      Pop $R0
      SetDetailsPrint listonly

      ${if} $R0 != 0
        DetailPrint "File is busy, aborting: $R0"

        # Attempt to restore previous directory
        Push ""
        Call un.restoreFiles
        Pop $R0

        Abort `Can't rename "$INSTDIR" to "$PLUGINSDIR\old-install".`
      ${endif}
    ${endif}

    !insertmacro WavynSetUninstallStatus "Paso 2/3: Eliminando archivos..."

    # Move out of $INSTDIR so it can be removed
    SetOutPath $TEMP

    !insertmacro WavynRemoveDirectory "$INSTDIR\resources\next" "los recursos web"
    !insertmacro WavynRemoveDirectory "$INSTDIR\resources\server" "el servidor"
    !insertmacro WavynRemoveDirectory "$INSTDIR\resources\node_modules" "las dependencias de Node.js"
    !insertmacro WavynRemoveDirectory "$INSTDIR\resources" "Node.js y los recursos de la aplicación"
    !insertmacro WavynRemoveDirectory "$INSTDIR" "los archivos de Electron"
    DetailPrint "Carpeta eliminada: $INSTDIR"

    !insertmacro WavynSetUninstallStatus "Paso 3/3: Eliminando accesos directos y registro..."
  !macroend
!endif

!ifndef BUILD_UNINSTALLER
Var WavynInstallDirectoryControl
Var WavynInstallDirectoryBrowseButton
Var WavynInstallDirectoryWasFocused
# "1" or "0". Initialized in customInit with the choice of the previous installation (checked by default).
Var WavynDesktopShortcut

!macro customPageAfterChangeDir
    Page custom WavynInstallDirectoryPageShow WavynInstallDirectoryPageLeave
!macroend

# Same finish page as electron-builder (assistedInstaller.nsh), with the desktop shortcut option next to "run the app".
!macro customFinishPage
    Function StartApp
        ${if} ${isUpdated}
            StrCpy $1 "--updated"
        ${else}
            StrCpy $1 ""
        ${endif}
        ${StdUtils.ExecShellAsUser} $0 "$launchLink" "open" "$1"
    FunctionEnd

    !define MUI_FINISHPAGE_RUN
    !define MUI_FINISHPAGE_RUN_FUNCTION "StartApp"
    # The readme checkbox is reused for the shortcut: its state is applied when leaving the page (WavynFinishPageLeave).
    !define MUI_FINISHPAGE_SHOWREADME
    !define MUI_FINISHPAGE_SHOWREADME_TEXT "Crear un acceso directo en el escritorio"
    # Without a function, MUI opens the (empty) readme path when it's checked, which opens the installation folder.
    !define MUI_FINISHPAGE_SHOWREADME_FUNCTION WavynFinishPageShortcut
    !define MUI_PAGE_CUSTOMFUNCTION_SHOW WavynFinishPageShow
    !define MUI_PAGE_CUSTOMFUNCTION_LEAVE WavynFinishPageLeave
    !insertmacro MUI_PAGE_FINISH

    # After MUI_PAGE_FINISH, which declares $mui.FinishPage.ShowReadme.
    Function WavynFinishPageShow
        ${If} $WavynDesktopShortcut == "0"
            ${NSD_Uncheck} $mui.FinishPage.ShowReadme
        ${Else}
            ${NSD_Check} $mui.FinishPage.ShowReadme
        ${EndIf}
    FunctionEnd

    # The shortcut is created or removed in WavynFinishPageLeave, also when the checkbox is unchecked.
    Function WavynFinishPageShortcut
    FunctionEnd

    # customInstall already applied the previous choice; this applies the one made on the finish page.
    Function WavynFinishPageLeave
        ${NSD_GetState} $mui.FinishPage.ShowReadme $0
        ${If} $0 == ${BST_CHECKED}
            StrCpy $WavynDesktopShortcut "1"
            ${IfNot} ${FileExists} "$newDesktopLink"
                CreateShortCut "$newDesktopLink" "$appExe" "" "$appExe" 0 "" "" "${APP_DESCRIPTION}"
                ClearErrors
                WinShell::SetLnkAUMI "$newDesktopLink" "${APP_ID}"
            ${EndIf}
        ${Else}
            StrCpy $WavynDesktopShortcut "0"
            WinShell::UninstShortcut "$newDesktopLink"
            Delete "$newDesktopLink"
        ${EndIf}
        System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
        WriteRegStr HKCU "${INSTALL_REGISTRY_KEY}" "WavynDesktopShortcut" "$WavynDesktopShortcut"
    FunctionEnd
!macroend

Function WavynNormalizeInstallDirectory
    Exch $0
    Push $1
    Push $2

    # The GetFullPathName instruction empties the path when the folder doesn't exist yet (the final
    # "...\Wavyn - APP" folder usually doesn't), which ended up installing in C:\. The Win32 API doesn't need it.
    System::Call 'KERNEL32::GetFullPathNameW(w r0, i ${NSIS_MAX_STRLEN}, w .r1, p 0) i.r2'
    ${If} $2 > 0
    ${AndIf} $2 < ${NSIS_MAX_STRLEN}
        StrCpy $0 $1
    ${EndIf}

    # Trailing backslashes ("C:\") would duplicate the separator when appending the app folder.
    ${Do}
        StrCpy $1 $0 1 -1
        ${If} $1 != "\"
            ${ExitDo}
        ${EndIf}
        StrCpy $0 $0 -1
    ${Loop}

    ${GetFileName} "$0" $1
    System::Call 'KERNEL32::lstrcmpiW(w "$1", w "${APP_FILENAME}")i.r2'
    ${If} $2 <> 0
        StrCpy $0 "$0\${APP_FILENAME}"
    ${EndIf}

    Pop $2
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

    ; Opción del acceso directo del escritorio de la instalación anterior.
    ReadRegStr $WavynDesktopShortcut HKCU "${INSTALL_REGISTRY_KEY}" "WavynDesktopShortcut"


!macroend


!macro customInstall

    ; Permitir que los archivos de la nueva versión
    ; sobrescriban los de la instalación anterior.

    !insertmacro WavynSetInstallStatus "Paso 5/5: Actualizando configuración y accesos directos..."

    ; electron-builder siempre crea el acceso directo del escritorio (addDesktopLink).
    ; Si en la instalación anterior no se marcó la opción, se elimina. En la página final se puede cambiar
    ; (WavynFinishPageLeave); en las instalaciones silenciosas se mantiene la opción anterior.
    ${If} $WavynDesktopShortcut == "0"
        WinShell::UninstShortcut "$newDesktopLink"
        Delete "$newDesktopLink"
        System::Call 'Shell32::SHChangeNotify(i 0x8000000, i 0, i 0, i 0)'
        DetailPrint "Acceso directo del escritorio no creado."
    ${Else}
        StrCpy $WavynDesktopShortcut "1"
        DetailPrint "Acceso directo del escritorio: $newDesktopLink"
    ${EndIf}
    WriteRegStr HKCU "${INSTALL_REGISTRY_KEY}" "WavynDesktopShortcut" "$WavynDesktopShortcut"

    DetailPrint "Configuración y accesos directos actualizados."
    SetOverwrite on

    DetailPrint "Wavyn - APP está listo en $INSTDIR."

!macroend


!macro customInstallMode

    ; Forzar instalación sobre la instalación existente.

    StrCpy $isForceCurrentInstall "1"

!macroend
