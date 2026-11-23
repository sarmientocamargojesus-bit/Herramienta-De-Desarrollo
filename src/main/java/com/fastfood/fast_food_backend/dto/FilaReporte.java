package com.fastfood.fast_food_backend.dto;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Filas que leen las consultas del reporte de ventas; solo traen las columnas necesarias. */
public final class FilaReporte {

    private FilaReporte() {
    }

    /** Un pedido: cuándo se hizo, su estado y su total. */
    public record Pedido(LocalDateTime fecha, String estado, BigDecimal total) {
    }

    /** Una línea de un pedido pagado: qué producto, cuántas unidades y por cuánto. */
    public record Detalle(
            LocalDateTime fecha, Long productoId, String nombre, String categoria,
            int cantidad, BigDecimal subtotal) {
    }
}
