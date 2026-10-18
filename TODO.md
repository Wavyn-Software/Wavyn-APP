# TODO

## Pendiente que se puede abordar en el proyecto

[ ] Mensaje de guardado en los editores de alertas y redes sociales (usar el sistema de starting, brb y ending)
[ ] Crear el overlay de column chat (una mezcla de chat y multichat) (establecer el color de fondo para que lo sepa, y con nombres de un color parecido, pueda invertir su color)
[ ] Arreglar la sombra de los gif en los eventos

## Futuro / dependencias externas

-   [ ] Extender el código personalizado HTML/CSS/JS a otros overlays; por ahora solo está disponible para alertas y redes sociales.
-   [ ] Revisar y centralizar la renovación de tokens OAuth cuando esté disponible la configuración del backend propio para esas aplicaciones OAuth.
-   [ ] Recibir eventos de borrado de mensajes de Kick; depende de que Kick exponga ese evento. El borrado manual desde la app ya está implementado.
-   [ ] Añadir soporte de AutoMod para Kick cuando Kick exponga eventos o una API para revisar y resolver mensajes retenidos.
-   [ ] Valorar timeout y baneo para YouTube. La API los permite, pero cada acción consume 200 unidades de cuota y no hay una acción de advertencia equivalente a Twitch.
