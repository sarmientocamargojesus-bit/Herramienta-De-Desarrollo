package com.fastfood.fast_food_backend.dto;

/** Unidades a sumar (positivo) o restar (negativo) del stock de un producto desde Inventario. */
public record AjusteStockRequest(Integer cantidad) {
}
