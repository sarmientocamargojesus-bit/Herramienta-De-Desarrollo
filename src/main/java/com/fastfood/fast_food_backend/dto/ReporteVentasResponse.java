package com.fastfood.fast_food_backend.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Reporte de ventas para el panel: pedidos y montos agrupados por día, semana o mes (o mes a mes en todo
 * el historial con TOTAL, por hora en un día elegido con FECHA, o por día en un mes elegido con MES_ELEGIDO),
 * y las unidades vendidas de cada producto en esos periodos.
 * Solo cuentan los pedidos pagados (confirmado, en preparación, listo o entregado).
 */
public record ReporteVentasResponse(
        String periodo, LocalDate desde, LocalDate hasta,
        List<PeriodoVentas> periodos, List<ProductoVentas> productos) {

    /** Una hora (solo en FECHA, de 0 a 23), un día, una semana (de lunes a domingo) o un mes. */
    public record PeriodoVentas(
            LocalDate inicio, LocalDate fin, Integer hora, long pedidos, BigDecimal ventas, long cancelados) {
    }

    /** Un producto vendido en el rango; unidadesPorPeriodo sigue el mismo orden que periodos. */
    public record ProductoVentas(
            Long productoId, String nombre, String categoria,
            long unidades, BigDecimal ventas, List<Long> unidadesPorPeriodo) {
    }
}
