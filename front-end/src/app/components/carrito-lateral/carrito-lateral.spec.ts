import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { CarritoService } from '../../services/carrito.service';
import { PanelCarritoService } from '../../services/panel-carrito.service';
import { CarritoLateral } from './carrito-lateral';

const CARRITO = 'fast-food-carrito-invitado';

@Component({ template: '' })
class Vacia {}

describe('CarritoLateral', () => {
  beforeEach(() => {
    localStorage.setItem(CARRITO, JSON.stringify([
      { productoId: 1, nombre: 'Burger Brava', precio: 24.9, stock: 10, cantidad: 2, fechaAgregado: '2026-11-28T10:00:00' },
      { productoId: 2, nombre: 'Cola Grande', precio: 6.9, stock: 30, cantidad: 1, fechaAgregado: '2026-11-28T10:00:00' },
    ]));
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: '', component: Vacia }, { path: 'carrito', component: Vacia }, { path: 'productos/:id', component: Vacia }])],
    });
  });
  afterEach(() => localStorage.removeItem(CARRITO));

  function abrir() {
    const fixture = TestBed.createComponent(CarritoLateral);
    TestBed.inject(PanelCarritoService).abrir();
    fixture.detectChanges();
    return { fixture, html: () => { fixture.detectChanges(); return fixture.nativeElement as HTMLElement; } };
  }

  it('cerrado no muestra nada; abierto muestra cada producto con su precio, cantidad y el subtotal', () => {
    const fixture = TestBed.createComponent(CarritoLateral);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]')).toBeNull();

    const { html } = abrir();
    const texto = html().textContent ?? '';
    expect(texto).toContain('Tu pedido (3 productos)');
    expect(texto).toContain('Burger Brava');
    expect(texto).toContain('S/ 24.90 c/u');
    expect(texto).toContain('S/ 49.80');
    expect(texto).toContain('S/ 56.70');
  });

  it('el + y el − cambian la cantidad, y quitar saca el producto', () => {
    const { html } = abrir();
    const botones = html().querySelectorAll('app-selector-cantidad button');
    (botones[1] as HTMLButtonElement).click();
    expect(TestBed.inject(CarritoService).items()[0].cantidad).toBe(3);
    (html().querySelectorAll('app-selector-cantidad button')[0] as HTMLButtonElement).click();
    expect(TestBed.inject(CarritoService).items()[0].cantidad).toBe(2);
    (html().querySelector('.quitar') as HTMLButtonElement).click();
    expect(TestBed.inject(CarritoService).items().map(i => i.nombre)).toEqual(['Cola Grande']);
  });

  it('"Realizar pedido" cierra el panel y lleva al carrito', () => {
    const { html } = abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    (html().querySelector('.realizar') as HTMLButtonElement).click();
    expect(navegar).toHaveBeenCalledWith('/carrito');
    expect(TestBed.inject(PanelCarritoService).abierto()).toBe(false);
  });

  it('se cierra con Escape, con el fondo y al cambiar de página', async () => {
    const { html } = abrir();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(html().querySelector('[role="dialog"]')).toBeNull();

    TestBed.inject(PanelCarritoService).abrir();
    (html().querySelector('.fondo') as HTMLElement).click();
    expect(TestBed.inject(PanelCarritoService).abierto()).toBe(false);

    TestBed.inject(PanelCarritoService).abrir();
    await TestBed.inject(Router).navigateByUrl('/productos/1');
    expect(TestBed.inject(PanelCarritoService).abierto()).toBe(false);
  });

  it('no aparece en la página del carrito, que ya muestra el pedido completo', async () => {
    const fixture = TestBed.createComponent(CarritoLateral);
    await TestBed.inject(Router).navigateByUrl('/carrito');
    TestBed.inject(PanelCarritoService).abrir();
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('[role="dialog"]')).toBeNull();
  });
});
