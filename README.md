# My Libros — repositorio de add-on para Home Assistant

Este repositorio es un **repositorio de complementos (add-ons) de Home Assistant** que
contiene **My Libros**, una app autoalojada de seguimiento de lectura (libros leyendo,
pendientes y finalizados), con los datos en **PostgreSQL** y acceso con usuario y
contraseña.

El add-on está en la carpeta [`mylibros/`](mylibros/) — ahí tienes toda la documentación
e instrucciones.

## Instalación rápida (Home Assistant OS)

1. En Home Assistant: **Ajustes → Complementos → Tienda de complementos**.
2. Menú **⋮ (arriba a la derecha) → Repositorios**.
3. Pega esta URL y añade:
   ```
   https://github.com/voycontigo/MyLibros
   ```
4. Aparecerá el add-on **My Libros**. Ábrelo e **Instala**.
5. En la pestaña **Configuración**, rellena los datos de tu PostgreSQL y un
   `session_secret` largo (ver [`mylibros/README.md`](mylibros/README.md)).
6. **Inicia** el add-on. Queda en el puerto `8099` del mini PC.

> Antes de iniciarlo, crea en tu Postgres la base de datos y el usuario de la app
> (una sola vez). Los pasos exactos están en [`mylibros/README.md`](mylibros/README.md).
