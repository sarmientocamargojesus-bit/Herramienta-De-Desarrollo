# Despliegue de Fast Food en Render

Esta guía explica cómo se despliega el proyecto en internet: qué se agregó al
repositorio, cómo funciona el despliegue y los pasos para publicarlo en
[Render](https://render.com).

## 1. Cómo está desplegado

Todo el proyecto corre como **un solo servicio web** en Render. La base de
datos sigue en Supabase.

```text
Navegador ──► Render (servicio web, Docker)
                ├─ /            → página de Angular (index.html, .js, .css)
                ├─ /carrito...  → index.html (Angular muestra la página)
                └─ /api/...     → API REST de Spring Boot ──► Supabase (PostgreSQL)
```

- **Frontend (Angular):** se compila al construir la imagen y Spring Boot lo
  sirve desde `static/`.
- **Backend (Spring Boot, Java 21):** atiende `/api/...`, igual que en local.
- **Base de datos (Supabase):** no cambia; Render se conecta a ella con las
  variables de entorno.

Como la página y la API comparten el mismo dominio, el frontend sigue llamando
a `/api` sin cambiar `api.config.ts` ni configurar CORS.

## 2. Qué se agregó al proyecto

| Archivo | Para qué sirve |
|---|---|
| `Dockerfile` | Construye la imagen en tres etapas: compila Angular con Node, empaqueta Spring Boot con Maven y deja una imagen final solo con Java 21 y el `.jar`. |
| `.dockerignore` | Deja fuera de la imagen el `.env`, `node_modules`, `target` y otras carpetas que no se usan. |
| `controllers/RutasFrontendController.java` | Si se abre o recarga directamente una ruta de Angular (por ejemplo `/carrito` o `/gestion/productos/5/editar`), devuelve `index.html`. No toca `/api` ni los archivos con extensión. |
| `application.properties` | Nueva línea `server.port=${PORT:8080}`: Render indica el puerto con la variable `PORT`; en local se usa 8080. |
| `RutasFrontendControllerTest.java` | Comprueba que las rutas de Angular devuelven `index.html` y que la API y los archivos no se redirigen. |

El trabajo en local no cambia: se sigue usando `ng serve` para el frontend y
`mvnw` para el backend. El `Dockerfile` solo se usa al desplegar.

## 3. Antes de desplegar

1. **Subir el proyecto a GitHub** con los archivos anteriores (rama `main`).
2. **Conocer la región de Supabase:** en Supabase → *Project Settings* →
   *General*. El servicio de Render debe ir en la región más cercana, porque
   cada consulta viaja entre ambos.
3. **Copiar la conexión del *Session pooler*:** en Supabase → botón
   *Connect* → *Session pooler*. Render no siempre puede usar la conexión
   directa (solo IPv6), así que se usa la del pooler. Su usuario tiene la
   forma `postgres.<id-del-proyecto>`.
4. **Generar una clave JWT nueva** de 32 caracteres o más, distinta de la que
   se usa en local.

## 4. Paso a paso en Render

1. Crear una cuenta en Render e iniciar sesión con GitHub.
2. En el panel, elegir **New → Web Service**.
3. Conectar el repositorio del proyecto.
4. Completar la configuración:

   | Campo | Valor |
   |---|---|
   | Name | `fast-food` (u otro; forma parte de la URL) |
   | Language | **Docker** |
   | Branch | `main` |
   | Region | La más cercana a Supabase |
   | Root Directory | Vacío (el `Dockerfile` está en la raíz) |
   | Instance Type | **Free** |
   | Health Check Path (en *Advanced*) | `/api/categorias/activas` |

   Con el *Health Check Path*, Render publica una versión nueva solo cuando la
   API ya responde; si el arranque falla, sigue sirviendo la versión anterior.

5. En **Environment Variables**, agregar estas variables con los valores
   reales. Se escriben solo en el panel de Render, nunca en el repositorio:

   | Variable | Valor |
   |---|---|
   | `SUPABASE_DB_URL` | URL JDBC del *Session pooler*: `jdbc:postgresql://<host-del-pooler>:5432/postgres` |
   | `SUPABASE_DB_USERNAME` | Usuario del pooler (`postgres.<id-del-proyecto>`) |
   | `SUPABASE_DB_PASSWORD` | Contraseña de la base de datos |
   | `JWT_SECRET` | La clave nueva de 32 caracteres o más |
   | `APP_ADMIN_EMAIL` | Correo del administrador inicial |
   | `APP_ADMIN_PASSWORD` | Contraseña del administrador inicial |
   | `JWT_ISSUER` | Opcional (por defecto `fast-food-api`) |
   | `JWT_EXPIRATION_MINUTES` | Opcional (por defecto `60`) |
   | `DB_MAX_POOL_SIZE` | Opcional (por defecto `3`) |

   `PORT` no se agrega: Render la define sola.

6. Pulsar **Deploy Web Service**. Render descarga el repositorio, construye la
   imagen con el `Dockerfile` y arranca el servicio. La primera vez tarda
   varios minutos; el avance se ve en la pestaña **Logs**.
7. Cuando el log muestre que Spring Boot arrancó, abrir la URL que da Render
   (`https://<nombre>.onrender.com`).

Desde entonces, **cada push a `main` vuelve a desplegar** la aplicación.

## 5. Cómo comprobar que funciona

- [ ] La página de inicio carga y muestra los productos del menú.
- [ ] `https://<nombre>.onrender.com/api/productos` responde con la lista en JSON.
- [ ] Recargar `/carrito` o `/productos/1` muestra la página, no un error 404.
- [ ] Se puede iniciar sesión como cliente y como administrador.
- [ ] Un pedido de prueba con pago simulado se confirma.

## 6. Problemas comunes

| Problema | Causa y solución |
|---|---|
| La primera visita tarda cerca de un minuto | En el plan gratuito el servicio se duerme tras unos 15 minutos sin visitas y Spring Boot tiene que arrancar de nuevo. Es normal. |
| El log muestra que no puede conectarse a la base de datos | Revisar que `SUPABASE_DB_URL` use el *Session pooler* y que el usuario tenga la forma `postgres.<id-del-proyecto>`. |
| El arranque falla por `JWT_SECRET` | Falta la variable o tiene menos de 32 caracteres. |
| Recargar una página da 404 | La ruta tiene más de cuatro niveles o lleva un punto; ampliar los patrones de `RutasFrontendController`. |
| `docker build` en la PC falla con "certificate is not trusted" | Un antivirus (por ejemplo AVG) revisa las conexiones HTTPS con su propio certificado y el contenedor no lo reconoce. Solo pasa en esa PC; en Render la imagen se construye normalmente. |
| La página carga muy lenta | El servicio de Render está en una región lejana a Supabase; crear el servicio de nuevo en la región correcta. |

## 7. Registro del despliegue

| Dato | Valor |
|---|---|
| URL pública | <https://fast-food-pamk.onrender.com> |
| Servicio en Render | `fast-food` (Web Service, Docker, plan Free) |
| Fecha del primer despliegue | 22 de noviembre de 2026 (commit `e1747aa`) |
| Región de Render | Oregon (US West) |
| Región de Supabase | us-west-2 (Oregón), conexión por *Session pooler* |
| Rama desplegada | `main`, con despliegue automático en cada push |
| Variables cargadas | `SUPABASE_DB_URL`, `SUPABASE_DB_USERNAME`, `SUPABASE_DB_PASSWORD`, `JWT_SECRET`, `JWT_ISSUER`, `JWT_EXPIRATION_MINUTES` |

Comprobación tras el primer despliegue: la página de inicio carga, `/carrito` y
`/gestion/productos/5/editar` devuelven la página de Angular, `/api/productos`
responde con los 18 productos y `/api/categorias` sin sesión responde 401.
