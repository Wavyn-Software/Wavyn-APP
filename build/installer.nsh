!macro customCheckAppRunning

    ${if} ${isUpdated}

        DetailPrint "WAVYN UPDATE: omitiendo CHECK_APP_RUNNING."

    ${else}

        DetailPrint "WAVYN UNINSTALL: comprobando proceso."

        nsExec::ExecToStack 'tasklist /FI "IMAGENAME eq ${APP_EXECUTABLE_FILENAME}" /FO CSV /NH'

        Pop $0
        Pop $1

        ${if} $0 == 0
            ${if} $1 != ""

                MessageBox MB_RETRYCANCEL|MB_ICONEXCLAMATION \
                    "$(appCannotBeClosed)" \
                    IDRETRY closeApp \
                    IDCANCEL cancelUninstall

                cancelUninstall:
                    Quit

                closeApp:
                    DetailPrint "Cerrando ${PRODUCT_NAME}..."
                    nsExec::Exec 'taskkill /IM "${APP_EXECUTABLE_FILENAME}" /F'
                    Sleep 500

            ${endif}
        ${endif}

    ${endif}

!macroend
