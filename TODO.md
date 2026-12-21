# TODO

## Pendiente que se puede abordar en el proyecto

-   [ ] Hacer los overlays de encuestas y predicciones.
-   [ ] Hacer los paneles de encuestas y predicciones.
-   [ ] Revisar las columnas de Twitch y Kick en las encuestas y predicciones en el multichat.
-   [ ] Revisar el ancho del dashboard con la configuración abierta.
-   [ ] Revisar el responsive del feed: al cambiar el alto y el ancho desaparecen las cards internas, y su alto no debería cambiar.
-   [x] Añadir en el feed un botón para pausar o reproducir las alertas (el mismo que en /alerts, en su configuración).
-   [ ] En la configuración, añadir un campo numérico con los segundos de directo que deben pasar desde que empieza en alguna plataforma para que las alertas pasen a reproducirse solas; con 0 segundos (por defecto) no cambia automáticamente.
-   [ ] Revisar los arreglos hechos en pedidos-windows relacionados con la instalación de la app y, si no hace falta Turbo, quitarlo de este proyecto.

## Futuro / dependencias externas

-   [ ] Extender el código personalizado HTML/CSS/JS a otros overlays; por ahora solo está disponible para alertas y redes sociales.
-   [ ] Revisar y centralizar la renovación de tokens OAuth cuando esté disponible la configuración del backend propio para esas aplicaciones OAuth.
-   [ ] Recibir eventos de borrado de mensajes de Kick; depende de que Kick exponga ese evento. El borrado manual desde la app ya está implementado.
-   [ ] Añadir soporte de AutoMod para Kick cuando Kick exponga eventos o una API para revisar y resolver mensajes retenidos.
-   [ ] Valorar timeout y baneo para YouTube. La API los permite, pero cada acción consume 200 unidades de cuota y no hay una acción de advertencia equivalente a Twitch.
