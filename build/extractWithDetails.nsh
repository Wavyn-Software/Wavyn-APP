# Replaces electron-builder's extractUsing7za macro.
#
# electron-builder extracts the whole app to a temp folder and then copies it to the installation folder with
# `CopyFiles`, so that a file in use doesn't leave a half-copied installation. That writes every file twice (and the
# antivirus scans every file twice), which made this the slowest step of the installation.
#
# Here it is not needed: by the time the files are extracted, the app has already been closed (step 1,
# customCheckAppRunning) and the previous version has already been moved away or removed (step 2, uninstallOldVersion),
# so the package is extracted directly into the installation folder. Each file is shown under the progress bar.
#
# Included from customCheckAppRunning (installer.nsh), inside the install section, once electron-builder has already
# defined extractUsing7za and before installApplicationFiles uses it.

!macroundef extractUsing7za

!macro extractUsing7za FILE
  DetailPrint "Descomprimiendo los archivos en $OUTDIR..."

  # Retry counter
  StrCpy $R1 0

  LoopExtract7za:
    IntOp $R1 $R1 + 1

    ClearErrors
    Nsis7z::ExtractWithDetails "${FILE}" "Paso 4/5: Instalando %s"

    # Nsis7z doesn't report the files it couldn't write: check that the main executable is there.
    ${If} ${FileExists} "$OUTDIR\${APP_EXECUTABLE_FILENAME}"
      Goto DoneExtract7za
    ${EndIf}

    DetailPrint "No se pudieron escribir todos los archivos (intento $R1 de 3)."
    ${If} $R1 < 3
      Sleep 1000
      Goto LoopExtract7za
    ${EndIf}

    MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION "$(appCannotBeClosed)" /SD IDCANCEL IDRETRY RetryExtract7za
    Quit

  RetryExtract7za:
    StrCpy $R1 0
    Goto LoopExtract7za

  DoneExtract7za:
    DetailPrint "Archivos copiados."
!macroend
