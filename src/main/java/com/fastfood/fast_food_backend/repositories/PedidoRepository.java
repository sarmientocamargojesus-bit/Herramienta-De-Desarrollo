package com.fastfood.fast_food_backend.repositories;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.repository.query.Param;

import com.fastfood.fast_food_backend.dto.FilaReporte;
import com.fastfood.fast_food_backend.entities.Pedido;

import jakarta.persistence.LockModeType;

public interface PedidoRepository extends JpaRepository<Pedido, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM Pedido p WHERE p.id = :id")
    Optional<Pedido> bloquearPorId(@Param("id") Long id);

    List<Pedido> findByUsuarioId(Long usuarioId);

    boolean existsByUsuarioId(Long usuarioId);

    List<Pedido> findByEstadoIgnoreCase(String estado);

    // Cada pedido con su cliente en una sola consulta.
    @Query("SELECT p FROM Pedido p JOIN FETCH p.usuario")
    List<Pedido> listarConUsuario();

    // Reporte de ventas: solo fecha, estado y total de los pedidos entre dos fechas [desde, hasta).
    @Query("SELECT new com.fastfood.fast_food_backend.dto.FilaReporte$Pedido(p.fecha, p.estado, p.total) "
            + "FROM Pedido p WHERE p.fecha >= :desde AND p.fecha < :hasta AND p.estado IN :estados")
    List<FilaReporte.Pedido> filasReporte(@Param("desde") LocalDateTime desde, @Param("hasta") LocalDateTime hasta,
            @Param("estados") Collection<String> estados);

    // Fecha del primer pedido en esos estados: dónde empieza el reporte "Total".
    @Query("SELECT MIN(p.fecha) FROM Pedido p WHERE p.estado IN :estados")
    LocalDateTime primeraFecha(@Param("estados") Collection<String> estados);

    @Query("SELECT SUM(p.total) FROM Pedido p WHERE UPPER(p.estado) = UPPER(:estado)")
    BigDecimal sumarTotalPorEstado(@Param("estado") String estado);
}
