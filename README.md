# Fast Food - Sistema Web de Gestión de Pedidos y Ventas

El proyecto contiene la API REST en Spring Boot (catálogo, usuarios, pedidos,
carrito, checkout con pago simulado, inventario y reportes de ventas) y el
frontend Angular de la carpeta `front-end`, que la consume. Aplica los conceptos
estudiados durante las semanas 2, 3, 6, 7, 8, 12, 13 y 14.

## Aplicación desplegada

**<https://fast-food-pamk.onrender.com>**

Frontend y backend se publican juntos en Render (un solo servicio Docker) y la
base de datos está en Supabase. En el plan gratuito el servicio se apaga tras
unos 15 minutos sin visitas: la primera visita después puede tardar cerca de un
minuto en abrir. El detalle del despliegue está en [DESPLIEGUE.md](DESPLIEGUE.md).

## Entregables

| Entregable | Dónde está |
|---|---|
| Código del backend Spring Boot | `src/` y `pom.xml` |
| Código del frontend Angular | `front-end/` |
| Scripts de la base de datos | [`database/`](#base-de-datos): esquema completo, datos iniciales y seguridad de Supabase |
| Colección final de pruebas de API | [`postman/`](#colección-de-postman): colección con 71 peticiones y pruebas automáticas, y entornos local y Render |
| Descripción, tecnologías y requisitos | [Descripción del sistema](#descripción-del-sistema), [Tecnologías y versiones](#tecnologías-y-versiones) y [Requisitos previos](#requisitos-previos) |
| Instalación, configuración y ejecución | [Puesta en marcha rápida](#puesta-en-marcha-rápida) y [Ejecutar la aplicación](#ejecutar-la-aplicación) |
| Flujo de prueba | [Flujo de prueba para la evaluación](#flujo-de-prueba-para-la-evaluación) |
| Credenciales de prueba | [Credenciales de prueba](#credenciales-de-prueba) |
| URL desplegada | <https://fast-food-pamk.onrender.com> |
| Evidencias de funcionamiento y pruebas | [`evidencias/`](evidencias/README.md): resultados de las pruebas y capturas |

## Credenciales de prueba

Cuentas de demostración creadas solo para probar la aplicación. No son cuentas
personales y sus contraseñas no se usan en ningún otro lugar:

| Rol | Correo | Contraseña | Puede |
|---|---|---|---|
| `CLIENTE` | `cliente.demo@fastfood.pe` | `prueba123` | Armar el carrito, confirmar pedidos con pago simulado y ver sus pedidos |
| `EMPLEADO` | `empleado.demo@fastfood.pe` | `prueba123` | Entrar al panel: resumen, reportes, pedidos e inventario |

La cuenta de `ADMINISTRADOR` no se publica, porque puede crear, modificar y
eliminar datos: se entrega por separado al docente. En una instalación propia, el
administrador se crea al arrancar el backend con `APP_ADMIN_EMAIL` y
`APP_ADMIN_PASSWORD` (ver [Ejecutar la aplicación](#ejecutar-la-aplicación)).

Los pagos son simulados: en el checkout no se ingresan datos reales de tarjeta
ni de Yape, y la API solo acepta la referencia ficticia `DEMO-APROBADO`.

Las dos cuentas de demostración se crean con `database/02-datos-iniciales.sql`,
que guarda solo el hash BCrypt de sus contraseñas.

## Descripción del sistema

Fast Food es una página web para un local de comida rápida. Cada rol la usa así:

- **Cliente:** consulta el menú por categorías, arma su pedido (también sin
  cuenta), lo confirma con recojo o delivery y un pago **simulado** (Yape o
  tarjeta de prueba) y sigue su estado en "Mis pedidos".
- **Empleado:** atiende los pedidos, que avanzan de confirmado a en
  preparación, listo y entregado. También controla el inventario y consulta los
  reportes de ventas.
- **Administrador:** hace lo mismo que el empleado y además gestiona productos
  (con foto), categorías, pagos y usuarios con sus roles.

El sistema verifica el stock al confirmar cada pedido. Los pagos son
simulados: no se realizan cobros reales.

## Tecnologías y versiones

| Parte | Tecnología | Versión |
|---|---|---|
| Backend | Java | 21 |
| Backend | Spring Boot (Web MVC, Data JPA, Security) | 4.1.1 |
| Backend | Spring Framework / Spring Security | 7.0 / 7.1 |
| Backend | Hibernate ORM | 7.4 |
| Backend | JWT firmado con HMAC-SHA256 y contraseñas con BCrypt | — |
| Backend | Maven (incluido como `mvnw`) | 3.9 |
| Frontend | Angular (componentes standalone, signals, formularios reactivos) | 22.2 |
| Frontend | TypeScript | 6.0 |
| Frontend | RxJS | 7.8 |
| Frontend | SASS (SCSS) | incluido en Angular |
| Frontend | Chart.js (gráficos de Reportes) | 4.6 |
| Base de datos | PostgreSQL en Supabase (controlador JDBC 42.7) | 15 o superior |
| Pruebas | JUnit 5, Mockito, MockMvc y H2 (backend); Vitest (frontend); Postman/Newman (API) | — |
| Despliegue | Docker y Render (servicio web); Supabase (base de datos) | — |

## Requisitos previos

Para ejecutar el proyecto en una computadora:

- **Java 21** (JDK). Maven no hace falta instalarlo: el proyecto trae `mvnw.cmd`.
- **Node.js 24** con npm, para el frontend Angular.
- **Una base PostgreSQL:** un proyecto de Supabase (conexión *Session pooler*,
  puerto 5432) o un PostgreSQL local, por ejemplo con Docker (ver
  [Base de datos](#base-de-datos)).
- **Git**, para clonar el repositorio.
- **Opcional:** Postman, o Node.js para correr la colección con Newman, y
  Docker para construir la imagen del despliegue.

Para solo **usar** la página web basta un navegador: está publicada en
<https://fast-food-pamk.onrender.com>.

## Puesta en marcha rápida

Resumen de los pasos. El detalle de cada uno está en
[Base de datos](#base-de-datos) y [Ejecutar la aplicación](#ejecutar-la-aplicación).

**1. Base de datos y variables de entorno**

1. Crea la base con los scripts de `database/`. En Supabase, la base existente
   ya tiene las tablas, así que este paso no hace falta.
2. Copia la plantilla de variables y completa sus valores en `.env`:

```powershell
Copy-Item .env.example .env
```

| Variable | Para qué sirve |
|---|---|
| `SUPABASE_DB_URL` | URL JDBC de PostgreSQL, por ejemplo `jdbc:postgresql://<host>:5432/postgres` |
| `SUPABASE_DB_USERNAME` / `SUPABASE_DB_PASSWORD` | Usuario y contraseña de la base |
| `JWT_SECRET` | Clave para firmar los tokens, de 32 caracteres o más |
| `APP_ADMIN_EMAIL` / `APP_ADMIN_PASSWORD` | Administrador que se crea al arrancar el backend |
| `JWT_ISSUER`, `JWT_EXPIRATION_MINUTES` | Opcionales: emisor y duración del token (60 minutos por defecto) |

**2. Backend** (desde la carpeta del proyecto). La API queda en
`http://localhost:8080`:

```powershell
.\mvnw.cmd spring-boot:run
```

**3. Frontend** (en otra terminal). La página web queda en
`http://localhost:4200` y envía las peticiones `/api` al backend:

```powershell
cd front-end
```

```powershell
npm install
```

```powershell
npm start
```

## Flujo de prueba para la evaluación

En <https://fast-food-pamk.onrender.com> o en la instalación local:

1. **Visitante:** abre el inicio, filtra el menú por categoría, entra al
   detalle de un producto y agrega dos productos a "Mi pedido" sin iniciar sesión.
2. **Cliente:** inicia sesión con `cliente.demo@fastfood.pe` / `prueba123`. El
   carrito se conserva.
3. En **Confirmar pedido**, elige recojo o delivery y Yape o tarjeta (simulado)
   y confirma. El pedido aparece en **Mis pedidos** como *Confirmado* y el stock
   de esos productos baja.
4. **Empleado:** cierra sesión y entra con `empleado.demo@fastfood.pe` /
   `prueba123`.
   - En **Gestión → Pedidos**, avanza el pedido a *En preparación*, *Listo* y
     *Entregado*.
   - En **Reportes**, revisa las ventas por día, semana, mes o total, o busca un
     día o un mes.
   - El empleado no ve la sección Administración.
5. **Administrador** (cuenta entregada al docente): gestiona productos y
   categorías, configura el stock mínimo en Inventario, anula un pago en Pagos
   (el pedido queda *Cancelado* y el stock vuelve) y cambia roles en Usuarios.
6. **Seguridad:** sin sesión, las páginas de Gestión llevan al inicio de sesión,
   y un cliente que intenta entrar al panel ve "Acceso denegado".

Principales endpoints del flujo (la lista completa está en [Endpoints](#endpoints)):

| Paso | Método y ruta | Acceso |
|---|---|---|
| Iniciar sesión | `POST /api/auth/login` | Público |
| Registrarse | `POST /api/usuarios` | Público |
| Ver el menú | `GET /api/productos` · `GET /api/categorias/activas` | Público |
| Armar el carrito | `PUT /api/carrito/productos/{productoId}` · `GET /api/carrito` | Cliente |
| Confirmar pedido y pago simulado | `POST /api/checkout` | Cliente |
| Ver mis pedidos | `GET /api/pedidos/mios` | Cliente |
| Atender pedidos | `GET /api/pedidos` · `PUT /api/pedidos/{id}/estado` | Empleado y administrador |
| Inventario | `GET /api/inventarios` · `GET /api/inventarios/bajo-minimo` | Empleado y administrador |
| Reportes | `GET /api/reportes/ventas?periodo=DIA` | Empleado y administrador |
| Gestionar productos | `POST/PUT/DELETE /api/productos` | Administrador |
| Anular un pago | `DELETE /api/pagos/{id}` | Administrador |

Para probar la API sin la página web, usa la colección de Postman de
`postman/`, descrita en [Colección de Postman](#colección-de-postman). Su login
guarda el token solo y cada petición verifica la respuesta.

## Semana 2

- Endpoints con `GET`, `POST`, `PUT` y `DELETE`.
- `@RestController`, `@RequestMapping` y anotaciones de cada método HTTP.
- Recepción de identificadores mediante `@PathVariable`.
- Recepción de JSON mediante `@RequestBody`.
- Separación `Controller - Service - Repository`.
- Inyección de dependencias mediante constructor.

## Semana 3

- Ciclo TDD `Red - Green - Refactor`.
- Pruebas unitarias con JUnit.
- Repositorio simulado mediante Mockito.
- Pruebas de la capa Service.
- Pruebas de endpoints con MockMvc.

## Semana 6

- Persistencia mediante Spring Data JPA e Hibernate.
- Entidades `Producto`, `Usuario` y `Pedido` asociadas con sus tablas.
- Operaciones CRUD mediante `JpaRepository`.
- Consultas derivadas para usuarios y pedidos.
- PostgreSQL alojado en Supabase.
- H2 utilizado únicamente en las pruebas automáticas.

## Semana 7

- Consultas personalizadas JPQL mediante `@Query` y `@Param`.
- Búsqueda de productos por nombre y por stock disponible.
- Filtro por rango de precios con múltiples condiciones.
- Ordenamiento descendente por precio.
- Consulta sobre la relación `Pedido - DetallePedido - Producto`.
- Función de agregación `SUM` para obtener totales por estado.
- Creación de pedidos pendientes sin modificar el inventario.
- Confirmación mediante un pago simulado con `@Transactional`.
- Descuento de stock al aprobar el pago y rollback automático si no alcanza.

## Semana 8

- Seguridad mediante Spring Security.
- Inicio de sesión mediante `POST /api/auth/login`.
- Autenticación JWT con tokens Bearer firmados y con expiración.
- Contraseñas protegidas con BCrypt.
- Autorización por roles `CLIENTE`, `EMPLEADO` y `ADMINISTRADOR`.
- Respuestas estandarizadas `401 Unauthorized` y `403 Forbidden`.
- Un cliente solo puede consultar sus propios pedidos y pagos.
- Pruebas automáticas de autenticación, roles y propiedad de pedidos.

## Semana 12

- Frontend Angular con componentes independientes que consume la API REST.
- Sistema de rutas en `front-end/src/app/app.routes.ts` con carga diferida de cada vista.
- Navegación con `routerLink` y `router-outlet` en la zona del cliente y en el panel de gestión.
- Parámetros de ruta: `productos/:id`, `mis-pedidos/:id`, `gestion/pedidos/:id` y rutas de edición.
- Rutas hijas dentro de `/gestion`: productos, categorías, inventario, pedidos, pagos y usuarios.
- Navegación programática con `Router` después del login, del checkout y de guardar formularios.
- Comunicación padre → hijo con `input()` y hijo → padre con `output()`, equivalentes actuales de
  `@Input` y `@Output` con `EventEmitter`: `Inicio` → `CatalogoProductos` → `TarjetaProducto`.
- Comunicación entre hermanos mediante el padre: `FiltroCategorias` emite la categoría e `Inicio`
  actualiza los productos que recibe `CatalogoProductos`.
- Servicios compartidos `CarritoService` y `SesionService` para el carrito y la sesión.
- Guard de roles que orienta la navegación; el backend mantiene la autorización final.

## Semana 13

- Formularios reactivos (`ReactiveFormsModule`, `FormBuilder`, `FormGroup` y `FormControl`) en registro,
  inicio de sesión, checkout y los formularios de gestión de productos, categorías e inventario.
- Validadores incorporados: `required`, `email`, `minLength`, `maxLength`, `min` y `pattern`.
- Validador personalizado `noSoloEspacios` en `front-end/src/app/shared/validadores.ts`, que rechaza nombres,
  teléfonos y direcciones formados solo por espacios, igual que el backend.
- Validación cruzada `camposIguales` a nivel de `FormGroup`: el registro pide confirmar la contraseña y no
  se envía si no coincide. La confirmación no se envía al backend.
- Validación dinámica en el checkout: la dirección es obligatoria solo para entrega a domicilio.
- Mensajes específicos debajo de cada campo cuando el control está `invalid` y `touched`.
- Envío solo con datos válidos, botón bloqueado durante el envío y errores del servidor sin perder los
  datos escritos. Si el correo ya está registrado (409), el aviso aparece junto al campo Correo.

## Semana 14

- Consumo de la API REST con `HttpClient` y Observables tipados (`Producto`, `Pedido`, `Pago`, etc.).
- Servicios reutilizables en `front-end/src/app/services` (`CatalogoService`, `PedidosService`,
  `GestionService`, `CarritoService` y `SesionService`); los componentes no llaman a HTTP directamente.
- URL base centralizada en `API_URL` (`services/api.config.ts`), usada por los servicios, el interceptor y las
  imágenes.
- Operaciones CRUD: `GET` (menú, pedidos, inventario, pagos, usuarios), `POST` (login, registro, checkout,
  productos, categorías), `PUT` (productos, categorías, rol, stock mínimo, carrito) y `DELETE` (productos,
  categorías, carrito y fotos) con confirmación antes de eliminar.
- RxJS: el buscador del menú usa `debounceTime` y `switchMap` para cancelar la búsqueda anterior y consulta
  `GET /api/productos/buscar`.
- Estados de carga, lista vacía y error en las pantallas de gestión.
- Manejo de errores HTTP: mensajes propios para conexión, 401, 403 y 404, y botón Reintentar cuando no hay
  conexión o falla el servidor.
- Avisos de éxito (`AvisosService`) que aparecen solo cuando la API confirma la operación.
- Autenticación y autorización: el interceptor agrega `Authorization: Bearer` a las peticiones de la API y
  cierra la sesión ante un 401; las rutas se protegen por rol con `rolGuard`.

## Estilos con SASS

Los estilos están escritos en SCSS y organizados en parciales dentro de `front-end/src/styles/`:

| Archivo | Contenido |
| --- | --- |
| `_variables.scss` | Colores de marca, neutros y de estado, tipografía, medidas y el mapa `$puntos` de puntos de corte |
| `_mixins.scss` | `hasta(punto)` (media queries), `mayusculas`, `enlace-acento`, `borde-lateral`, `lista-limpia`, `lista-datos`, `contenedor`, `pagina-estado` y `formulario-acceso` |
| `_base.scss` | Reinicio, tipografía, foco visible y movimiento reducido |
| `_layout.scss` | Páginas, paneles, rejillas y tarjetas de resumen |
| `_formularios.scss` | Campos, validación (`.ng-invalid.ng-touched`), filtros y "Mostrar contraseña" |
| `_botones.scss` | `.boton` y sus variantes generadas con un mapa y `@each` |
| `_tablas.scss` | Tablas y su versión en tarjetas para el celular |
| `_utilidades.scss` | Estados, mensajes y contadores |

- `src/styles.scss` solo reúne los parciales con `@use`.
- `_variables.scss` y `_mixins.scss` no generan CSS. Cada componente los importa con
  `@use 'variables' as v;` y `@use 'mixins' as m;`: `angular.json` agrega `src/styles` en
  `stylePreprocessorOptions.includePaths`.
- Los componentes usan anidación y `&`, variables (`v.$rojo`), mixins con parámetros
  (`@include m.hasta(movil) { … }`) y `@each` sobre mapas: tipos de `etiqueta-estado`, estados del
  inventario e indicadores del resumen.

## Modelo de datos del sistema

| Tabla | Propósito |
|---|---|
| `categorias` | Clasificación del menú: hamburguesas, combos, piqueos, bebidas y postres |
| `productos` | Nombre, descripción, precio, categoría y stock disponible |
| `usuarios` | Cuenta, correo, contraseña BCrypt, teléfono, dirección, rol y estado |
| `pedidos` | Usuario cliente, dirección, teléfono, estado, subtotal, costo de entrega, total y fechas |
| `detalles_pedido` | Productos, cantidades, precios unitarios y subtotales del pedido |
| `pagos` | Pago simulado, método, estado, monto y fecha; solo puede existir uno por pedido |
| `inventarios` | Stock mínimo y fechas en que se detectó stock bajo o agotado |
| `imagenes_producto` | Una foto opcional por producto, guardada aparte como bytes y tipo de contenido |
| `carrito_items` | Productos, cantidades y fecha de agregado del carrito de cada cliente; uno por producto |

## Base de datos

La carpeta `database/` contiene los scripts para crear la base desde cero en
PostgreSQL o Supabase. Se ejecutan en este orden desde el SQL Editor de Supabase
(o con `psql`):

| Script | Qué hace |
|---|---|
| `database/01-esquema.sql` | Crea las 9 tablas con sus claves, relaciones, restricciones e índices |
| `database/02-datos-iniciales.sql` | Carga las 5 categorías, los 18 productos del menú, un stock mínimo para cada producto y las dos cuentas de demostración |
| `database/03-seguridad-supabase.sql` | Activa RLS y quita el acceso directo de los roles públicos de Supabase (ver la sección siguiente) |

Los tres scripts se pueden ejecutar más de una vez sin duplicar datos. El
esquema coincide exactamente con las entidades JPA: el backend arranca sobre él
con `spring.jpa.hibernate.ddl-auto=validate`. Con la configuración por defecto
(`update`), Hibernate también crea las tablas que falten al iniciar, así que el
paso 01 es opcional en una base vacía.

Las fotos de los productos no se cargan por SQL: están en `imagenes-productos/`
y se suben desde Gestión → Productos. Los scripts de `docs/` son las
migraciones que se aplicaron a la base existente de Supabase durante el
desarrollo; una base nueva no los necesita.

```powershell
docker run -d --name fastfood-db -e POSTGRES_PASSWORD=<clave> -e POSTGRES_DB=fastfood -p 5432:5432 postgres:16-alpine
```

```powershell
Get-Content database\01-esquema.sql, database\02-datos-iniciales.sql | docker exec -i fastfood-db psql -U postgres -d fastfood
```

El primer comando crea un PostgreSQL local con Docker y el segundo carga el
esquema y los datos. Después se configura en `.env` la conexión
`SUPABASE_DB_URL=jdbc:postgresql://localhost:5432/fastfood`, con usuario
`postgres` y la clave elegida.

## Reportes de ventas

Gestión → Reportes (administrador y empleado) muestra los pedidos pagados y
las ventas en soles con gráficos de barras (Chart.js), por día (últimos 14 días),
semana (12 semanas), mes (12 meses) o en total (todo el historial, mes a mes).
También permite buscar un día específico, hora por hora, o un mes específico,
día por día. Incluye el ticket promedio, los pedidos cancelados y un ranking de
productos con su propio gráfico de unidades vendidas. Los datos llegan ya sumados
desde `GET /api/reportes/ventas`, en dos consultas a la base.

## Fotos de productos

El administrador puede subir o reemplazar una imagen PNG, JPEG o WebP de hasta
2 MB con `PUT /api/productos/{id}/imagen` (form-data, campo `archivo`) y quitarla
con `DELETE` en la misma ruta. El cliente obtiene la imagen con `GET`. Cada
producto incluye en su JSON el campo de solo lectura `tieneImagen`; si es
`false`, Angular muestra directamente una ilustración de la categoría sin pedir
la foto. La respuesta de la imagen incluye un `ETag` y `Cache-Control: no-cache`:
el navegador conserva la foto y, si no cambió, el backend responde `304` sin
volver a enviarla. El contenido se guarda en `imagenes_producto`, separado de
`productos`, así que listar el menú no transporta los bytes de las fotos. La
tabla admite una foto por producto.

Antes de usar esta función en Supabase, ejecuta una vez
`docs/imagenes-producto-supabase.sql` en SQL Editor. Crea la tabla si todavía no
existe y bloquea el acceso directo de `anon` y `authenticated`; el backend
accede por su conexión PostgreSQL y aplica los permisos JWT. No hay que cambiar
el precio, stock ni los pedidos existentes. El tamaño del archivo también está
limitado en Spring Boot mediante la configuración multipart.

Las categorías `HAMBURGUESAS`, `COMBOS`, `PIQUEOS` y `BEBIDAS` se crean
automáticamente si todavía no existen. El stock actual permanece en
`productos`; `inventarios` guarda el límite mínimo utilizado para generar
alertas. Los productos nuevos reciben automáticamente una configuración de
inventario con mínimo `0`, que el administrador puede ajustar con
`PUT /api/inventarios/{id}`. Esto mantiene compatible el JSON actual de
creación de productos y permite registrar agotamiento desde stock `0`.

`fecha_stock_bajo` se registra al llegar a `stock <= stock_minimo` y
`fecha_agotado` al llegar a `stock = 0`; ambas se limpian al salir de su
respectivo estado. `fecha_actualizacion` corresponde a la configuración del
inventario, no al último movimiento de stock. Las fechas solo registran
cambios realizados a través de la API; modificar el stock directamente en
Supabase no las actualiza.

Antes de iniciar esta versión con Supabase, se puede ejecutar la migración
aditiva de `docs/inventario-fechas-supabase.sql`. Los productos que existían
antes del cambio necesitan una fila en `inventarios`, que se registra
manualmente en Supabase; la consulta final de ese script muestra cuáles faltan.
No se inventan fechas históricas que no se registraron. Después, el mínimo de
cada producto se puede ajustar desde Gestión → Inventario.

La tabla `clientes` fue unificada con `usuarios`. Todo registro público recibe
automáticamente el rol `CLIENTE`, aunque el JSON intente enviar otro rol. Los
roles permitidos son `CLIENTE`, `EMPLEADO` y `ADMINISTRADOR`; el cambio de rol
se realiza mediante un endpoint administrativo protegido con Spring Security.
Los visitantes no se almacenan en la base de datos.

Un usuario con rol `CLIENTE` puede crear todos los pedidos que desee. Un producto
con stock `0` no puede añadirse a un pedido: la API informa que está agotado.
Cada pedido válido se guarda inicialmente con estado `PENDIENTE` y todavía no
descuenta stock. Al
registrar su pago simulado, el sistema comprueba el monto y la disponibilidad de
todos los productos. Si todo es correcto, guarda el pago como `APROBADO`, cambia
el pedido a `CONFIRMADO` y descuenta el stock dentro de una misma transacción. Si
falta stock, responde `409 Conflict` y no guarda ningún cambio.

## Estructura

```text
Navegador con Angular (front-end, puerto 4200)
    -> Proxy de desarrollo /api
    -> Filtro JWT de Spring Security
    -> Controller
    -> Service
    -> Repository
    -> JPQL / Spring Data JPA
    -> Hibernate
    -> Session Pooler de Supabase (puerto 5432)
    -> PostgreSQL
```

## Ejecutar la aplicación

Cada integrante debe obtener en Supabase la conexión `Session pooler` del
puerto `5432`. Después debe copiar la plantilla `.env.example` con el nombre
`.env`:

```powershell
Copy-Item .env.example .env
```

En `.env` se reemplazan los tres valores de ejemplo con el host, usuario y
contraseña reales. Los datos exactos deben copiarse desde la opción `Connect`
del proyecto de Supabase. Spring Boot importa automáticamente este archivo al
iniciar la aplicación.

Para crear o actualizar automáticamente el administrador inicial y firmar los
tokens JWT, también se configuran estas variables en `.env`:

```properties
APP_ADMIN_EMAIL=admin@fastfood.com
APP_ADMIN_PASSWORD=una-clave-segura
JWT_SECRET=una-clave-aleatoria-de-32-caracteres-o-mas
JWT_ISSUER=fast-food-api
JWT_EXPIRATION_MINUTES=60
```

Las consultas SQL de Hibernate no se imprimen en la terminal por defecto. Para
verlas durante una depuración se agrega `JPA_SHOW_SQL=true` en `.env`.

En PowerShell se puede generar una clave JWT segura con este comando:

```powershell
[Convert]::ToBase64String([Security.Cryptography.RandomNumberGenerator]::GetBytes(48))
```

El archivo `.env` está excluido de Git y nunca debe compartirse ni subirse al
repositorio. Solamente `.env.example`, que no contiene secretos, se mantiene en
GitHub.

Después se inicia el backend:

```powershell
.\mvnw.cmd spring-boot:run
```

La API se ejecuta en `http://localhost:8080`.

Con el backend iniciado, se inicia el frontend desde la carpeta `front-end`:

```powershell
cd front-end
npm install
npm start
```

La aplicación se abre en `http://localhost:4200`. El proxy de desarrollo envía
las solicitudes `/api` al backend, por lo que el navegador nunca conoce las
credenciales de Supabase. El detalle del frontend está en
[front-end/README.md](front-end/README.md).

En Postman primero se envía el correo y la contraseña a
`POST /api/auth/login`. La respuesta contiene un token que se coloca en
`Authorization > Bearer Token` para consumir los endpoints protegidos. Las
consultas `GET` de productos y categorías, el registro público
`POST /api/usuarios` y el login no requieren autenticación previa.

Permisos principales:

| Rol | Acceso |
|---|---|
| Público | Consultar productos y categorías; registrar un usuario cliente |
| `CLIENTE` | Crear y consultar sus propios pedidos; registrar y consultar sus pagos |
| `EMPLEADO` | Consultar y gestionar pedidos e inventario |
| `ADMINISTRADOR` | Gestionar usuarios, roles, catálogo, pedidos, pagos e inventario |

## Seguridad de las tablas en Supabase (RLS)

El Security Advisor de Supabase detectó inicialmente siete tablas del esquema
`public` sin Row Level Security (RLS): `categorias`, `usuarios`,
`detalles_pedido`, `productos`, `inventarios`, `pagos` y `pedidos`.

RLS protege el acceso realizado mediante la API REST o GraphQL automática de
Supabase. Esta protección es distinta de Spring Security: Spring Security
controla quién puede utilizar los endpoints del backend, mientras que RLS
controla qué filas pueden consultarse directamente mediante la API de
Supabase.

El frontend de este proyecto no debe conectarse directamente a las tablas. El
flujo permitido es:

```text
Frontend -> API Spring Boot -> Spring Security -> JPA/Hibernate -> Supabase PostgreSQL
```

Para activar RLS y evitar el acceso directo con los roles públicos de Supabase,
se ejecuta una sola vez el siguiente código desde el SQL Editor del proyecto:

```sql
ALTER TABLE public.categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.detalles_pedido ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pagos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carrito_items ENABLE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES
ON ALL TABLES IN SCHEMA public
FROM anon, authenticated;

REVOKE ALL PRIVILEGES
ON ALL SEQUENCES IN SCHEMA public
FROM anon, authenticated;
```

Cada instrucción cumple la siguiente función:

- `ENABLE ROW LEVEL SECURITY` activa la protección por filas en cada tabla.
- El primer `REVOKE` retira a los roles `anon` y `authenticated` el acceso
  directo a las tablas mediante la API de Supabase.
- El segundo `REVOKE` impide que esos roles utilicen directamente las
  secuencias que generan los identificadores de las tablas.

Con esta configuración:

- Nadie puede consultar o modificar las tablas utilizando solamente la clave
  pública de Supabase.
- Los usuarios deben pasar por la API de Spring Boot.
- Spring Security continúa aplicando los roles y permisos del sistema.
- La conexión JDBC del backend continúa funcionando porque utiliza el usuario
  propietario de PostgreSQL configurado mediante variables de entorno, que
  normalmente no queda restringido por RLS.

Las credenciales de PostgreSQL nunca deben colocarse en este archivo ni
publicarse en GitHub. actualmente ese acceso directo no forma parte de la arquitectura.

## Endpoints

| Método | Ruta | Operación |
|---|---|---|
| POST | `/api/auth/login` | Validar credenciales y generar un token JWT |
| GET | `/api/productos` | Listar productos |
| GET | `/api/productos/{id}` | Buscar por identificador |
| POST | `/api/productos` | Registrar un producto |
| PUT | `/api/productos/{id}` | Actualizar un producto; `?stockAnterior=...` opcional rechaza con `409` si una venta cambió el stock mientras se editaba |
| DELETE | `/api/productos/{id}` | Eliminar un producto |
| GET | `/api/productos/buscar?nombre=...` | JPQL: buscar por nombre |
| GET | `/api/productos/disponibles` | JPQL: buscar con stock |
| GET | `/api/productos/rango-precios?minimo=...&maximo=...` | JPQL: filtrar por rango y stock |
| GET | `/api/productos/ordenados-precio` | JPQL: ordenar por precio |
| PUT | `/api/productos/{id}/descontar-stock?cantidad=...` | Actualización transaccional de stock |
| GET | `/api/productos/{id}/imagen` | Obtener la foto del producto (público) |
| PUT/DELETE | `/api/productos/{id}/imagen` | Subir, reemplazar o quitar la foto (administrador) |
| GET | `/api/pedidos` | Listar pedidos |
| GET | `/api/pedidos/{id}` | Buscar pedido por identificador |
| POST | `/api/pedidos` | Registrar un pedido |
| PUT | `/api/pedidos/{id}` | Actualizar un pedido |
| DELETE | `/api/pedidos/{id}` | Eliminar un pedido |
| GET | `/api/pedidos/usuario/{usuarioId}` | Buscar pedidos por usuario |
| GET | `/api/pedidos/mios` | Consultar los pedidos del usuario autenticado |
| GET | `/api/pedidos/estado/{estado}` | Buscar pedidos por estado |
| POST | `/api/pedidos/procesar` | Crear un pedido pendiente con sus productos, sin descontar stock |
| GET | `/api/pedidos/{id}/detalles` | JPQL: consultar relación con detalles |
| GET | `/api/pedidos/total-por-estado/{estado}` | JPQL: sumar total por estado |
| GET/POST | `/api/categorias` | Listar o registrar categorías |
| GET | `/api/categorias/activas` | Listar categorías disponibles |
| GET/PUT/DELETE | `/api/categorias/{id}` | Consultar, actualizar o eliminar una categoría |
| GET/POST | `/api/usuarios` | Listar o registrar usuarios |
| GET/PUT/DELETE | `/api/usuarios/{id}` | Consultar, actualizar o eliminar un usuario |
| PUT | `/api/usuarios/{id}/rol` | Cambiar el rol desde la operación administrativa |
| GET | `/api/usuarios/correo?correo=...` | Buscar usuario por correo |
| GET | `/api/usuarios/rol/{rol}` | Buscar usuarios por rol |
| GET/POST | `/api/pagos` | Listar pagos o confirmar un pedido mediante un pago simulado |
| GET/PUT/DELETE | `/api/pagos/{id}` | Consultar o actualizar un pago; eliminarlo lo anula: devuelve el stock y deja el pedido `CANCELADO` |
| GET | `/api/pagos/pedido/{pedidoId}` | Consultar el pago de un pedido |
| GET/POST | `/api/inventarios` | Listar o configurar inventarios |
| GET/PUT/DELETE | `/api/inventarios/{id}` | Consultar, actualizar o eliminar una configuración |
| GET | `/api/inventarios/producto/{productoId}` | Consultar inventario por producto |
| GET | `/api/inventarios/bajo-minimo` | Listar productos cuyo stock llegó al mínimo |
| PUT | `/api/inventarios/{id}/stock` | Agregar (`{"cantidad": 10}`) o quitar (`{"cantidad": -3}`) unidades del stock; empleado o administrador; hasta 1000 por ajuste y nunca por debajo de 0 |
| GET | `/api/carrito` | Consultar la selección guardada del cliente y la fecha en que agregó cada producto |
| POST | `/api/carrito/importar` | Asociar al cliente autenticado la selección conservada por el navegador invitado |
| PUT | `/api/carrito/productos/{productoId}` | Establecer la cantidad de un producto en el carrito |
| DELETE | `/api/carrito/productos/{productoId}` | Quitar un producto del carrito |
| POST | `/api/checkout` | Confirmar pedido y pago simulado, descontar stock y vaciar carrito en una transacción |
| PUT | `/api/pedidos/{id}/estado` | Avanzar el pedido: `CONFIRMADO` → `EN_PREPARACION` → `LISTO` → `ENTREGADO` (empleado o administrador) |
| GET | `/api/reportes/ventas?periodo=DIA\|SEMANA\|MES\|TOTAL` | Pedidos, ventas y unidades por producto agrupados por periodo (empleado o administrador) |
| GET | `/api/reportes/ventas?periodo=FECHA&fecha=AAAA-MM-DD` | Un día específico, hora por hora |
| GET | `/api/reportes/ventas?periodo=MES_ELEGIDO&fecha=AAAA-MM` | Un mes específico, día por día |

### Carrito y confirmación del pedido

El carrito de una cuenta se guarda en `carrito_items` con su `fecha_agregado`.
Mientras el visitante no inicia sesión, Angular guarda su selección en el
`localStorage` del navegador. Después del login como cliente, Angular envía esa
selección a `POST /api/carrito/importar` con el JWT, borra la copia local al
recibir la respuesta correcta y consulta `GET /api/carrito`. La importación
conserva la mayor cantidad por producto para que un reintento no duplique
unidades.

Ejemplo de importación (fecha local del momento en que se agregó al carrito):

```json
[
  {"productoId": 2, "cantidad": 2, "fechaAgregado": "2026-10-10T14:30:00"}
]
```

Mientras los productos están en el carrito no existe pedido ni se descuenta
stock. `POST /api/checkout` requiere un cliente autenticado y este cuerpo:

```json
{
  "tipoEntrega": "RECOJO",
  "direccionEntrega": null,
  "observaciones": "Sin cebolla",
  "metodoPago": "YAPE",
  "referenciaPrueba": "DEMO-APROBADO"
}
```

También se acepta `TARJETA`. `DEMO-APROBADO` es únicamente un marcador de
prueba: no se solicita ni almacena número de tarjeta, CVV, clave de Yape o dinero
real. Al confirmar, la API vuelve a comprobar el stock y el precio del servidor;
si alcanza, guarda pedido `CONFIRMADO`, pago `APROBADO`, detalles y descuento de
stock en una sola transacción. Si falta stock, conserva el carrito y no registra
pedido ni pago. La `fechaAgregado` corresponde al carrito; la `fechaPedido` se
genera al confirmar el pago simulado. Los endpoints previos
`/api/pedidos/procesar` y `/api/pagos` se mantienen para no romper las pruebas e
integraciones anteriores, pero el flujo nuevo debe usar `/api/checkout`.

La tabla nueva se crea mediante la configuración JPA actual. Después de
crearla, hay que aplicar RLS y revocar el acceso de `anon` y `authenticated`
en Supabase. El script `docs/carrito-checkout-supabase.sql` también permite
crear la tabla manualmente y aplicar estas restricciones en un solo paso.

Ejemplo de producto:

```json
{
  "nombre": "Hamburguesa clásica",
  "descripcion": "Hamburguesa de carne con queso y verduras",
  "precio": 12.50,
  "stock": 20,
  "categoria": "HAMBURGUESAS"
}
```

La colección de Postman de la sección [Colección de Postman](#colección-de-postman)
cubre todos estos endpoints con pruebas automáticas. Las solicitudes manuales
anteriores siguen en `requests.http` (formato VS Code REST Client).

## Creación y edición de pedidos por la API

Angular utiliza `/api/checkout` para confirmar el carrito y su pago simulado.
Las rutas de creación anteriores siguen disponibles, pero siempre generan
pedidos `PENDIENTE` con productos. `POST /api/pedidos` recibe este cuerpo:

```json
{
  "usuario": { "id": 3 },
  "tipoEntrega": "RECOJO",
  "observaciones": "Sin cebolla",
  "detalles": [
    { "productoId": 2, "cantidad": 2 }
  ]
}
```

Los identificadores del ejemplo deben reemplazarse por un cliente y un producto
existentes. Un cliente solo puede crear pedidos para su propia cuenta.
`POST /api/pedidos/procesar` utiliza los mismos detalles y entrega, con
`usuarioId` en lugar de `usuario`. Ambas rutas calculan los precios y totales
desde el catálogo. El costo de entrega actual es `0`, igual que en el checkout;
los importes, estados, fechas e identificadores del pedido enviados en el JSON
no se utilizan. Los pedidos pendientes no reservan ni descuentan stock.

La confirmación se realiza mediante el pago simulado de `/api/pagos` o a través
del checkout. El pago comprueba los productos y la disponibilidad antes de
confirmar y descontar stock. La creación sin productos devuelve `400`.

`PUT /api/pedidos/{id}` permite al administrador o al empleado editar únicamente
teléfono, tipo de entrega, dirección y observaciones. Los datos omitidos se
conservan; para recojo se limpia la dirección de entrega. Esta operación no
cambia el cliente, los productos, el estado, el precio histórico, los importes
ni la fecha de creación del pedido. No es una ruta de confirmación ni de cambio
a preparación o entrega.

## Ejecutar las pruebas

```powershell
.\mvnw.cmd test
```

Las pruebas de Service utilizan JUnit y Mockito, y las pruebas de Controller
utilizan MockMvc. Las pruebas de integración verifican login, generación y
validación de JWT, tokens alterados o vencidos, respuestas `401` y `403`, roles,
consultas JPQL, commit y rollback. Durante las pruebas se utiliza una base H2 en
memoria, por lo que no requieren las credenciales de Supabase.

Para asegurar que las pruebas no lean el archivo `.env`, se puede ejecutar:

```powershell
.\mvnw.cmd "-Dspring.config.import=" test
```

Las pruebas y la compilación del frontend se ejecutan desde `front-end`:

```powershell
npm test -- --watch=false
npm run build
```

### Colección de Postman

`postman/collections/Fast-Food-API.postman_collection.json` contiene 71
peticiones en 9 carpetas, en el orden de uso real del sistema:

1. **Autenticación:** login, contraseña incorrecta y ruta protegida sin token.
2. **Catálogo público:** productos, categorías y consultas JPQL.
3. **Gestión del catálogo:** CRUD de productos y categorías.
4. **Usuarios y roles:** registro, cambio de rol y permisos.
5. **Carrito y checkout.**
6. **Pedidos:** cambios de estado, pedido pendiente y pago simulado.
7. **Inventario.**
8. **Reportes de ventas.**
9. **Limpieza.**

Cada petición tiene pruebas automáticas (código de respuesta, datos y permisos),
y los tokens e identificadores pasan solos de una petición a la siguiente. La
colección crea sus propios datos con correos únicos, así que se puede ejecutar
varias veces.

Para usarla en Postman:

1. Importa la colección y el entorno de `postman/environments/`:
   - **Fast Food - Local:** `http://localhost:8080`;
   - **Fast Food - Render:** la aplicación desplegada.
2. En el entorno, completa `adminEmail` y `adminPassword` con la cuenta de administrador.
3. Ejecuta la colección completa con el Runner.

También se puede ejecutar desde la terminal con Newman:

```powershell
npx newman run postman/collections/Fast-Food-API.postman_collection.json -e postman/environments/Fast-Food-Local.postman_environment.json --env-var "adminEmail=<correo>" --env-var "adminPassword=<clave>"
```

La colección escribe datos de prueba (un cliente, un empleado, pedidos y un
producto que luego elimina). Para no mezclarlos con los datos reales, conviene
ejecutarla completa contra una base local. Contra Render, la carpeta
"2. Catálogo público" solo lee datos. Los resultados de cada ejecución están en
[`evidencias/`](evidencias/README.md).

Los problemas encontrados en la revisión del proyecto y el estado de cada
corrección se registran en [revisiones del proyecto.md](revisiones%20del%20proyecto.md).
