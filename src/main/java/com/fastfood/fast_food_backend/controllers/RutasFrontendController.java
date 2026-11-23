package com.fastfood.fast_food_backend.controllers;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * En el despliegue, Spring Boot también sirve la página de Angular (carpeta static/).
 * Si alguien abre o recarga directamente una ruta del frontend, como /carrito o /gestion/pedidos,
 * se devuelve index.html y Angular muestra la página que corresponde.
 * No intercepta /api ni los archivos con extensión (.js, .css, .png...), que siguen su camino normal.
 * Cubre hasta cuatro niveles, el máximo que usan las rutas de Angular (/gestion/productos/5/editar).
 */
@Controller
public class RutasFrontendController {

    // El primer tramo no puede ser "api": esas rutas siguen respondiendo como API (o con 404 en JSON).
    private static final String PRIMERO = "/{a:^(?!api$)[^.]+$}";

    @GetMapping({
            PRIMERO,
            PRIMERO + "/{b:^[^.]+$}",
            PRIMERO + "/{b:^[^.]+$}/{c:^[^.]+$}",
            PRIMERO + "/{b:^[^.]+$}/{c:^[^.]+$}/{d:^[^.]+$}" })
    public String paginaAngular() {
        return "forward:/index.html";
    }
}
