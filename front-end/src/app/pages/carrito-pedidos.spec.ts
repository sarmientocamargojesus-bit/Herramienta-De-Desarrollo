import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { DetallePedido as Linea, Producto } from '../models/product';
import { AvisosService } from '../services/avisos.service';
import { CarritoService } from '../services/carrito.service';
import { SeguimientoPedido } from '../shared/seguimiento-pedido/seguimiento-pedido';
import { Carrito } from './carrito/carrito';
import { DetallePedido } from './detalle-pedido/detalle-pedido';
import { MisPedidos } from './mis-pedidos/mis-pedidos';

const CARRITO = 'fast-food-carrito-invitado';
const SESION = 'fast-food-sesion';
const producto = (id: number, nombre: string, stock: number, categoria = 'HAMBURGUESAS'): Producto =>
  ({ id, nombre, descripcion: '', precio: 10, stock, categoria });
const linea = (id: number, p: Producto, cantidad: number): Linea => ({ id, producto: p, cantidad, precioUnitario: 10, subtotal: 10 * cantidad });

describe('Carrito y Mis pedidos', () => {
  beforeEach(() => {
    // Empieza sin carrito ni sesión, aunque otra prueba haya dejado datos en el navegador.
    localStorage.removeItem(CARRITO); sessionStorage.removeItem(SESION);
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(), provideHttpClientTesting(),
        provideRouter([{ path: 'mis-pedidos/:id', component: DetallePedido }, { path: 'gestion/pedidos/:id', component: DetallePedido }]),
      ],
    });
  });
  afterEach(() => { localStorage.removeItem(CARRITO); sessionStorage.removeItem(SESION); });

  it('volver a pedir agrega lo que hay en stock y avisa lo que se agotó', () => {
    let resultado: { agregados: number; noAgregados: string[] } | undefined;
    TestBed.inject(CarritoService).repetirPedido([
      linea(1, producto(1, 'Burger', 5), 2),
      linea(2, producto(2, 'Cola', 1, 'BEBIDAS'), 3),
      linea(3, producto(3, 'Papas', 0, 'PIQUEOS'), 1),
    ]).subscribe(r => resultado = r);
    // La cola solo tiene 1 unidad: se agrega esa; las papas están agotadas.
    expect(resultado).toEqual({ agregados: 3, noAgregados: ['Papas'] });
    expect(TestBed.inject(CarritoService).items().map(i => [i.nombre, i.cantidad])).toEqual([['Burger', 2], ['Cola', 1]]);
  });

  it('la barra de progreso marca lo hecho y el paso actual', () => {
    const fixture = TestBed.createComponent(SeguimientoPedido);
    fixture.componentRef.setInput('estado', 'EN_PREPARACION');
    fixture.detectChanges();
    const clases = [...(fixture.nativeElement as HTMLElement).querySelectorAll('li')].map(li => li.className);
    expect(clases).toEqual(['hecho', 'actual', 'pendiente', 'pendiente']);

    fixture.componentRef.setInput('estado', 'CANCELADO');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Este pedido fue cancelado.');
  });

  it('el carrito sugiere acompañamientos que todavía no están en el pedido', () => {
    localStorage.setItem(CARRITO, JSON.stringify([
      { productoId: 1, nombre: 'Burger', precio: 10, stock: 5, cantidad: 1, fechaAgregado: '2026-11-27T10:00:00' },
    ]));
    const fixture = TestBed.createComponent(Carrito);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).match('/api/productos').forEach(r => r.flush([
      producto(1, 'Burger', 5), producto(6, 'Cola', 9, 'BEBIDAS'), producto(7, 'Agua', 0, 'BEBIDAS'), producto(8, 'Combo', 9, 'COMBOS'),
    ]));
    fixture.detectChanges();
    // Solo bebidas, piqueos o postres con stock: ni el combo ni el agua agotada.
    expect(fixture.componentInstance.sugerencias().map(p => p.nombre)).toEqual(['Cola']);
    (fixture.nativeElement.querySelector('.sugerencias button') as HTMLButtonElement).click();
    expect(TestBed.inject(CarritoService).items().map(i => i.nombre)).toEqual(['Burger', 'Cola']);
  });

  it('desde el historial, volver a pedir lleva al carrito con los productos', () => {
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(MisPedidos);
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/pedidos/mios').flush([{ id: 4, fecha: '2026-11-20T20:00:00', estado: 'ENTREGADO', tipoEntrega: 'DOMICILIO', total: 20 }]);
    fixture.detectChanges();
    // Sin pedidos en curso se abre el historial.
    const boton = [...fixture.nativeElement.querySelectorAll('.historial button')].find((b: Element) => b.textContent?.includes('Volver a pedir')) as HTMLButtonElement;
    boton.click();
    http.expectOne('/api/pedidos/4/detalles').flush([linea(1, producto(1, 'Burger', 5), 2)]);
    expect(TestBed.inject(CarritoService).items()[0].cantidad).toBe(2);
    expect(TestBed.inject(AvisosService).mensaje()).toBe('Agregamos 2 productos a tu pedido.');
    expect(navegar).toHaveBeenCalledWith('/carrito');
  });

  it('el cliente ve el pago simulado y el botón para volver a pedir', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/mis-pedidos/9', DetallePedido);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/pedidos/9').flush({ id: 9, fecha: '2026-11-27T13:42:00', estado: 'LISTO', tipoEntrega: 'RECOJO', subtotal: 20, costoEntrega: 0, total: 20 });
    http.expectOne('/api/pedidos/9/detalles').flush([linea(1, producto(1, 'Burger', 5), 2)]);
    http.expectOne('/api/pagos/pedido/9').flush({ id: 3, metodo: 'YAPE', estado: 'APROBADO', monto: 20, fecha: '2026-11-27T13:42:00' });
    harness.detectChanges();
    const texto = harness.routeNativeElement!.textContent ?? '';
    expect(texto).toContain('Yape (simulado)');
    expect(texto).toContain('Volver a pedir lo mismo');
    expect(texto).toContain('Para recoger en tienda');
  });

  it('el empleado no pide el pago (no tiene permiso) ni ve volver a pedir', async () => {
    sessionStorage.setItem(SESION, JSON.stringify({ token: 't', tipo: 'Bearer', expiraEnSegundos: 3600, correo: 'e@correo.com', rol: 'EMPLEADO', venceEn: Date.now() + 3600000 }));
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/gestion/pedidos/9', DetallePedido);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/pedidos/9').flush({ id: 9, fecha: '2026-11-27T13:42:00', estado: 'CONFIRMADO', tipoEntrega: 'RECOJO', subtotal: 20, costoEntrega: 0, total: 20, usuario: { nombre: 'Ana', correo: 'a@correo.com' } });
    http.expectOne('/api/pedidos/9/detalles').flush([]);
    harness.detectChanges();
    http.expectNone('/api/pagos/pedido/9');
    expect(harness.routeNativeElement!.textContent).not.toContain('Volver a pedir');
  });
});
