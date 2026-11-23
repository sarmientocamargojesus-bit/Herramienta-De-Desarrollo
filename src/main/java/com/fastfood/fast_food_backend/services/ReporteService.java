package com.fastfood.fast_food_backend.services;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.YearMonth;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.time.temporal.TemporalAdjusters;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.ToIntFunction;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.fastfood.fast_food_backend.dto.FilaReporte;
import com.fastfood.fast_food_backend.dto.ReporteVentasResponse;
import com.fastfood.fast_food_backend.dto.ReporteVentasResponse.PeriodoVentas;
import com.fastfood.fast_food_backend.dto.ReporteVentasResponse.ProductoVentas;
import com.fastfood.fast_food_backend.repositories.DetallePedidoRepository;
import com.fastfood.fast_food_backend.repositories.PedidoRepository;

/**
 * Arma el reporte de ventas del panel. Lee solo las columnas necesarias en dos consultas
 * (pedidos y líneas de pedido) y agrupa en memoria según la vista elegida.
 */
@Service
public class ReporteService {

    /** Pedidos con el pago aprobado: cuentan como venta, igual que en el Resumen del panel. */
    static final Set<String> ESTADOS_PAGADOS = Set.of("CONFIRMADO", "EN_PREPARACION", "LISTO", "ENTREGADO");
    private static final String CANCELADO = "CANCELADO";

    /**
     * Vistas del reporte. Las cuatro primeras terminan en el periodo actual: 14 días, 12 semanas,
     * 12 meses o todo el historial (mes a mes desde el primer pedido). FECHA revisa un día elegido,
     * hora por hora, y MES_ELEGIDO un mes elegido, día por día.
     */
    enum Periodo { DIA, SEMANA, MES, TOTAL, FECHA, MES_ELEGIDO }

    /** Un periodo del reporte antes de sumar: sus días y, en la vista de un día, su hora. */
    private record Tramo(LocalDate inicio, LocalDate fin, Integer hora) {
    }

    /** Qué rango se consulta [desde, hasta) y cómo se decide a qué tramo va cada pedido. */
    private record Rango(LocalDateTime desde, LocalDateTime hasta, List<Tramo> tramos, ToIntFunction<LocalDateTime> indice) {
    }

    private final PedidoRepository pedidoRepository;
    private final DetallePedidoRepository detallePedidoRepository;

    public ReporteService(PedidoRepository pedidoRepository, DetallePedidoRepository detallePedidoRepository) {
        this.pedidoRepository = pedidoRepository;
        this.detallePedidoRepository = detallePedidoRepository;
    }

    @Transactional(readOnly = true)
    public ReporteVentasResponse ventas(String periodo, String fecha) {
        return ventas(periodo, fecha, LocalDate.now());
    }

    /** Las vistas que no necesitan fecha (DIA, SEMANA, MES, TOTAL), con "hoy" explícito para las pruebas. */
    @Transactional(readOnly = true)
    public ReporteVentasResponse ventas(String periodo, LocalDate hoy) {
        return ventas(periodo, null, hoy);
    }

    /** Igual que {@link #ventas(String, String)}, con "hoy" explícito para poder probarlo con fechas fijas. */
    @Transactional(readOnly = true)
    public ReporteVentasResponse ventas(String periodo, String fecha, LocalDate hoy) {
        Periodo tipo = leerPeriodo(periodo);
        Set<String> estadosPedidos = new HashSet<>(ESTADOS_PAGADOS);
        estadosPedidos.add(CANCELADO);
        Rango rango = switch (tipo) {
            case FECHA -> unDia(leerDia(fecha, hoy));
            case MES_ELEGIDO -> unMes(leerMes(fecha, hoy));
            default -> recientes(tipo, hoy, estadosPedidos);
        };
        List<Tramo> tramos = rango.tramos();
        int n = tramos.size();

        long[] pedidos = new long[n];
        long[] cancelados = new long[n];
        BigDecimal[] ventas = new BigDecimal[n];
        Arrays.fill(ventas, BigDecimal.ZERO);
        for (FilaReporte.Pedido fila : pedidoRepository.filasReporte(rango.desde(), rango.hasta(), estadosPedidos)) {
            int i = rango.indice().applyAsInt(fila.fecha());
            if (i < 0 || i >= n) continue;
            if (CANCELADO.equals(fila.estado())) {
                cancelados[i]++;
            } else {
                pedidos[i]++;
                ventas[i] = ventas[i].add(fila.total());
            }
        }

        Map<Long, AcumuladoProducto> porProducto = new LinkedHashMap<>();
        for (FilaReporte.Detalle fila : detallePedidoRepository.filasReporte(rango.desde(), rango.hasta(), ESTADOS_PAGADOS)) {
            int i = rango.indice().applyAsInt(fila.fecha());
            if (i < 0 || i >= n) continue;
            AcumuladoProducto acumulado = porProducto.computeIfAbsent(fila.productoId(),
                    id -> new AcumuladoProducto(id, fila.nombre(), fila.categoria(), n));
            acumulado.unidadesPorPeriodo[i] += fila.cantidad();
            acumulado.ventas = acumulado.ventas.add(fila.subtotal());
        }

        List<PeriodoVentas> periodos = new ArrayList<>(n);
        for (int i = 0; i < n; i++) {
            Tramo t = tramos.get(i);
            periodos.add(new PeriodoVentas(t.inicio(), t.fin(), t.hora(), pedidos[i], ventas[i], cancelados[i]));
        }
        List<ProductoVentas> productos = porProducto.values().stream()
                .map(AcumuladoProducto::aRespuesta)
                .sorted(Comparator.comparing(ProductoVentas::ventas).reversed()
                        .thenComparing(ProductoVentas::nombre))
                .toList();
        return new ReporteVentasResponse(tipo.name(), tramos.get(0).inicio(), tramos.get(n - 1).fin(), periodos, productos);
    }

    private static Periodo leerPeriodo(String periodo) {
        if (periodo == null || periodo.isBlank()) return Periodo.DIA;
        try {
            return Periodo.valueOf(periodo.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw new IllegalArgumentException("El periodo debe ser DIA, SEMANA, MES, TOTAL, FECHA o MES_ELEGIDO");
        }
    }

    private static LocalDate leerDia(String fecha, LocalDate hoy) {
        if (fecha == null || fecha.isBlank()) throw new IllegalArgumentException("Indica el día que quieres revisar");
        LocalDate dia;
        try {
            dia = LocalDate.parse(fecha.trim());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("El día debe tener el formato AAAA-MM-DD");
        }
        if (dia.isAfter(hoy)) throw new IllegalArgumentException("No se puede revisar un día que todavía no llega");
        return dia;
    }

    private static YearMonth leerMes(String fecha, LocalDate hoy) {
        if (fecha == null || fecha.isBlank()) throw new IllegalArgumentException("Indica el mes que quieres revisar");
        YearMonth mes;
        try {
            mes = YearMonth.parse(fecha.trim());
        } catch (DateTimeParseException e) {
            throw new IllegalArgumentException("El mes debe tener el formato AAAA-MM");
        }
        if (mes.isAfter(YearMonth.from(hoy))) throw new IllegalArgumentException("No se puede revisar un mes que todavía no llega");
        return mes;
    }

    /** Un día elegido, en 24 tramos de una hora. */
    private static Rango unDia(LocalDate dia) {
        List<Tramo> tramos = new ArrayList<>(24);
        for (int h = 0; h < 24; h++) tramos.add(new Tramo(dia, dia, h));
        return new Rango(dia.atStartOfDay(), dia.plusDays(1).atStartOfDay(), tramos, LocalDateTime::getHour);
    }

    /** Un mes elegido, un tramo por cada día. */
    private static Rango unMes(YearMonth mes) {
        List<Tramo> tramos = new ArrayList<>(mes.lengthOfMonth());
        for (int d = 1; d <= mes.lengthOfMonth(); d++) tramos.add(new Tramo(mes.atDay(d), mes.atDay(d), null));
        return new Rango(mes.atDay(1).atStartOfDay(), mes.plusMonths(1).atDay(1).atStartOfDay(), tramos,
                fecha -> fecha.getDayOfMonth() - 1);
    }

    /** Vistas que terminan en el periodo actual. Las semanas empiezan el lunes. */
    private Rango recientes(Periodo tipo, LocalDate hoy, Set<String> estados) {
        LocalDate actual = switch (tipo) {
            case DIA -> hoy;
            case SEMANA -> hoy.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
            default -> hoy.withDayOfMonth(1);
        };
        int cantidad = switch (tipo) {
            case DIA -> 14;
            case TOTAL -> {
                // Desde el mes del primer pedido; sin pedidos, solo el mes actual.
                LocalDateTime primera = pedidoRepository.primeraFecha(estados);
                YearMonth inicio = primera == null ? YearMonth.from(actual) : YearMonth.from(primera);
                yield (int) Math.max(1, ChronoUnit.MONTHS.between(inicio, YearMonth.from(actual)) + 1);
            }
            default -> 12;
        };
        List<Tramo> tramos = new ArrayList<>(cantidad);
        for (int i = cantidad - 1; i >= 0; i--) {
            LocalDate inicio = switch (tipo) {
                case DIA -> actual.minusDays(i);
                case SEMANA -> actual.minusWeeks(i);
                default -> actual.minusMonths(i);
            };
            LocalDate fin = switch (tipo) {
                case DIA -> inicio;
                case SEMANA -> inicio.plusDays(6);
                default -> YearMonth.from(inicio).atEndOfMonth();
            };
            tramos.add(new Tramo(inicio, fin, null));
        }
        LocalDate desde = tramos.get(0).inicio();
        ToIntFunction<LocalDateTime> indice = switch (tipo) {
            case DIA -> fecha -> (int) ChronoUnit.DAYS.between(desde, fecha.toLocalDate());
            case SEMANA -> fecha -> Math.floorDiv((int) ChronoUnit.DAYS.between(desde, fecha.toLocalDate()), 7);
            default -> fecha -> (int) ChronoUnit.MONTHS.between(YearMonth.from(desde), YearMonth.from(fecha));
        };
        return new Rango(desde.atStartOfDay(), tramos.get(cantidad - 1).fin().plusDays(1).atStartOfDay(), tramos, indice);
    }

    private static final class AcumuladoProducto {
        private final Long id;
        private final String nombre;
        private final String categoria;
        private final long[] unidadesPorPeriodo;
        private BigDecimal ventas = BigDecimal.ZERO;

        private AcumuladoProducto(Long id, String nombre, String categoria, int periodos) {
            this.id = id;
            this.nombre = nombre;
            this.categoria = categoria;
            this.unidadesPorPeriodo = new long[periodos];
        }

        private ProductoVentas aRespuesta() {
            long unidades = Arrays.stream(unidadesPorPeriodo).sum();
            return new ProductoVentas(id, nombre, categoria, unidades, ventas,
                    Arrays.stream(unidadesPorPeriodo).boxed().toList());
        }
    }
}
