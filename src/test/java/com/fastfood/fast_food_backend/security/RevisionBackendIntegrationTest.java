package com.fastfood.fast_food_backend.security;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;

import com.fastfood.fast_food_backend.dto.DetallePedidoRequest;
import com.fastfood.fast_food_backend.dto.ProcesarPedidoRequest;
import com.fastfood.fast_food_backend.entities.CarritoItem;
import com.fastfood.fast_food_backend.entities.Pago;
import com.fastfood.fast_food_backend.entities.Pedido;
import com.fastfood.fast_food_backend.entities.Producto;
import com.fastfood.fast_food_backend.entities.Usuario;
import com.fastfood.fast_food_backend.exceptions.ManejadorGlobalExcepciones;
import com.fastfood.fast_food_backend.repositories.CarritoItemRepository;
import com.fastfood.fast_food_backend.repositories.PedidoRepository;
import com.fastfood.fast_food_backend.repositories.ProductoRepository;
import com.fastfood.fast_food_backend.repositories.UsuarioRepository;
import com.fastfood.fast_food_backend.services.PagoService;
import com.fastfood.fast_food_backend.services.PedidoService;
import com.fastfood.fast_food_backend.services.ProductoService;
import com.jayway.jsonpath.JsonPath;

/** Cubre las correcciones de la segunda revisión del backend. */
@SpringBootTest
@AutoConfigureMockMvc
class RevisionBackendIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private UsuarioRepository usuarios;
    @Autowired private ProductoRepository productos;
    @Autowired private PedidoRepository pedidos;
    @Autowired private CarritoItemRepository carrito;
    @Autowired private PedidoService pedidoService;
    @Autowired private PagoService pagoService;
    @Autowired private ProductoService productoService;
    @Autowired private ManejadorGlobalExcepciones manejador;
    @Autowired private PasswordEncoder passwordEncoder;

    private Usuario cliente;
    private Producto producto;
    private String tokenEmpleado;
    private String tokenAdmin;

    @BeforeEach
    void preparar() throws Exception {
        for (String tabla : List.of("pagos", "carrito_items", "detalles_pedido", "imagenes_producto",
                "inventarios", "pedidos", "productos", "usuarios")) {
            jdbc.update("DELETE FROM " + tabla);
        }
        cliente = usuario("cliente.revision@fastfood.test", "CLIENTE");
        usuario("empleado.revision@fastfood.test", "EMPLEADO");
        usuario("admin.revision@fastfood.test", "ADMINISTRADOR");
        producto = guardarProducto("Combo 50% off");
        guardarProducto("Burger Brava");
        tokenEmpleado = login("empleado.revision@fastfood.test");
        tokenAdmin = login("admin.revision@fastfood.test");
    }

    @Test
    void unUsuarioConPedidosNoSeEliminaYUnoConSoloCarritoSi() throws Exception {
        pendiente();
        mockMvc.perform(delete("/api/usuarios/" + cliente.getId()).header("Authorization", bearer(tokenAdmin)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.mensaje")
                        .value("No se puede eliminar un usuario que tiene pedidos; desactiva su cuenta en su lugar"));

        Usuario soloCarrito = usuario("carrito.revision@fastfood.test", "CLIENTE");
        CarritoItem item = new CarritoItem();
        item.setUsuario(soloCarrito);
        item.setProducto(producto);
        item.setCantidad(1);
        item.setFechaAgregado(LocalDateTime.now());
        carrito.save(item);
        mockMvc.perform(delete("/api/usuarios/" + soloCarrito.getId()).header("Authorization", bearer(tokenAdmin)))
                .andExpect(status().isNoContent());
        assertFalse(usuarios.existsById(soloCarrito.getId()));
        assertTrue(carrito.findByUsuarioIdOrderByFechaAgregadoAsc(soloCarrito.getId()).isEmpty());
    }

    @Test
    void unPedidoEntregadoNoSeModificaYElTelefonoTieneLimite() throws Exception {
        Pedido abierto = pendiente();
        mockMvc.perform(put("/api/pedidos/" + abierto.getId()).header("Authorization", bearer(tokenEmpleado))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"telefono\":\"" + "9".repeat(21) + "\"}"))
                .andExpect(status().isBadRequest());

        Pedido entregado = pagado();
        for (String estado : List.of("EN_PREPARACION", "LISTO", "ENTREGADO")) {
            pedidoService.cambiarEstado(entregado.getId(), estado);
        }
        mockMvc.perform(put("/api/pedidos/" + entregado.getId()).header("Authorization", bearer(tokenEmpleado))
                        .contentType(MediaType.APPLICATION_JSON).content("{\"tipoEntrega\":\"DOMICILIO\"}"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.mensaje").value("Un pedido ENTREGADO ya no se puede modificar"));
    }

    @Test
    void laBusquedaTrataPorcentajeYGuionBajoComoTexto() throws Exception {
        mockMvc.perform(get("/api/productos/buscar").param("nombre", "%"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andExpect(jsonPath("$[0].nombre").value("Combo 50% off"));
        mockMvc.perform(get("/api/productos/buscar").param("nombre", "_"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void elNombreDelProductoSeGuardaSinEspaciosExtremos() {
        Producto nuevo = new Producto();
        nuevo.setNombre("  Papas Fuego  ");
        nuevo.setPrecio(new BigDecimal("12.90"));
        nuevo.setStock(3);
        nuevo.setCategoria("PIQUEOS");
        assertEquals("Papas Fuego", productoService.registrar(nuevo).getNombre());
    }

    @Test
    void laListaCompletaDeCategoriasEsSoloDelAdministrador() throws Exception {
        mockMvc.perform(get("/api/categorias/activas")).andExpect(status().isOk());
        mockMvc.perform(get("/api/categorias")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/categorias").header("Authorization", bearer(tokenEmpleado)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/api/categorias").header("Authorization", bearer(tokenAdmin)))
                .andExpect(status().isOk());
    }

    @Test
    void losMensajesInternosDeLibreriasNoLleganAlCliente() throws Exception {
        MockHttpServletRequest solicitud = new MockHttpServletRequest("GET", "/api/prueba");
        IllegalArgumentException deLibreria = assertThrowsDeLibreria();
        var respuesta = manejador.manejarArgumentoInvalido(deLibreria, solicitud);
        assertEquals(HttpStatus.BAD_REQUEST, respuesta.getStatusCode());
        assertEquals("Los datos enviados no son válidos", respuesta.getBody().getMensaje());

        // Las validaciones propias siguen mostrando su mensaje.
        mockMvc.perform(get("/api/productos/buscar").param("nombre", " "))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value("El nombre de búsqueda es obligatorio"));
    }

    private IllegalArgumentException assertThrowsDeLibreria() {
        try {
            Integer.parseInt("no es un número");
        } catch (NumberFormatException exception) {
            return exception;
        }
        throw new AssertionError("Se esperaba una excepción de la librería estándar");
    }

    private Producto guardarProducto(String nombre) {
        Producto nuevo = new Producto();
        nuevo.setNombre(nombre);
        nuevo.setPrecio(new BigDecimal("20.00"));
        nuevo.setStock(10);
        nuevo.setCategoria("COMBOS");
        return productos.save(nuevo);
    }

    private Pedido pendiente() {
        ProcesarPedidoRequest solicitud = new ProcesarPedidoRequest();
        solicitud.setUsuarioId(cliente.getId());
        solicitud.setTipoEntrega("RECOJO");
        DetallePedidoRequest linea = new DetallePedidoRequest();
        linea.setProductoId(producto.getId());
        linea.setCantidad(1);
        solicitud.setDetalles(List.of(linea));
        return pedidoService.procesarPedido(solicitud);
    }

    private Pedido pagado() {
        Pedido pedido = pendiente();
        Pago pago = new Pago();
        pago.setPedido(pedido);
        pago.setMetodo("YAPE");
        pago.setMonto(pedido.getTotal());
        pagoService.registrar(pago);
        return pedidos.findById(pedido.getId()).orElseThrow();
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

    private String login(String correo) throws Exception {
        var resultado = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"correo":"%s","contrasena":"123456"}
                                """.formatted(correo)))
                .andExpect(status().isOk()).andReturn();
        return JsonPath.read(resultado.getResponse().getContentAsString(), "$.token");
    }

    private String bearer(String token) { return "Bearer " + token; }
}
