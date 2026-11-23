import { DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { PeriodoReporte, PeriodoVentas, ReporteVentas, TipoBusqueda } from '../../models/reporte';
import { GestionService } from '../../services/gestion.service';
import { esReintentable, mensajeError } from '../../shared/errores';
import { GraficoBarras } from '../../shared/grafico-barras/grafico-barras';
import { IndicadorCarga } from '../../shared/indicador-carga/indicador-carga';
import { MensajeError } from '../../shared/mensaje-error/mensaje-error';

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const MESES_LARGOS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
// 'YYYY-MM-DD' sin pasar por Date, para que la zona horaria del navegador no corra el día.
const partes = (fecha: string) => { const [a, m, d] = fecha.split('-').map(Number); return { a, m, d }; };
const dosDigitos = (n: number) => String(n).padStart(2, '0');
const fechaCorta = (fecha: string) => { const { a, m, d } = partes(fecha); return `${dosDigitos(d)}/${dosDigitos(m)}/${a}`; };

// Cómo se rotula cada barra (etiqueta corta) y su tooltip (texto completo), según la vista.
type Vista = PeriodoReporte | TipoBusqueda;
const ROTULOS: Record<Vista, { etiqueta: (p: PeriodoVentas) => string; detalle: (p: PeriodoVentas) => string }> = {
  DIA: {
    etiqueta: p => { const { m, d } = partes(p.inicio); return `${dosDigitos(d)}/${dosDigitos(m)}`; },
    detalle: p => fechaCorta(p.inicio),
  },
  SEMANA: {
    etiqueta: p => { const { m, d } = partes(p.inicio); return `${d} ${MESES[m - 1]}`; },
    detalle: p => {
      const i = partes(p.inicio), f = partes(p.fin);
      return `Semana del ${i.d} ${MESES[i.m - 1]} al ${f.d} ${MESES[f.m - 1]} ${f.a}`;
    },
  },
  MES: {
    etiqueta: p => MESES[partes(p.inicio).m - 1],
    detalle: p => { const { a, m } = partes(p.inicio); return `${MESES[m - 1]} ${a}`; },
  },
  // El historial puede abarcar varios años: la etiqueta lleva el año corto ("nov 26").
  TOTAL: {
    etiqueta: p => { const { a, m } = partes(p.inicio); return `${MESES[m - 1]} ${String(a).slice(2)}`; },
    detalle: p => { const { a, m } = partes(p.inicio); return `${MESES[m - 1]} ${a}`; },
  },
  FECHA: {
    etiqueta: p => `${p.hora ?? 0} h`,
    detalle: p => `${fechaCorta(p.inicio)} · ${dosDigitos(p.hora ?? 0)}:00 a ${dosDigitos(p.hora ?? 0)}:59`,
  },
  MES_ELEGIDO: {
    etiqueta: p => String(partes(p.inicio).d),
    detalle: p => fechaCorta(p.inicio),
  },
};

// Fecha de hoy del navegador en 'AAAA-MM-DD' (sin toISOString, que la pasaría a UTC).
function hoyLocal(): string {
  const h = new Date();
  return `${h.getFullYear()}-${dosDigitos(h.getMonth() + 1)}-${dosDigitos(h.getDate())}`;
}

// Reportes del panel: pedidos y ventas por día, semana, mes o en total, y las ventas de cada producto.
// También se puede buscar un día (por hora) o un mes (por día). Lo ven el administrador y el empleado;
// los números ya llegan sumados desde el backend.
@Component({
  imports: [DecimalPipe, GraficoBarras, IndicadorCarga, MensajeError],
  selector: 'app-reportes-gestion',
  templateUrl: './reportes-gestion.html',
  styleUrl: './reportes-gestion.scss',
})
export class ReportesGestion implements OnInit {
  private readonly gestion = inject(GestionService);

  readonly opciones: { valor: PeriodoReporte; texto: string; rango: string }[] = [
    { valor: 'DIA', texto: 'Diario', rango: 'Últimos 14 días' },
    { valor: 'SEMANA', texto: 'Semanal', rango: 'Últimas 12 semanas' },
    { valor: 'MES', texto: 'Mensual', rango: 'Últimos 12 meses' },
    { valor: 'TOTAL', texto: 'Total', rango: 'Todo el historial' },
  ];
  readonly periodo = signal<PeriodoReporte>('DIA');
  // Búsqueda aplicada (null: se ve el periodo elegido en los botones).
  readonly filtro = signal<{ tipo: TipoBusqueda; fecha: string } | null>(null);
  // Lo que se está escribiendo en la barra de búsqueda, antes de pulsar "Ver".
  readonly tipoBusqueda = signal<TipoBusqueda>('FECHA');
  readonly hoy = hoyLocal();
  readonly mesActual = this.hoy.slice(0, 7);
  readonly fechaDia = signal(this.hoy);
  readonly fechaMes = signal(this.mesActual);

  readonly reporte = signal<ReporteVentas | null>(null);
  readonly productoId = signal<number | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly reintentable = signal(false);

  private readonly vista = computed<Vista>(() => this.filtro()?.tipo ?? this.periodo());
  readonly rango = computed(() => {
    const filtro = this.filtro();
    if (!filtro) return this.opciones.find(o => o.valor === this.periodo())!.rango;
    const { a, m, d } = partes(filtro.tipo === 'FECHA' ? filtro.fecha : `${filtro.fecha}-01`);
    return filtro.tipo === 'FECHA'
      ? `${DIAS[new Date(a, m - 1, d).getDay()]} ${d} de ${MESES_LARGOS[m - 1]} de ${a}`
      : `${MESES_LARGOS[m - 1][0].toUpperCase()}${MESES_LARGOS[m - 1].slice(1)} de ${a}`;
  });
  private readonly periodos = computed(() => this.reporte()?.periodos ?? []);
  readonly etiquetas = computed(() => this.periodos().map(ROTULOS[this.vista()].etiqueta));
  readonly detalles = computed(() => this.periodos().map(ROTULOS[this.vista()].detalle));
  readonly pedidos = computed(() => this.periodos().map(p => p.pedidos));
  readonly ventas = computed(() => this.periodos().map(p => Number(p.ventas)));

  readonly totalPedidos = computed(() => this.pedidos().reduce((s, n) => s + n, 0));
  readonly totalVentas = computed(() => this.ventas().reduce((s, n) => s + n, 0));
  readonly ticketPromedio = computed(() => this.totalPedidos() ? this.totalVentas() / this.totalPedidos() : 0);
  readonly cancelados = computed(() => this.periodos().reduce((s, p) => s + p.cancelados, 0));

  // Ranking ordenado por monto (así llega del backend); la barra compara cada producto con el primero.
  readonly ranking = computed(() => {
    const productos = this.reporte()?.productos ?? [];
    const mayor = Number(productos[0]?.ventas ?? 0) || 1;
    return productos.map(p => ({ ...p, ventas: Number(p.ventas), proporcion: Math.round(Number(p.ventas) / mayor * 100) }));
  });
  readonly elegido = computed(() => this.ranking().find(p => p.productoId === this.productoId()) ?? this.ranking()[0] ?? null);

  ngOnInit(): void { this.cargar(); }

  elegirPeriodo(periodo: PeriodoReporte): void {
    if (periodo === this.periodo() && !this.filtro()) return;
    this.periodo.set(periodo);
    this.filtro.set(null);
    this.cargar();
  }

  buscar(evento: Event): void {
    evento.preventDefault();
    const tipo = this.tipoBusqueda();
    const fecha = tipo === 'FECHA' ? this.fechaDia() : this.fechaMes();
    if (!fecha) { this.error.set(tipo === 'FECHA' ? 'Elige el día que quieres revisar.' : 'Elige el mes que quieres revisar.'); return; }
    this.filtro.set({ tipo, fecha });
    this.cargar();
  }

  quitarFiltro(): void {
    this.filtro.set(null);
    this.cargar();
  }

  elegirProducto(id: number): void { this.productoId.set(id); }

  cargar(): void {
    this.error.set(''); this.reintentable.set(false); this.cargando.set(true);
    const filtro = this.filtro();
    const consulta = filtro ? this.gestion.reporteVentas(filtro.tipo, filtro.fecha) : this.gestion.reporteVentas(this.periodo());
    consulta.subscribe({
      next: reporte => { this.reporte.set(reporte); this.cargando.set(false); },
      error: e => { this.error.set(mensajeError(e)); this.reintentable.set(esReintentable(e)); this.cargando.set(false); },
    });
  }
}
