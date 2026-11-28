# Evidencias de funcionamiento y pruebas

Generadas el 27 de noviembre de 2026 sobre el código de la rama `main` (resultados de las pruebas actualizados con el ajuste de stock desde Inventario).

## Resultados de las pruebas

| Archivo | Qué prueba | Resultado |
|---|---|---|
| [pruebas-backend.txt](pruebas-backend.txt) | Pruebas del backend con JUnit 5, Mockito y MockMvc sobre H2 en memoria: servicios, controladores, seguridad JWT por rol, transacciones de stock, checkout, pagos y reportes | **154 pruebas, 0 fallas** |
| [pruebas-frontend.txt](pruebas-frontend.txt) | Pruebas del frontend Angular con Vitest: componentes, servicios, guardas, interceptor, formularios y reportes | **192 pruebas en 54 archivos, 0 fallas** |
| [pruebas-api-postman.txt](pruebas-api-postman.txt) | Colección completa de Postman ejecutada con Newman contra el backend local, sobre una base PostgreSQL creada con los scripts de `database/` | **71 peticiones, 119 verificaciones, 0 fallas** |
| [pruebas-api-render.txt](pruebas-api-render.txt) | Carpeta "Catálogo público" de la misma colección contra la aplicación desplegada en Render (solo lectura) | **10 peticiones, 19 verificaciones, 0 fallas** |

La colección de Postman crea sus propios datos con correos únicos, así que puede ejecutarse varias veces sobre la misma base.

La base de la prueba local se creó con `database/01-esquema.sql` y `database/02-datos-iniciales.sql`, y el backend arrancó con `spring.jpa.hibernate.ddl-auto=validate`: Hibernate confirmó que el esquema coincide con las entidades.

## Capturas de la aplicación

Capturas 01 a 13: aplicación local (frontend Angular y backend Spring Boot) conectada a la base de prueba con el menú real y sus fotos. Capturas 14 y 15: aplicación desplegada en <https://fast-food-pamk.onrender.com>.

| Captura | Muestra |
|---|---|
| [01-inicio](capturas/01-inicio.png) | Página de inicio completa: portada, categorías, favoritos, combos, menú, cómo pedir y preguntas frecuentes |
| [02-detalle-producto](capturas/02-detalle-producto.png) | Detalle de un producto con su foto, precio, stock y selector de cantidad |
| [03-carrito-visitante](capturas/03-carrito-visitante.png) | Carrito de un visitante sin sesión (se guarda en el navegador) |
| [04-iniciar-sesion](capturas/04-iniciar-sesion.png) | Inicio de sesión |
| [05-checkout-cliente](capturas/05-checkout-cliente.png) | Confirmación del pedido del cliente con pago simulado |
| [06-mis-pedidos-cliente](capturas/06-mis-pedidos-cliente.png) | Pedidos del cliente con su estado |
| [07-panel-resumen](capturas/07-panel-resumen.png) | Panel del administrador: ventas, últimos pedidos y productos por reponer |
| [08-reportes-diario](capturas/08-reportes-diario.png) | Reportes: pedidos y ventas de los últimos 14 días y ventas por producto |
| [09-reportes-un-dia-por-hora](capturas/09-reportes-un-dia-por-hora.png) | Reportes: búsqueda de un día específico, por hora |
| [10-gestion-pedidos](capturas/10-gestion-pedidos.png) | Gestión de pedidos con filtros y cambio de estado |
| [11-gestion-inventario](capturas/11-gestion-inventario.png) | Inventario con stock mínimo y alertas |
| [12-gestion-productos](capturas/12-gestion-productos.png) | Gestión de productos (solo administrador) |
| [13-panel-empleado-reportes](capturas/13-panel-empleado-reportes.png) | El empleado ve Reportes, pero no la sección de Administración |
| [14-render-inicio](capturas/14-render-inicio.png) | Aplicación desplegada en Render |
| [15-render-api-productos](capturas/15-render-api-productos.png) | API desplegada respondiendo `GET /api/productos` |

## Cómo repetir las pruebas

```powershell
.\mvnw.cmd test
```

```powershell
cd front-end; npx ng test --watch=false
```

```powershell
npx newman run postman/collections/Fast-Food-API.postman_collection.json -e postman/environments/Fast-Food-Local.postman_environment.json --env-var "adminEmail=<correo>" --env-var "adminPassword=<clave>"
```
