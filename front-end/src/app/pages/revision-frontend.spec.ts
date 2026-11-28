import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { TarjetaProducto } from '../components/tarjeta-producto/tarjeta-producto';
import { Producto } from '../models/product';
import { autenticacionInterceptor } from '../services/autenticacion.interceptor';
import { CarritoService } from '../services/carrito.service';
import { Carrito } from './carrito/carrito';
import { FormularioProducto } from './formulario-producto/formulario-producto';

const SESION = 'fast-food-sesion';
const CARRITO = 'fast-food-carrito-invitado';

function iniciarSesion(rol: string): void {
  sessionStorage.setItem(SESION, JSON.stringify({
    token: 'token-prueba', tipo: 'Bearer', expiraEnSegundos: 3600, correo: 'ana@correo.com', rol, venceEn: Date.now() + 3600000
  }));
}

const burger: Producto = { id: 1, nombre: 'Burger Brava', descripcion: '', precio: 24.9, stock: 5, categoria: 'HAMBURGUESAS' };

describe('Revisión del frontend', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([autenticacionInterceptor])), provideHttpClientTesting(), provideRouter([])],
    });
  });
  afterEach(() => { sessionStorage.removeItem(SESION); localStorage.removeItem(CARRITO); });

  it('el personal no ve "Agregar" ni puede llenar un carrito', () => {
    iniciarSesion('EMPLEADO');
    const fixture = TestBed.createComponent(TarjetaProducto);
    fixture.componentRef.setInput('product', burger);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('button')).toBeNull();
    expect(() => TestBed.inject(CarritoService).agregar(burger)).toThrowError(/personal/);
  });

  it('el visitante sí ve "Agregar"', () => {
    const fixture = TestBed.createComponent(TarjetaProducto);
    fixture.componentRef.setInput('product', burger);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('button')?.textContent).toContain('Agregar');
  });

  it('si la sesión venció en una ruta protegida, lleva al inicio de sesión', () => {
    iniciarSesion('CLIENTE');
    const router = TestBed.inject(Router);
    const navegar = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    TestBed.inject(HttpClient).get('/api/pedidos/mios').subscribe({ error: () => undefined });
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.headers.has('Authorization')).flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne(r => !r.headers.has('Authorization')).flush(null, { status: 401, statusText: 'Unauthorized' });

    expect(navegar).toHaveBeenCalledWith(['/iniciar-sesion'], { queryParams: { volver: '/' } });
  });

  it('una ruta pública que responde sin token no redirige', () => {
    iniciarSesion('CLIENTE');
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate');
    TestBed.inject(HttpClient).get('/api/productos').subscribe();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne(r => r.headers.has('Authorization')).flush(null, { status: 401, statusText: 'Unauthorized' });
    http.expectOne(r => !r.headers.has('Authorization')).flush([]);
    expect(navegar).not.toHaveBeenCalled();
  });

  it('el carrito marca los productos sin stock suficiente y deja bajar la cantidad', () => {
    localStorage.setItem(CARRITO, JSON.stringify([
      { productoId: 1, nombre: 'Burger Brava', precio: 24.9, stock: 5, cantidad: 3, fechaAgregado: '2026-11-11T10:00:00' },
    ]));
    const fixture = TestBed.createComponent(Carrito);
    fixture.detectChanges();
    // El menú actual dice que solo queda 1 (lo piden el carrito del navegador y la página, para fotos y sugerencias).
    TestBed.inject(HttpTestingController).match('/api/productos').forEach(r => r.flush([{ ...burger, stock: 1 }]));
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    expect(html.textContent).toContain('Solo quedan 1. Baja la cantidad para continuar.');
    expect(html.querySelector('a[href^="/iniciar-sesion"]')).toBeNull();

    (html.querySelector('app-selector-cantidad button') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(TestBed.inject(CarritoService).items()[0].cantidad).toBe(1);
    expect(html.textContent).not.toContain('Solo quedan');
  });

  it('el formulario muestra la categoría inactiva del producto sin permitir guardarla', () => {
    const fixture = TestBed.createComponent(FormularioProducto);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/categorias').flush([
      { id: 1, nombre: 'COMBOS', descripcion: '', activo: true },
      { id: 2, nombre: 'TEMPORADA', descripcion: '', activo: false },
    ]);
    const formulario = fixture.componentInstance;
    formulario.form.setValue({ nombre: 'Combo Navidad', descripcion: '', precio: 30, stock: 2, categoria: 'TEMPORADA' });
    fixture.detectChanges();
    const html = fixture.nativeElement as HTMLElement;
    const opcion = [...html.querySelectorAll('option')].find(o => o.textContent?.includes('TEMPORADA')) as HTMLOptionElement;
    expect(opcion.disabled).toBe(true);
    expect(opcion.textContent).toContain('(inactiva)');

    formulario.guardar();
    expect(formulario.error()).toContain('inactiva');
    TestBed.inject(HttpTestingController).expectNone('/api/productos');
  });
});
