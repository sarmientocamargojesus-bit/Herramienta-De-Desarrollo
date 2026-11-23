// Reporte de ventas del panel (GET /api/reportes/ventas). Las fechas llegan como 'YYYY-MM-DD'.
// TOTAL: todo el historial, mes a mes desde el primer pedido.
export type PeriodoReporte = 'DIA' | 'SEMANA' | 'MES' | 'TOTAL';
// Búsqueda de una fecha: FECHA es un día ('AAAA-MM-DD', por hora); MES_ELEGIDO un mes ('AAAA-MM', por día).
export type TipoBusqueda = 'FECHA' | 'MES_ELEGIDO';

// hora solo llega en la búsqueda de un día (0 a 23).
export interface PeriodoVentas { inicio: string; fin: string; hora?: number | null; pedidos: number; ventas: number; cancelados: number; }

// unidadesPorPeriodo sigue el mismo orden que ReporteVentas.periodos.
export interface ProductoVentas {
  productoId: number;
  nombre: string;
  categoria: string | null;
  unidades: number;
  ventas: number;
  unidadesPorPeriodo: number[];
}

export interface ReporteVentas {
  periodo: PeriodoReporte | TipoBusqueda;
  desde: string;
  hasta: string;
  periodos: PeriodoVentas[];
  productos: ProductoVentas[];
}
