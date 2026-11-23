import { afterRenderEffect, Component, computed, DestroyRef, ElementRef, inject, input, viewChild } from '@angular/core';
import type { Chart } from 'chart.js';

// Formato de los valores: cantidades enteras o montos en soles.
const formatos = {
  cantidad: (n: number) => n.toLocaleString('es-PE'),
  soles: (n: number) => 'S/ ' + n.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }),
};

// Gráfico de barras con Chart.js. La librería se descarga solo cuando aparece el primer gráfico,
// así la tienda no carga ese peso. El texto del gráfico queda en aria-label para lectores de pantalla.
@Component({
  selector: 'app-grafico-barras',
  template: `<div class="lienzo"><canvas #lienzo role="img" [attr.aria-label]="descripcion()"></canvas></div>`,
  styles: `:host { display: block; } .lienzo { position: relative; height: 240px; }`,
})
export class GraficoBarras {
  readonly nombre = input.required<string>();
  readonly etiquetas = input.required<string[]>();
  readonly valores = input.required<number[]>();
  // Texto completo de cada barra en el tooltip (por ejemplo, "Semana del 16 al 22 nov 2026").
  readonly detalles = input<string[]>([]);
  readonly color = input('#d73520');
  readonly formato = input<keyof typeof formatos>('cantidad');

  private readonly lienzo = viewChild.required<ElementRef<HTMLCanvasElement>>('lienzo');
  private grafico?: Chart<'bar'>;
  private destruido = false;

  readonly descripcion = computed(() => {
    const formatear = formatos[this.formato()];
    return `${this.nombre()}: ` + this.etiquetas().map((e, i) => `${e} ${formatear(this.valores()[i] ?? 0)}`).join(', ');
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => { this.destruido = true; this.grafico?.destroy(); });
    afterRenderEffect(() => {
      void this.dibujar(this.etiquetas(), this.valores(), this.detalles(), this.color(), formatos[this.formato()]);
    });
  }

  private async dibujar(etiquetas: string[], valores: number[], detalles: string[], color: string, formatear: (n: number) => string) {
    if (this.grafico) {
      this.grafico.data.labels = etiquetas;
      this.grafico.data.datasets[0].data = valores;
      this.grafico.data.datasets[0].backgroundColor = color;
      this.grafico.options.plugins!.tooltip!.callbacks!.title = items => detalles[items[0].dataIndex] ?? etiquetas[items[0].dataIndex];
      this.grafico.options.plugins!.tooltip!.callbacks!.label = item => formatear(Number(item.raw));
      this.grafico.update();
      return;
    }
    const canvas = this.lienzo().nativeElement;
    const { Chart, BarController, BarElement, CategoryScale, LinearScale, Tooltip } = await import('chart.js');
    // El navegador de pruebas (jsdom) no dibuja: sin contexto 2D no hay gráfico.
    if (this.destruido || this.grafico || !canvas.getContext('2d')) return;
    Chart.register(BarController, BarElement, CategoryScale, LinearScale, Tooltip);
    Chart.defaults.font.family = 'Arial, Helvetica, sans-serif';
    this.grafico = new Chart<'bar'>(canvas, {
      type: 'bar',
      data: { labels: etiquetas, datasets: [{ label: this.nombre(), data: valores, backgroundColor: color, borderRadius: 4, maxBarThickness: 36 }] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: items => detalles[items[0].dataIndex] ?? etiquetas[items[0].dataIndex],
              label: item => formatear(Number(item.raw)),
            },
          },
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: '#6d665e', maxRotation: 0, autoSkip: true } },
          y: { beginAtZero: true, grid: { color: '#eee7db' }, ticks: { color: '#6d665e', precision: 0 } },
        },
      },
    });
  }
}
