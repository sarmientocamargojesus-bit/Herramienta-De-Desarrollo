import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Producto } from '../../models/product';
import { PanelCarritoService } from '../../services/panel-carrito.service';
import { Menu } from './menu';

const producto = (id: number, nombre: string, categoria: string, precio: number, categoriaId: number): Producto =>
  ({ id, nombre, descripcion: '', precio, stock: 5, categoria, categoriaId, tieneImagen: false });
const hamburguesa = producto(1, 'Hamburguesa clásica', 'HAMBURGUESAS', 12.5, 1);
const papas = producto(2, 'Papas fritas', 'PIQUEOS', 6, 3);
const combo = producto(3, 'Combo Doble', 'COMBOS', 54.9, 2);
const retirado = producto(4, 'Postre retirado', 'POSTRES', 8, 9);
const categorias = [
  { id: 1, nombre: 'HAMBURGUESAS', descripcion: '', activo: true },
  { id: 2, nombre: 'COMBOS', descripcion: '', activo: true },
  { id: 3, nombre: 'PIQUEOS', descripcion: '', activo: true },
];

describe('Menu (/menu)', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: 'menu', component: Menu }])],
    });
  });
  afterEach(() => vi.useRealTimers());

  async function abrir(url = '/menu') {
    const harness = await RouterTestingHarness.create();
    const menu = await harness.navigateByUrl(url, Menu);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/productos').flush([hamburguesa, papas, combo, retirado]);
    http.expectOne('/api/categorias/activas').flush(categorias);
    harness.detectChanges();
    return { harness, menu, http, html: () => { harness.detectChanges(); return harness.routeNativeElement!; } };
  }

  it('agrupa todo el menú por categoría, con sus totales, y oculta las categorías inactivas', async () => {
    const { menu, html } = await abrir();
    expect(menu.grupos().map(g => [g.titulo, g.productos.map(p => p.nombre)])).toEqual([
      ['Combos', ['Combo Doble']], ['Hamburguesas', ['Hamburguesa clásica']], ['Piqueos', ['Papas fritas']],
    ]);
    expect(menu.categorias().map(c => `${c.nombre} ${c.cantidad}`)).toEqual(['Todo el menú 3', 'Combos 1', 'Hamburguesas 1', 'Piqueos 1']);
    expect(html().textContent).not.toContain('Postre retirado');
  });

  it('abre la categoría pedida en la dirección y la cambia al elegir otra', async () => {
    const { menu, html } = await abrir('/menu?categoria=piqueos');
    expect(menu.visibles().map(p => p.nombre)).toEqual(['Papas fritas']);
    expect(html().querySelectorAll('.grupo h2').length).toBe(0);

    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const combos = [...html().querySelectorAll('.categorias button')].find(b => b.textContent?.includes('Combos')) as HTMLButtonElement;
    combos.click();
    expect(menu.visibles().map(p => p.nombre)).toEqual(['Combo Doble']);
    expect(navegar).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { categoria: 'combos' } }));
  });

  it('una categoría desconocida en la dirección vuelve a todo el menú', async () => {
    const { menu } = await abrir('/menu?categoria=helados');
    expect(menu.seleccion()).toBe('TODAS');
    expect(menu.visibles().length).toBe(3);
  });

  it('ordena por precio y por nombre', async () => {
    const { menu } = await abrir('/menu?categoria=combos');
    menu.elegir('TODAS');
    menu.cambiarOrden('menor');
    expect(menu.visibles().map(p => p.precio)).toEqual([6, 12.5, 54.9]);
    menu.cambiarOrden('mayor');
    expect(menu.visibles().map(p => p.precio)).toEqual([54.9, 12.5, 6]);
    menu.cambiarOrden('nombre');
    expect(menu.visibles().map(p => p.nombre)).toEqual(['Combo Doble', 'Hamburguesa clásica', 'Papas fritas']);
  });

  it('espera a que se deje de escribir, busca una sola vez y muestra los resultados sin agrupar', async () => {
    const { menu, http } = await abrir();
    vi.useFakeTimers();
    menu.busqueda.setValue('ham');
    vi.advanceTimersByTime(100);
    menu.busqueda.setValue('hamb');
    vi.advanceTimersByTime(300);
    const peticion = http.expectOne(req => req.url === '/api/productos/buscar');
    expect(peticion.request.params.get('nombre')).toBe('hamb');
    expect(menu.buscando()).toBe(true);
    peticion.flush([hamburguesa]);
    expect(menu.buscando()).toBe(false);
    expect(menu.visibles()).toEqual([hamburguesa]);
    expect(menu.grupos()).toEqual([{ titulo: '', productos: [hamburguesa] }]);
  });

  it('cancela la búsqueda anterior y al borrarla vuelve a mostrar todo', async () => {
    const { menu, http } = await abrir();
    vi.useFakeTimers();
    menu.busqueda.setValue('ham');
    vi.advanceTimersByTime(300);
    const anterior = http.expectOne(req => req.params.get('nombre') === 'ham');
    menu.busqueda.setValue('papas');
    vi.advanceTimersByTime(300);
    const actual = http.expectOne(req => req.params.get('nombre') === 'papas');
    expect(anterior.cancelled).toBe(true);
    actual.flush([papas]);
    expect(menu.visibles()).toEqual([papas]);

    menu.busqueda.setValue('  ');
    vi.advanceTimersByTime(300);
    http.expectNone(req => req.url === '/api/productos/buscar');
    expect(menu.visibles().length).toBe(3);
  });

  it('agregar desde el menú abre el panel del pedido', async () => {
    const { menu } = await abrir();
    menu.agregar(papas);
    expect(TestBed.inject(PanelCarritoService).abierto()).toBe(true);
  });
});
