package com.fastfood.fast_food_backend.controllers;

import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.fastfood.fast_food_backend.dto.ReporteVentasResponse;
import com.fastfood.fast_food_backend.services.ReporteService;

@RestController
@RequestMapping("/api/reportes")
public class ReporteController {

    private final ReporteService reporteService;

    public ReporteController(ReporteService reporteService) {
        this.reporteService = reporteService;
    }

    // Pedidos y ventas por día, semana, mes o todo el historial (TOTAL), y las unidades de cada producto.
    // Con periodo=FECHA&fecha=AAAA-MM-DD revisa un día por hora; con periodo=MES_ELEGIDO&fecha=AAAA-MM, un mes por día.
    // Lo ven el personal y el administrador.
    @GetMapping("/ventas")
    @PreAuthorize("hasAnyRole('EMPLEADO','ADMINISTRADOR')")
    public ReporteVentasResponse ventas(@RequestParam(defaultValue = "DIA") String periodo,
            @RequestParam(required = false) String fecha) {
        return reporteService.ventas(periodo, fecha);
    }
}
