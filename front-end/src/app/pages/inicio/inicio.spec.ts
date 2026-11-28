import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { Producto } from '../../models/product';
import { Inicio } from "./inicio";

const producto = (id: number, nombre: string, categoria: string, stock = 5): Producto =>
  ({ id, nombre, descripcion: '', precio: 10, stock, categoria, categoriaId: id, tieneImagen: false });

describe("Inicio", () => {
  let component: Inicio;
  let fixture: ComponentFixture<Inicio>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [Inicio],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(Inicio);
    component = fixture.componentInstance;
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("muestra un adelanto con un producto con stock de cada categoría y el enlace al menú completo", () => {
    fixture.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/productos').flush([
      producto(1, 'Burger agotada', 'HAMBURGUESAS', 0), producto(1, 'Burger Brava', 'HAMBURGUESAS'),
      producto(2, 'Combo Clásico', 'COMBOS'), producto(3, 'Cola', 'BEBIDAS'),
    ]);
    http.expectOne('/api/categorias/activas').flush([
      { id: 1, nombre: 'HAMBURGUESAS', descripcion: '', activo: true },
      { id: 2, nombre: 'COMBOS', descripcion: '', activo: true },
      { id: 3, nombre: 'BEBIDAS', descripcion: '', activo: true },
    ]);
    fixture.detectChanges();
    expect(component.adelanto().map(p => p.nombre)).toEqual(['Burger Brava', 'Combo Clásico', 'Cola']);
    const html = fixture.nativeElement as HTMLElement;
    expect(html.querySelector('.ver-menu')?.getAttribute('href')).toBe('/menu');
    expect(html.querySelector('.ver-menu')?.textContent).toContain('Ver todo el menú (4)');
    const atajos = [...html.querySelectorAll('.atajos a')].map(a => a.getAttribute('href'));
    expect(atajos).toEqual(['/menu?categoria=hamburguesas', '/menu?categoria=combos', '/menu?categoria=bebidas']);
  });
});
