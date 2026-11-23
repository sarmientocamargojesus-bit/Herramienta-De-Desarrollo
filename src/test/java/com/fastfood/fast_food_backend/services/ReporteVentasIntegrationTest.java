package com.fastfood.fast_food_backend.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import com.fastfood.fast_food_backend.dto.ReporteVentasResponse;
import com.fastfood.fast_food_backend.dto.ReporteVentasResponse.PeriodoVentas;
import com.fastfood.fast_food_backend.dto.ReporteVentasResponse.ProductoVentas;
import com.fastfood.fast_food_backend.entities.DetallePedido;
import com.fastfood.fast_food_backend.entities.Pedido;
import com.fastfood.fast_food_backend.entities.Producto;
import com.fastfood.fast_food_backend.entities.Usuario;
import com.fastfood.fast_food_backend.repositories.PedidoRepository;
import com.fastfood.fast_food_backend.repositories.ProductoRepository;
import com.fastfood.fast_food_backend.repositories.UsuarioRepository;
import com.jayway.jsonpath.JsonPath;

/** Reporte de ventas del panel: agrupación por día, semana y mes, y quién puede verlo. */
@SpringBootTest
@AutoConfigureMockMvc
class ReporteVentasIntegrationTest {

    // Domingo: su semana empieza el lunes 16 de noviembre.
    private static final LocalDate HOY = LocalDate.of(2026, 11, 22);

    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private UsuarioRepository usuarios;
    @Autowired private ProductoRepository productos;
    @Autowired private PedidoRepository pedidos;
    @Autowired private PasswordEncoder passwordEncoder;
    @Autowired private ReporteService reporteService;

    private Usuario cliente;
    private Producto burger;
    private Producto cola;

    @BeforeEach
    void preparar() {
        for (String tabla : List.of("pagos", "carrito_items", "detalles_pedido", "imagenes_producto",
                "inventarios", "pedidos", "productos", "usuarios")) {
            jdbc.update("DELETE FROM " + tabla);
        }
        cliente = usuario("cliente.reporte@fastfood.test", "CLIENTE");
        usuario("empleado.reporte@fastfood.test", "EMPLEADO");
        usuario("admin.reporte@fastfood.test", "ADMINISTRADOR");
        burger = producto("Burger Brava", "HAMBURGUESAS");
        cola = producto("Cola Grande", "BEBIDAS");

        pedido(HOY.atTime(10, 0), "CONFIRMADO", "50.00", linea(burger, 2, "40.00"), linea(cola, 1, "10.00"));
        pedido(HOY.minusDays(1).atTime(20, 30), "ENTREGADO", "20.00", linea(burger, 1, "20.00"));
        // No cuentan como venta: el cancelado solo suma en "cancelados" y el pendiente no aparece.
        pedido(HOY.atTime(12, 0), "CANCELADO", "99.00", linea(burger, 5, "99.00"));
        pedido(HOY.atTime(13, 0), "PENDIENTE", "15.00", linea(cola, 3, "15.00"));
        // Fuera de los últimos 14 días, pero dentro de los últimos 12 meses.
        pedido(LocalDateTime.of(2026, 10, 1, 9, 0), "LISTO", "30.00", linea(cola, 3, "30.00"));
    }

    @Test
    void agrupaPorDiaSoloLosPedidosPagados() {
        ReporteVentasResponse reporte = reporteService.ventas("DIA", HOY);

        assertEquals(14, reporte.periodos().size());
        assertEquals(LocalDate.of(2026, 11, 9), reporte.desde());
        assertEquals(HOY, reporte.hasta());
        PeriodoVentas hoy = reporte.periodos().get(13);
        assertEquals(1, hoy.pedidos());
        assertEquals(0, new BigDecimal("50.00").compareTo(hoy.ventas()));
        assertEquals(1, hoy.cancelados());
        assertEquals(1, reporte.periodos().get(12).pedidos());

        // Ordenados por monto vendido: la burger (60) antes que la cola (10). El pedido de octubre no entra.
        ProductoVentas primero = reporte.productos().get(0);
        assertEquals("Burger Brava", primero.nombre());
        assertEquals("HAMBURGUESAS", primero.categoria());
        assertEquals(3, primero.unidades());
        assertEquals(0, new BigDecimal("60.00").compareTo(primero.ventas()));
        assertEquals(2L, primero.unidadesPorPeriodo().get(13));
        assertEquals(1L, primero.unidadesPorPeriodo().get(12));
        assertEquals(1, reporte.productos().get(1).unidades());
        assertEquals(2, reporte.productos().size());
    }

    @Test
    void agrupaPorSemanaDeLunesADomingoYPorMes() {
        ReporteVentasResponse semanal = reporteService.ventas("semana", HOY);
        PeriodoVentas estaSemana = semanal.periodos().get(11);
        assertEquals(LocalDate.of(2026, 11, 16), estaSemana.inicio());
        assertEquals(HOY, estaSemana.fin());
        assertEquals(2, estaSemana.pedidos());
        assertEquals(12, semanal.periodos().size());

        ReporteVentasResponse mensual = reporteService.ventas("MES", HOY);
        assertEquals(LocalDate.of(2025, 12, 1), mensual.desde());
        assertEquals(LocalDate.of(2026, 11, 30), mensual.hasta());
        assertEquals(2, mensual.periodos().get(11).pedidos());
        assertEquals(1, mensual.periodos().get(10).pedidos());
        // La cola suma 1 unidad de noviembre y 3 de octubre.
        ProductoVentas colaMensual = mensual.productos().get(1);
        assertEquals("Cola Grande", colaMensual.nombre());
        assertEquals(4, colaMensual.unidades());
        assertEquals(3L, colaMensual.unidadesPorPeriodo().get(10));
        assertEquals(1L, colaMensual.unidadesPorPeriodo().get(11));
    }

    @Test
    void elTotalVaMesAMesDesdeElPrimerPedido() {
        // Un pedido de hace más de 12 meses: no entra en "Mensual", pero sí en "Total".
        pedido(LocalDateTime.of(2025, 6, 15, 18, 0), "ENTREGADO", "40.00", linea(burger, 2, "40.00"));

        ReporteVentasResponse total = reporteService.ventas("TOTAL", HOY);

        assertEquals("TOTAL", total.periodo());
        assertEquals(LocalDate.of(2025, 6, 1), total.desde());
        assertEquals(LocalDate.of(2026, 11, 30), total.hasta());
        assertEquals(18, total.periodos().size());
        assertEquals(1, total.periodos().get(0).pedidos());
        assertEquals(4, total.periodos().stream().mapToLong(PeriodoVentas::pedidos).sum());
        assertEquals(1, total.periodos().stream().mapToLong(PeriodoVentas::cancelados).sum());
        ProductoVentas burgerTotal = total.productos().get(0);
        assertEquals("Burger Brava", burgerTotal.nombre());
        assertEquals(5, burgerTotal.unidades());
        assertEquals(0, new BigDecimal("100.00").compareTo(burgerTotal.ventas()));
        assertEquals(12, reporteService.ventas("MES", HOY).periodos().size());
    }

    @Test
    void sinPedidosElTotalMuestraSoloElMesActual() {
        jdbc.update("DELETE FROM detalles_pedido");
        jdbc.update("DELETE FROM pedidos");

        ReporteVentasResponse total = reporteService.ventas("TOTAL", HOY);

        assertEquals(1, total.periodos().size());
        assertEquals(LocalDate.of(2026, 11, 1), total.desde());
        assertEquals(0, total.productos().size());
    }

    @Test
    void unDiaElegidoSeRevisaHoraPorHoraSinMezclarOtrosDias() {
        ReporteVentasResponse dia = reporteService.ventas("FECHA", "2026-11-22", HOY);

        assertEquals("FECHA", dia.periodo());
        assertEquals(HOY, dia.desde());
        assertEquals(HOY, dia.hasta());
        assertEquals(24, dia.periodos().size());
        assertEquals(10, dia.periodos().get(10).hora());
        assertEquals(1, dia.periodos().get(10).pedidos());
        assertEquals(0, new BigDecimal("50.00").compareTo(dia.periodos().get(10).ventas()));
        assertEquals(1, dia.periodos().get(12).cancelados());
        // El pedido del día anterior no entra.
        assertEquals(1, dia.periodos().stream().mapToLong(PeriodoVentas::pedidos).sum());
        assertEquals(2, dia.productos().get(0).unidades());
        assertEquals(2L, dia.productos().get(0).unidadesPorPeriodo().get(10));

        ReporteVentasResponse ayer = reporteService.ventas("FECHA", "2026-11-21", HOY);
        assertEquals(1, ayer.periodos().get(20).pedidos());
        assertEquals(0, ayer.periodos().get(20).cancelados());
    }

    @Test
    void unMesElegidoSeRevisaDiaPorDia() {
        ReporteVentasResponse octubre = reporteService.ventas("MES_ELEGIDO", "2026-10", HOY);
        assertEquals(31, octubre.periodos().size());
        assertEquals(LocalDate.of(2026, 10, 1), octubre.desde());
        assertEquals(LocalDate.of(2026, 10, 31), octubre.hasta());
        assertEquals(1, octubre.periodos().get(0).pedidos());
        // Los pedidos de noviembre quedan fuera de octubre.
        assertEquals(1, octubre.periodos().stream().mapToLong(PeriodoVentas::pedidos).sum());
        assertEquals("Cola Grande", octubre.productos().get(0).nombre());
        assertEquals(3, octubre.productos().get(0).unidades());

        ReporteVentasResponse noviembre = reporteService.ventas("MES_ELEGIDO", "2026-11", HOY);
        assertEquals(30, noviembre.periodos().size());
        assertEquals(1, noviembre.periodos().get(20).pedidos());
        assertEquals(1, noviembre.periodos().get(21).pedidos());
        assertEquals(1, noviembre.periodos().get(21).cancelados());
    }

    @Test
    void unaFechaFuturaVaciaOMalEscritaSeRechaza() throws Exception {
        assertEquals("No se puede revisar un día que todavía no llega", assertThrows(IllegalArgumentException.class,
                () -> reporteService.ventas("FECHA", "2026-11-23", HOY)).getMessage());
        assertEquals("El día debe tener el formato AAAA-MM-DD", assertThrows(IllegalArgumentException.class,
                () -> reporteService.ventas("FECHA", "22/11/2026", HOY)).getMessage());
        assertEquals("Indica el día que quieres revisar", assertThrows(IllegalArgumentException.class,
                () -> reporteService.ventas("FECHA", " ", HOY)).getMessage());
        assertEquals("No se puede revisar un mes que todavía no llega", assertThrows(IllegalArgumentException.class,
                () -> reporteService.ventas("MES_ELEGIDO", "2026-12", HOY)).getMessage());
        assertEquals("El mes debe tener el formato AAAA-MM", assertThrows(IllegalArgumentException.class,
                () -> reporteService.ventas("MES_ELEGIDO", "noviembre", HOY)).getMessage());

        mockMvc.perform(get("/api/reportes/ventas?periodo=MES_ELEGIDO&fecha=2026-10")
                        .header("Authorization", bearer("empleado.reporte@fastfood.test")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.periodos.length()").value(31));
        mockMvc.perform(get("/api/reportes/ventas?periodo=FECHA&fecha=2020-13-40")
                        .header("Authorization", bearer("admin.reporte@fastfood.test")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value("El día debe tener el formato AAAA-MM-DD"));
    }

    @Test
    void unPeriodoDesconocidoSeRechaza() {
        IllegalArgumentException error = assertThrows(IllegalArgumentException.class,
                () -> reporteService.ventas("ANIO", HOY));
        assertEquals("El periodo debe ser DIA, SEMANA, MES, TOTAL, FECHA o MES_ELEGIDO", error.getMessage());
    }

    @Test
    void elPersonalYElAdministradorVenElReporteYElClienteNo() throws Exception {
        mockMvc.perform(get("/api/reportes/ventas")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/reportes/ventas").header("Authorization", bearer("cliente.reporte@fastfood.test")))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/reportes/ventas?periodo=MES")
                        .header("Authorization", bearer("empleado.reporte@fastfood.test")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.periodo").value("MES"))
                .andExpect(jsonPath("$.periodos.length()").value(12));
        mockMvc.perform(get("/api/reportes/ventas").header("Authorization", bearer("admin.reporte@fastfood.test")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.periodo").value("DIA"));
        mockMvc.perform(get("/api/reportes/ventas?periodo=ANIO")
                        .header("Authorization", bearer("admin.reporte@fastfood.test")))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value("El periodo debe ser DIA, SEMANA, MES, TOTAL, FECHA o MES_ELEGIDO"));
    }

    private DetallePedido linea(Producto producto, int cantidad, String subtotal) {
        DetallePedido detalle = new DetallePedido();
        detalle.setProducto(producto);
        detalle.setCantidad(cantidad);
        detalle.setPrecioUnitario(producto.getPrecio());
        detalle.setSubtotal(new BigDecimal(subtotal));
        return detalle;
    }

    private void pedido(LocalDateTime fecha, String estado, String total, DetallePedido... lineas) {
        Pedido pedido = new Pedido();
        pedido.setUsuario(cliente);
        pedido.setFecha(fecha);
        pedido.setEstado(estado);
        pedido.setTotal(new BigDecimal(total));
        pedido.setSubtotal(new BigDecimal(total));
        pedido.setCostoEntrega(BigDecimal.ZERO);
        pedido.setTipoEntrega("RECOJO");
        for (DetallePedido linea : lineas) {
            linea.setPedido(pedido);
            pedido.getDetalles().add(linea);
        }
        pedidos.save(pedido);
    }

    private Producto producto(String nombre, String categoria) {
        Producto nuevo = new Producto();
        nuevo.setNombre(nombre);
        nuevo.setPrecio(new BigDecimal("10.00"));
        nuevo.setStock(50);
        nuevo.setCategoria(categoria);
        return productos.save(nuevo);
    }

    private Usuario usuario(String correo, String rol) {
        Usuario usuario = new Usuario();
        usuario.setNombre("Usuario de prueba");
        usuario.setCorreo(correo);
        usuario.setContrasena(passwordEncoder.encode("123456"));
        usuario.setTelefono("999111222");
        usuario.setRol(rol);
        usuario.setActivo(true);
        return usuarios.save(usuario);
    }

    private String bearer(String correo) throws Exception {
        var resultado = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"correo\":\"%s\",\"contrasena\":\"123456\"}".formatted(correo)))
                .andExpect(status().isOk()).andReturn();
        return "Bearer " + JsonPath.read(resultado.getResponse().getContentAsString(), "$.token");
    }
}
