-- =====================================================================
-- Fast Food: datos iniciales para una base nueva.
--
-- Carga las categorías y el menú actual (18 productos), un stock mínimo para cada
-- producto y dos cuentas de demostración. Ejecutar después de 01-esquema.sql.
-- Es seguro ejecutarlo dos veces: no duplica filas.
--
-- Cuentas de demostración (solo para probar; ver la sección "Credenciales de prueba"
-- del README para sus contraseñas):
--   cliente.demo@fastfood.pe   → rol CLIENTE
--   empleado.demo@fastfood.pe  → rol EMPLEADO
-- Las contraseñas se guardan solo como hash BCrypt. La cuenta de ADMINISTRADOR no está
-- aquí: el backend la crea al arrancar con APP_ADMIN_EMAIL y APP_ADMIN_PASSWORD.
--
-- Las fotos de los productos no se cargan por SQL: se suben desde Gestión → Productos
-- (los archivos están en la carpeta imagenes-productos/).
-- =====================================================================

BEGIN;

INSERT INTO categorias (nombre, descripcion, activo) VALUES
    ('HAMBURGUESAS', 'Hamburguesas del menú', TRUE),
    ('COMBOS', 'Combos de productos', TRUE),
    ('PIQUEOS', 'Piqueos y acompañamientos', TRUE),
    ('BEBIDAS', 'Bebidas del menú', TRUE),
    ('POSTRES', 'Postres del menú', TRUE)
ON CONFLICT (nombre) DO NOTHING;

INSERT INTO productos (nombre, descripcion, precio, stock, categoria, categoria_id)
SELECT d.nombre, d.descripcion, d.precio, d.stock, c.nombre, c.id
FROM (VALUES
    ('Burger Brava', 'Doble carne, cheddar y salsa de la casa', 24.90, 20, 'HAMBURGUESAS'),
    ('Burger Criolla', 'Carne, queso, huevo y ají de casa', 22.90, 19, 'HAMBURGUESAS'),
    ('Burger Andina', 'Carne, queso, cebolla caramelizada y salsa de la casa', 23.90, 20, 'HAMBURGUESAS'),
    ('Burger BBQ', 'Carne, queso, tocino y salsa BBQ', 26.90, 17, 'HAMBURGUESAS'),
    ('Combo Clásico', 'Hamburguesa, papas y bebida', 29.90, 14, 'COMBOS'),
    ('Combo Personal', 'Hamburguesa clásica, papas y bebida personal', 29.90, 14, 'COMBOS'),
    ('Combo Doble', 'Dos hamburguesas, dos papas y dos bebidas', 54.90, 11, 'COMBOS'),
    ('Combo Familiar', 'Cuatro hamburguesas, papas familiares y cuatro bebidas', 99.90, 7, 'COMBOS'),
    ('Papas Fuego', 'Papas con cheddar y toque picante', 12.90, 25, 'PIQUEOS'),
    ('Papas Clásicas', 'Porción de papas fritas con sal', 9.90, 30, 'PIQUEOS'),
    ('Nuggets Crocantes', 'Seis nuggets de pollo con salsa', 14.90, 25, 'PIQUEOS'),
    ('Aros de Cebolla', 'Porción de aros de cebolla crujientes', 11.90, 22, 'PIQUEOS'),
    ('Cola Grande', 'Bebida gaseosa de 500 ml', 6.90, 30, 'BEBIDAS'),
    ('Limonada Iqueña', 'Limonada fresca con hierbabuena', 7.90, 30, 'BEBIDAS'),
    ('Chicha Morada', 'Vaso de chicha morada de 500 ml', 7.90, 30, 'BEBIDAS'),
    ('Maracuyá Helado', 'Vaso de refresco de maracuyá de 500 ml', 7.90, 30, 'BEBIDAS'),
    ('Agua Mineral', 'Botella de agua mineral de 500 ml', 4.90, 40, 'BEBIDAS'),
    ('Cheesecake de Fresa', 'Cheesecake de tres leches con fresas', 10.50, 5, 'POSTRES')
) AS d (nombre, descripcion, precio, stock, categoria)
JOIN categorias c ON c.nombre = d.categoria
WHERE NOT EXISTS (SELECT 1 FROM productos p WHERE p.nombre = d.nombre);

-- Stock mínimo de 5 unidades para cada producto que aún no tenga uno configurado.
INSERT INTO inventarios (producto_id, stock_minimo, fecha_actualizacion)
SELECT p.id, 5, CURRENT_TIMESTAMP
FROM productos p
WHERE NOT EXISTS (SELECT 1 FROM inventarios i WHERE i.producto_id = p.id);

-- Cuentas de demostración (hash BCrypt de su contraseña de prueba).
INSERT INTO usuarios (nombre, correo, contrasena_hash, telefono, direccion, rol, activo) VALUES
    ('Cliente Demo', 'cliente.demo@fastfood.pe', '$2a$10$H6jdh.cB5.3RiMzUju/PFemaWIoB8LDZz9wNnOMdhbS9VA6ha8IgW', '900000001', 'Av. Demostración 123, Lima', 'CLIENTE', TRUE),
    ('Empleado Demo', 'empleado.demo@fastfood.pe', '$2a$10$QFXt4KxVBKES/c0pc4C4JuzjN2HQyyCgcVVO323LiD2sDfQo1mUlO', '900000002', NULL, 'EMPLEADO', TRUE)
ON CONFLICT (correo) DO NOTHING;

COMMIT;
