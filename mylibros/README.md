# My Libros

App de seguimiento de lectura: libros **leyendo**, **pendientes** y **finalizados**,
con capítulos leídos, búsqueda de portadas (Open Library, primero ediciones en español) y estadísticas.

Autoalojada en tu mini PC de Home Assistant, con los datos en **PostgreSQL** y acceso
con **usuario y contraseña**, para verlos iguales desde cualquier dispositivo, dentro o
fuera de casa.

- **Stack**: TanStack Start (React 19) + Nitro (servidor Node autónomo) + PostgreSQL.
- **Datos**: en tu Postgres. Cada dispositivo ve lo mismo porque todo vive en el servidor.
- **Acceso**: login propio; la primera vez se crea la cuenta.

---

## Desarrollo local

Requiere Node.js 20+.

```sh
npm install
npm run dev          # http://localhost:3000
```

Configura la conexión a Postgres con variables de entorno (o déjalo para el add-on):

```sh
DB_HOST=localhost DB_PORT=5432 DB_USER=mylibros DB_PASSWORD=secreto \
DB_NAME=mylibros SESSION_SECRET=una-clave-larga-de-mas-de-32-caracteres \
npm run dev
```

Build de producción y arranque:

```sh
npm run build
npm start            # node .output/server/index.mjs
```

---

## Instalación como add-on de Home Assistant (HAOS)

Se instala añadiendo el repositorio de GitHub a la tienda de complementos.

### 1. Preparar la base de datos en tu Postgres

Entra en tu Postgres (el add-on de PostgreSQL que ya usas) y crea la base de datos y el
usuario de la app, una sola vez:

```sql
CREATE USER mylibros WITH PASSWORD 'pon-aqui-una-contraseña';
CREATE DATABASE mylibros OWNER mylibros;
```

La app crea sus tablas sola al arrancar; no hay que hacer nada más.

### 2. Añadir el repositorio e instalar

- Ajustes → Complementos → Tienda de complementos → ⋮ → **Repositorios**.
- Añade `https://github.com/voycontigo/MyLibros`.
- Aparecerá **My Libros** en la tienda. Ábrelo e **Instala** (la primera vez tarda unos
  minutos, porque construye la app en el mini PC).

### 3. Configurar (pestaña *Configuración* del add-on)

| Opción | Qué poner |
| --- | --- |
| `db_host` | Hostname del add-on de Postgres (lo indica su página; p. ej. `core-postgresql` o `addon_xxxx_postgres`). |
| `db_port` | `5432` normalmente. |
| `db_user` | `mylibros` (el del paso 1). |
| `db_password` | La contraseña del paso 1. |
| `db_name` | `mylibros`. |
| `session_secret` | Una cadena larga y aleatoria (**32+ caracteres**). Sirve para firmar la sesión. |

Genera una clave con: `openssl rand -base64 48`.

### 4. Arrancar

Pulsa **Iniciar**. La app queda en el puerto **8099** del mini PC:

- En casa: `http://IP-DEL-MINIPC:8099`
- La primera vez, crea tu cuenta (usuario + contraseña).

---

## Acceso desde fuera de casa (DuckDNS)

Ya accedes a Home Assistant desde fuera con DuckDNS + redirección de puertos. Para My Libros:

- **Opción simple**: redirige en tu router un puerto externo al `IP-DEL-MINIPC:8099`.
- **Recomendado (HTTPS)**: ponlo detrás del add-on *NGINX Home Assistant SSL proxy*, que ya
  usa tu certificado de DuckDNS, con un subdominio o una ruta que apunte a `http://IP:8099`.

El inicio de sesión persiste 30 días, así que en el móvil no tendrás que entrar cada vez.
Puedes "instalarla" como app (PWA): el navegador ofrecerá *Añadir a pantalla de inicio*.

---

## Variables de entorno (alternativa a las opciones del add-on)

Si lo ejecutas fuera del add-on (Docker, systemd, etc.), usa estas variables; tienen
prioridad sobre `/data/options.json`:

`DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`, `SESSION_SECRET`, `PORT`.
