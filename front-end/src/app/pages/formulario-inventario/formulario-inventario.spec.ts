import { TestBed } from "@angular/core/testing";
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { AvisosService } from '../../services/avisos.service';
import { FormularioInventario } from "./formulario-inventario";

const inventario = (stock: number) => ({
  id: 18, stockMinimo: 5, fechaStockBajo: null, fechaAgotado: null,
  producto: { id: 19, nombre: 'Cheesecake de Fresa', descripcion: '', precio: 10.5, stock, categoria: 'POSTRES' },
});

describe("FormularioInventario: agregar o quitar stock", () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: 'gestion/inventario/:id/editar', component: FormularioInventario }])],
    });
  });

  async function abrir(stock = 5) {
    const harness = await RouterTestingHarness.create();
    const pagina = await harness.navigateByUrl('/gestion/inventario/18/editar', FormularioInventario);
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/inventarios/18').flush(inventario(stock));
    harness.detectChanges();
    return { harness, pagina, http, html: () => { harness.detectChanges(); return harness.routeNativeElement!; } };
  }

  it("agrega unidades y muestra el stock nuevo antes de guardar", async () => {
    const { pagina, http, html } = await abrir();
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    pagina.form.setValue({ operacion: 'AGREGAR', cantidad: 12 });
    expect(html().textContent).toContain('Stock nuevo: 17 unidades');
    expect(html().textContent).toContain('Disponible');

    pagina.guardar();
    const peticion = http.expectOne({ method: 'PUT', url: '/api/inventarios/18/stock' });
    expect(peticion.request.body).toEqual({ cantidad: 12 });
    peticion.flush(inventario(17));
    expect(TestBed.inject(AvisosService).mensaje()).toBe('Stock de Cheesecake de Fresa actualizado: 17 unidades.');
    expect(navegar).toHaveBeenCalledWith('/gestion/inventario');
  });

  it("quitar envía la cantidad en negativo", async () => {
    const { pagina, http, html } = await abrir();
    pagina.form.setValue({ operacion: 'QUITAR', cantidad: 2 });
    expect(html().textContent).toContain('Stock nuevo: 3 unidades');
    pagina.guardar();
    expect(http.expectOne({ method: 'PUT', url: '/api/inventarios/18/stock' }).request.body).toEqual({ cantidad: -2 });
  });

  it("no deja quitar más de lo que hay", async () => {
    const { pagina, http, html } = await abrir(5);
    pagina.form.setValue({ operacion: 'QUITAR', cantidad: 6 });
    expect(html().textContent).toContain('Solo hay 5 unidades: no puedes quitar más.');
    expect((html().querySelector('button.primario') as HTMLButtonElement).disabled).toBe(true);
    pagina.guardar();
    http.expectNone('/api/inventarios/18/stock');
  });

  it("rechaza una cantidad vacía o mayor que el límite", async () => {
    const { pagina, http } = await abrir();
    pagina.form.controls.cantidad.setValue(1001);
    pagina.guardar();
    expect(pagina.form.controls.cantidad.hasError('max')).toBe(true);
    http.expectNone('/api/inventarios/18/stock');
  });
});
