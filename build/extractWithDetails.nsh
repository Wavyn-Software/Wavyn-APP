# electron-builder extracts the app to a temp folder and copies it with `CopyFiles /SILENT` without telling what it is
# doing. This replaces its extractUsing7za macro to list each action of the step in the details list under the progress
# bar. The files are still copied in bulk: listing them one by one made the installation much slower.
#
# Included from customCheckAppRunning (installer.nsh), inside the install section, once electron-builder has already
# defined extractUsing7za and before installApplicationFiles uses it.

!macroundef extractUsing7za

!macro extractUsing7za FILE
  Push $OUTDIR
  CreateDirectory "$PLUGINSDIR\7z-out"
  ClearErrors
  SetOutPath "$PLUGINSDIR\7z-out"
  DetailPrint "Descomprimiendo el paquete de la aplicación..."
  Nsis7z::ExtractWithDetails "${FILE}" "Paso 4/5: Descomprimiendo %s"
  Pop $R0
  SetOutPath $R0
  DetailPrint "Paquete descomprimido."

  SetDetailsPrint textonly
  DetailPrint "Paso 4/5: Copiando archivos de ${PRODUCT_NAME}..."
  SetDetailsPrint listonly
  DetailPrint "Copiando los archivos en $OUTDIR..."

  # Retry counter
  StrCpy $R1 0

  LoopExtract7za:
    IntOp $R1 $R1 + 1

    # Attempt to copy files in atomic way. CopyFiles doesn't print its own lines in the list.
    ClearErrors
    SetDetailsPrint none
    CopyFiles /SILENT "$PLUGINSDIR\7z-out\*" $OUTDIR
    SetDetailsPrint listonly
    IfErrors 0 DoneExtract7za

    DetailPrint "Hay archivos de ${PRODUCT_NAME} en uso (intento $R1 de 5)."
    ${if} $R1 < 5
      # Try copying a few times before asking for a user action.
      Goto RetryExtract7za
    ${else}
      MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDRETRY IDCANCEL AbortExtract7za
    ${endIf}

    # As a last resort, overwrite everything with `Nsis7z::Extract` ignoring errors, like electron-builder does.
    # The temporary folder is cleared first so it doesn't use twice as much disk space.
    DetailPrint "Sobrescribiendo los archivos directamente..."
    RMDir /r "$PLUGINSDIR\7z-out"

    Nsis7z::Extract "${FILE}"
    Goto DoneExtract7za

  AbortExtract7za:
    Quit

  RetryExtract7za:
    Sleep 1000
    Goto LoopExtract7za

  DoneExtract7za:
    DetailPrint "Archivos copiados."
!macroend
