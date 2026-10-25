# TODO

## Pendiente que se puede abordar en el proyecto

-   [ ] Finalizar esta tarea: el dashboard si se puede rediseñar, pero reutiliza componmentes ya creados si es posible, lon que no el diseño de la alerta
-   [ ] Rediseñar el panel de alertas, con el diseño del resto de paneles
-   [ ] Revisar si está implementado el borrado de mensajes en Twitch eliminarlo del modal de configuración de plataformas, y rediseñar ese modal. En Kick ocultar el custom widget de moderación.
-   [ ]  Los paneles de Starting Soon, Be Right Back y Ending deben poderse editar aunque su custom este deshabilitado. Donde se utilice ese tipo de configuración del código para personalizados, que se pueda añadir código aunque el custom este deshabilitado.
-   [ ] Responsive de home
-   [ ] responsive de changelog
-   [ ] Los paneles no pueden tener dos columnas de fileds, revisar el responsible, y los inputs con mucho ancho. No todos los fields tienen que tener un reset principal, solo en los de textos, los demás fields tienen que tener este botón por cada valor.
-   [ ] revisar donde se puede usar el componente Leading y donde un esqueleto
-   [ ] Añadir que cada overlay tenga una página de configuración (literalmente es una copia de su panel pero usando un PageHeader)
-   [ ] Revisar /shared y /server para reorganizar el codigo y optimizarlo
-   [ ] Ocultar el aviso de desarrollo, al finalizar todas las tareas anteriores

## Futuro / dependencias externas

-   [ ] Extender el código personalizado HTML/CSS/JS a otros overlays; por ahora solo está disponible para alertas y redes sociales.
-   [ ] Revisar y centralizar la renovación de tokens OAuth cuando esté disponible la configuración del backend propio para esas aplicaciones OAuth.
-   [ ] Recibir eventos de borrado de mensajes de Kick; depende de que Kick exponga ese evento. El borrado manual desde la app ya está implementado.
-   [ ] Añadir soporte de AutoMod para Kick cuando Kick exponga eventos o una API para revisar y resolver mensajes retenidos.
-   [ ] Valorar timeout y baneo para YouTube. La API los permite, pero cada acción consume 200 unidades de cuota y no hay una acción de advertencia equivalente a Twitch.
