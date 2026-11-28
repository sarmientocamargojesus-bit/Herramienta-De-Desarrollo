-- =====================================================================
-- Fast Food: seguridad de las tablas en Supabase (Row Level Security).
--
-- El frontend nunca consulta las tablas directamente: todo pasa por la API de Spring Boot
-- (Frontend → Spring Security → JPA → PostgreSQL). Este script activa RLS y quita a los
-- roles públicos de Supabase (anon y authenticated) el acceso directo a tablas y secuencias,
-- así nadie puede leerlas ni modificarlas solo con la clave pública del proyecto.
-- La conexión JDBC del backend usa el usuario propietario, que no queda restringido.
--
-- Ejecutar una vez desde el SQL Editor de Supabase, después de 01-esquema.sql.
-- En un PostgreSQL sin esos roles (por ejemplo, uno local) solo activa RLS.
-- =====================================================================

ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE categorias ENABLE ROW LEVEL SECURITY;
ALTER TABLE productos ENABLE ROW LEVEL SECURITY;
ALTER TABLE imagenes_producto ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE pedidos ENABLE ROW LEVEL SECURITY;
ALTER TABLE detalles_pedido ENABLE ROW LEVEL SECURITY;
ALTER TABLE pagos ENABLE ROW LEVEL SECURITY;
ALTER TABLE carrito_items ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon')
       AND EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM anon, authenticated;
        REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM anon, authenticated;
    END IF;
END $$;
