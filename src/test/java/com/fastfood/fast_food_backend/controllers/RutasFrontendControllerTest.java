package com.fastfood.fast_food_backend.controllers;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.forwardedUrl;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class RutasFrontendControllerTest {

    @Autowired
    private MockMvc mockMvc;

    // Recargar una página de Angular devuelve index.html, también en rutas de varios niveles.
    @Test
    void lasRutasDelFrontendDevuelvenLaPaginaDeAngular() throws Exception {
        for (String ruta : new String[] { "/carrito", "/productos/5", "/gestion/pedidos", "/gestion/productos/5/editar" }) {
            mockMvc.perform(get(ruta))
                    .andExpect(status().isOk())
                    .andExpect(forwardedUrl("/index.html"));
        }
    }

    // La API y los archivos con extensión no se redirigen a Angular.
    @Test
    void laApiYLosArchivosNoSeRedirigen() throws Exception {
        mockMvc.perform(get("/api/productos"))
                .andExpect(status().isOk())
                .andExpect(forwardedUrl(null));
        mockMvc.perform(get("/assets/no-existe.png"))
                .andExpect(status().isNotFound())
                .andExpect(forwardedUrl(null));
    }
}
