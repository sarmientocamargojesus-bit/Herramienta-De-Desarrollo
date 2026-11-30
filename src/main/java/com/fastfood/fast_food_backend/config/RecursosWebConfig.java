package com.fastfood.fast_food_backend.config;

import java.util.concurrent.TimeUnit;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.CacheControl;
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Caché del navegador para los archivos compilados de Angular que Spring Boot sirve desde static/.
 * Angular agrega un código al nombre de cada .js y .css (main-ABC123.js) que cambia en cada versión,
 * así que el navegador puede guardarlos un año sin riesgo de mostrar una versión vieja.
 * index.html y las imágenes de /assets no llevan ese código y conservan el comportamiento por defecto,
 * para que cada despliegue nuevo se vea al recargar la página.
 */
@Configuration
public class RecursosWebConfig implements WebMvcConfigurer {

    // Las mismas carpetas que usa Spring Boot para los archivos estáticos (por defecto, static/ dentro del .jar).
    private final String[] ubicaciones;

    public RecursosWebConfig(@Value("${spring.web.resources.static-locations:"
            + "classpath:/META-INF/resources/,classpath:/resources/,classpath:/static/,classpath:/public/}")
            String[] ubicaciones) {
        this.ubicaciones = ubicaciones;
    }

    @Override
    public void addResourceHandlers(ResourceHandlerRegistry registry) {
        registry.addResourceHandler("/*.js", "/*.css")
                .addResourceLocations(ubicaciones)
                .setCacheControl(CacheControl.maxAge(365, TimeUnit.DAYS).cachePublic().immutable());
    }
}
