# TODO

## Pendiente que se puede abordar en el proyecto

-   [ ] Alineacion del estado de las alertas
-   [ ] Arreglar el tts
-   [ ] El último dropdown de las opciones de eventos
-   [ ] La alineaciónd de los textos de eventos es centrada
-   [ ] Revisar si está aun programado la detección de mensajes elimiandos en YouTube, y si lo está quitarlo

-   [ ] Revisar /shared y /server para reorganizar el codigo y optimizarlo

## Futuro / dependencias externas

-   [ ] Extender el código personalizado HTML/CSS/JS a otros overlays; por ahora solo está disponible para alertas y redes sociales.
-   [ ] Revisar y centralizar la renovación de tokens OAuth cuando esté disponible la configuración del backend propio para esas aplicaciones OAuth.
-   [ ] Recibir eventos de borrado de mensajes de Kick; depende de que Kick exponga ese evento. El borrado manual desde la app ya está implementado.
-   [ ] Añadir soporte de AutoMod para Kick cuando Kick exponga eventos o una API para revisar y resolver mensajes retenidos.
-   [ ] Valorar timeout y baneo para YouTube. La API los permite, pero cada acción consume 200 unidades de cuota y no hay una acción de advertencia equivalente a Twitch.
