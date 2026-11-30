package com.fastfood.fast_food_backend.config;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class RecursosWebConfigTest {

    @Autowired
    private MockMvc mockMvc;

    // Los .js y .css compilados (con código en el nombre) se guardan un año en el navegador.
    @Test
    void losArchivosCompiladosSeGuardanUnAnio() throws Exception {
        mockMvc.perform(get("/main-PRUEBA123.js"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", containsString("max-age=31536000")))
                .andExpect(header().string("Cache-Control", containsString("immutable")));
    }

    // index.html no se guarda de forma permanente: así cada despliegue nuevo se ve al recargar.
    @Test
    void indexHtmlNoQuedaGuardadoUnAnio() throws Exception {
        mockMvc.perform(get("/index.html"))
                .andExpect(status().isOk())
                .andExpect(header().string("Cache-Control", not(containsString("immutable"))));
    }
}
