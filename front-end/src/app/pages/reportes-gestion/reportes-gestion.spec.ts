import { Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ReporteVentas } from '../../models/reporte';
import { GraficoBarras } from '../../shared/grafico-barras/grafico-barras';
import { PanelGestion } from '../panel-gestion/panel-gestion';
import { ReportesGestion } from './reportes-gestion';

// jsdom no dibuja en canvas: el gráfico se reemplaza por una versión que solo guarda lo que recibe.
@Component({ selector: 'app-grafico-barras', template: '<p class="grafico">{{ nombre() }}: {{ etiquetas().join(",") }} = {{ valores().join(",") }}</p>' })
class GraficoFalso {
  readonly nombre = input('');
  readonly etiquetas = input<string[]>([]);
  readonly valores = input<number[]>([]);
  readonly detalles = input<string[]>([]);
  readonly color = input('');
  readonly formato = input('');
}

const periodo = (inicio: string, fin: string, pedidos: number, ventas: number, cancelados = 0) => ({ inicio, fin, pedidos, ventas, cancelados });

const diario: ReporteVentas = {
  periodo: 'DIA', desde: '2026-11-21', hasta: '2026-11-22',
  periodos: [periodo('2026-11-21', '2026-11-21', 2, 60), periodo('2026-11-22', '2026-11-22', 1, 50, 1)],
  productos: [
    { productoId: 2, nombre: 'Burger Brava', categoria: 'HAMBURGUESAS', unidades: 4, ventas: 80, unidadesPorPeriodo: [2, 2] },
    { productoId: 6, nombre: 'Cola Grande', categoria: 'BEBIDAS', unidades: 3, ventas: 20, unidadesPorPeriodo: [3, 0] },
  ],
};

describe('ReportesGestion', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [ReportesGestion],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).overrideComponent(ReportesGestion, { remove: { imports: [GraficoBarras] }, add: { imports: [GraficoFalso] } });
  });

  function abrir() {
    const fixture = TestBed.createComponent(ReportesGestion);
    fixture.detectChanges();
    const html = () => { fixture.detectChanges(); return fixture.nativeElement as HTMLElement; };
    return { fixture, http: TestBed.inject(HttpTestingController), html };
  }

  it('muestra los totales, los gráficos y el ranking del reporte diario', () => {
    const { http, html } = abrir();
    http.expectOne('/api/reportes/ventas?periodo=DIA').flush(diario);

    const texto = html().textContent ?? '';
    expect(texto).toContain('S/ 110.00');
    expect(texto).toContain('S/ 36.67');
    expect(texto).toContain('Pedidos realizados: 21/11,22/11 = 2,1');
    expect(texto).toContain('Ventas en soles: 21/11,22/11 = 60,50');
    const filas = [...html().querySelectorAll('.ranking button')].map(b => b.textContent ?? '');
    expect(filas[0]).toContain('1. Burger Brava');
    expect(filas[1]).toContain('2. Cola Grande');
    // Sin elegir, se muestra el más vendido; al elegir otro, su gráfico cambia.
    expect(texto).toContain('Unidades de Burger Brava: 21/11,22/11 = 2,2');
    (html().querySelectorAll('.ranking button')[1] as HTMLButtonElement).click();
    expect(html().textContent).toContain('Unidades de Cola Grande: 21/11,22/11 = 3,0');
  });

  it('al cambiar a semanal pide ese periodo y rotula cada semana por su lunes', () => {
    const { http, html } = abrir();
    http.expectOne('/api/reportes/ventas?periodo=DIA').flush(diario);
    const semanal = [...html().querySelectorAll('.periodos button')].find(b => b.textContent?.includes('Semanal')) as HTMLButtonElement;
    semanal.click();
    http.expectOne('/api/reportes/ventas?periodo=SEMANA').flush({
      ...diario, periodo: 'SEMANA', periodos: [periodo('2026-11-09', '2026-11-15', 9, 300), periodo('2026-11-16', '2026-11-22', 12, 410)],
    });
    expect(html().textContent).toContain('Pedidos realizados: 9 nov,16 nov = 9,12');
    expect(semanal.getAttribute('aria-pressed')).toBe('true');
  });

  it('el total muestra todo el historial mes a mes, con el año en cada barra', () => {
    const { http, html } = abrir();
    http.expectOne('/api/reportes/ventas?periodo=DIA').flush(diario);
    const total = [...html().querySelectorAll('.periodos button')].find(b => b.textContent?.trim() === 'Total') as HTMLButtonElement;
    total.click();
    http.expectOne('/api/reportes/ventas?periodo=TOTAL').flush({
      ...diario, periodo: 'TOTAL', periodos: [periodo('2025-12-01', '2025-12-31', 4, 120), periodo('2026-01-01', '2026-01-31', 6, 200)],
    });
    expect(html().textContent).toContain('Pedidos realizados: dic 25,ene 26 = 4,6');
    expect(html().textContent).toContain('Todo el historial');
  });

  it('busca un día elegido y lo muestra hora por hora', () => {
    const { http, html } = abrir();
    http.expectOne('/api/reportes/ventas?periodo=DIA').flush(diario);
    const dia = html().querySelector('input[type="date"]') as HTMLInputElement;
    dia.value = '2026-11-20';
    dia.dispatchEvent(new Event('input'));
    (html().querySelector('.busqueda button[type="submit"]') as HTMLButtonElement).click();

    http.expectOne('/api/reportes/ventas?periodo=FECHA&fecha=2026-11-20').flush({
      ...diario, periodo: 'FECHA',
      periodos: [{ ...periodo('2026-11-20', '2026-11-20', 0, 0), hora: 9 }, { ...periodo('2026-11-20', '2026-11-20', 3, 90), hora: 10 }],
    });
    const texto = html().textContent ?? '';
    expect(texto).toContain('Viendo: Viernes 20 de noviembre de 2026');
    expect(texto).toContain('Pedidos realizados: 9 h,10 h = 0,3');
    // Con la búsqueda activa ningún botón de periodo queda marcado.
    expect(html().querySelectorAll('.periodos button[aria-pressed="true"]').length).toBe(0);
  });

  it('busca un mes elegido día por día y al quitar el filtro vuelve a la vista diaria', () => {
    const { http, html } = abrir();
    http.expectOne('/api/reportes/ventas?periodo=DIA').flush(diario);
    const tipo = html().querySelector('#tipo-busqueda') as HTMLSelectElement;
    tipo.value = 'MES_ELEGIDO';
    tipo.dispatchEvent(new Event('change'));
    const mes = html().querySelector('input[type="month"]') as HTMLInputElement;
    mes.value = '2026-10';
    mes.dispatchEvent(new Event('input'));
    (html().querySelector('.busqueda button[type="submit"]') as HTMLButtonElement).click();

    http.expectOne('/api/reportes/ventas?periodo=MES_ELEGIDO&fecha=2026-10').flush({
      ...diario, periodo: 'MES_ELEGIDO', periodos: [periodo('2026-10-01', '2026-10-01', 2, 50), periodo('2026-10-02', '2026-10-02', 1, 30)],
    });
    expect(html().textContent).toContain('Viendo: Octubre de 2026');
    expect(html().textContent).toContain('Pedidos realizados: 1,2 = 2,1');

    const quitar = [...html().querySelectorAll('.busqueda button')].find(b => b.textContent?.includes('Quitar filtro')) as HTMLButtonElement;
    quitar.click();
    http.expectOne('/api/reportes/ventas?periodo=DIA').flush(diario);
    expect(html().textContent).not.toContain('Viendo:');
    expect(html().querySelector('.periodos button[aria-pressed="true"]')?.textContent?.trim()).toBe('Diario');
  });

  it('sin ventas en el periodo lo avisa en lugar del ranking', () => {
    const { http, html } = abrir();
    http.expectOne('/api/reportes/ventas?periodo=DIA').flush({ ...diario, productos: [] });
    expect(html().textContent).toContain('Todavía no hay ventas en este periodo.');
    expect(html().querySelector('.ranking')).toBeNull();
  });

  it('el menú del panel ofrece Reportes también al empleado', () => {
    const operacion = TestBed.createComponent(PanelGestion).componentInstance.operacion.map(s => s.texto);
    expect(operacion).toContain('Reportes');
  });
});
