package com.fastfood.fast_food_backend.services;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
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

import com.fastfood.fast_food_backend.entities.Inventario;
import com.fastfood.fast_food_backend.entities.Producto;
import com.fastfood.fast_food_backend.entities.Usuario;
import com.fastfood.fast_food_backend.repositories.InventarioRepository;
import com.fastfood.fast_food_backend.repositories.ProductoRepository;
import com.fastfood.fast_food_backend.repositories.UsuarioRepository;
import com.jayway.jsonpath.JsonPath;

/** Agregar o quitar stock desde Inventario: cálculo, límites, alertas y quién puede hacerlo. */
@SpringBootTest
@AutoConfigureMockMvc
class AjusteStockIntegrationTest {

    @Autowired private MockMvc mockMvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private UsuarioRepository usuarios;
    @Autowired private ProductoRepository productos;
    @Autowired private InventarioRepository inventarios;
    @Autowired private PasswordEncoder passwordEncoder;

    private Inventario inventario;

    @BeforeEach
    void preparar() {
        for (String tabla : List.of("pagos", "carrito_items", "detalles_pedido", "imagenes_producto",
                "inventarios", "pedidos", "productos", "usuarios")) {
            jdbc.update("DELETE FROM " + tabla);
        }
        usuario("cliente.stock@fastfood.test", "CLIENTE");
        usuario("empleado.stock@fastfood.test", "EMPLEADO");
        usuario("admin.stock@fastfood.test", "ADMINISTRADOR");
        Producto producto = new Producto();
        producto.setNombre("Cheesecake de Fresa");
        producto.setPrecio(new BigDecimal("10.50"));
        producto.setStock(5);
        producto.setCategoria("POSTRES");
        producto = productos.save(producto);
        Inventario nuevo = new Inventario();
        nuevo.setProducto(producto);
        nuevo.setStockMinimo(5);
        nuevo.setFechaActualizacion(java.time.LocalDateTime.now());
        nuevo.setFechaStockBajo(java.time.LocalDateTime.now());
        inventario = inventarios.save(nuevo);
    }

    @Test
    void elEmpleadoAgregaStockYSaleDeStockBajo() throws Exception {
        mockMvc.perform(ajuste(12, "empleado.stock@fastfood.test"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.producto.stock").value(17))
                .andExpect(jsonPath("$.fechaStockBajo").doesNotExist());
        assertNull(inventarios.findById(inventario.getId()).orElseThrow().getFechaStockBajo());
    }

    @Test
    void elAdministradorQuitaStockHastaAgotarlo() throws Exception {
        mockMvc.perform(ajuste(-5, "admin.stock@fastfood.test"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.producto.stock").value(0));
        Inventario actualizado = inventarios.findById(inventario.getId()).orElseThrow();
        assertNotNull(actualizado.getFechaAgotado());
        assertEquals(0, productos.findById(actualizado.getProducto().getId()).orElseThrow().getStock());
    }

    @Test
    void noSePuedeQuitarMasDeLoQueHay() throws Exception {
        mockMvc.perform(ajuste(-6, "empleado.stock@fastfood.test"))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.mensaje").value("No puedes quitar 6 unidades: solo quedan 5 de Cheesecake de Fresa"));
        assertEquals(5, productos.findById(inventario.getProducto().getId()).orElseThrow().getStock());
    }

    @Test
    void unaCantidadVaciaCeroOEnormeSeRechaza() throws Exception {
        mockMvc.perform(ajuste(0, "empleado.stock@fastfood.test"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value("Indica cuántas unidades agregar o quitar"));
        mockMvc.perform(ajuste(1001, "empleado.stock@fastfood.test"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.mensaje").value("Se pueden agregar o quitar como máximo 1000 unidades a la vez"));
    }

    @Test
    void unClienteNoPuedeCambiarElStock() throws Exception {
        mockMvc.perform(ajuste(3, "cliente.stock@fastfood.test")).andExpect(status().isForbidden());
        mockMvc.perform(put("/api/inventarios/" + inventario.getId() + "/stock").contentType(MediaType.APPLICATION_JSON)
                .content("{\"cantidad\":3}")).andExpect(status().isUnauthorized());
        assertEquals(5, productos.findById(inventario.getProducto().getId()).orElseThrow().getStock());
    }

    private org.springframework.test.web.servlet.RequestBuilder ajuste(int cantidad, String correo) throws Exception {
        return put("/api/inventarios/" + inventario.getId() + "/stock")
                .header("Authorization", bearer(correo))
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"cantidad\":" + cantidad + "}");
    }

    private void usuario(String correo, String rol) {
        Usuario usuario = new Usuario();
        usuario.setNombre("Usuario de prueba");
        usuario.setCorreo(correo);
        usuario.setContrasena(passwordEncoder.encode("123456"));
        usuario.setTelefono("999111222");
        usuario.setRol(rol);
        usuario.setActivo(true);
        usuarios.save(usuario);
    }

    private String bearer(String correo) throws Exception {
        var resultado = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"correo\":\"%s\",\"contrasena\":\"123456\"}".formatted(correo)))
                .andExpect(status().isOk()).andReturn();
        return "Bearer " + JsonPath.read(resultado.getResponse().getContentAsString(), "$.token");
    }
}
