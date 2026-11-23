package com.fastfood.fast_food_backend.repositories;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import com.fastfood.fast_food_backend.dto.FilaReporte;
import com.fastfood.fast_food_backend.entities.DetallePedido;

public interface DetallePedidoRepository extends JpaRepository<DetallePedido, Long> {

    @Query("SELECT d FROM DetallePedido d JOIN d.pedido p WHERE p.id = :pedidoId ORDER BY d.id")
    List<DetallePedido> buscarPorPedidoId(@Param("pedidoId") Long pedidoId);

    @Query("SELECT DISTINCT d.producto.id FROM DetallePedido d WHERE d.pedido.id = :pedidoId ORDER BY d.producto.id")
    List<Long> buscarProductoIdsPorPedidoId(@Param("pedidoId") Long pedidoId);

    boolean existsByProductoId(Long productoId);

    // Reporte de ventas: cada línea de los pedidos en esos estados entre dos fechas [desde, hasta), en una sola consulta.
    @Query("SELECT new com.fastfood.fast_food_backend.dto.FilaReporte$Detalle("
            + "p.fecha, pr.id, pr.nombre, pr.categoria, d.cantidad, d.subtotal) "
            + "FROM DetallePedido d JOIN d.pedido p JOIN d.producto pr "
            + "WHERE p.fecha >= :desde AND p.fecha < :hasta AND p.estado IN :estados")
    List<FilaReporte.Detalle> filasReporte(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta,
            @Param("estados") Collection<String> estados);
}
