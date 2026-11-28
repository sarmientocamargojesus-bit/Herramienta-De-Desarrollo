import { ComponentFixture, TestBed } from "@angular/core/testing";
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { InicioSesion } from "./inicio-sesion";

describe("InicioSesion", () => {
  let component: InicioSesion;
  let fixture: ComponentFixture<InicioSesion>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [InicioSesion],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(InicioSesion);
    component = fixture.componentInstance;
  });

  it("should create", () => {
    expect(component).toBeTruthy();
  });

  it("indica credenciales incorrectas en lugar de sesión vencida", () => {
    component.formulario.setValue({ correo: 'cliente@correo.com', contrasena: 'incorrecta' });
    component.enviar();

    TestBed.inject(HttpTestingController).expectOne('/api/auth/login').flush(
      { codigo: 401, mensaje: 'El correo o la contraseña son incorrectos' },
      { status: 401, statusText: 'Unauthorized' });

    expect(component.error()).toBe('El correo o la contraseña son incorrectos.');
    expect(component.enviando()).toBe(false);
  });
});

// A dónde lleva el login: a la página de la que vino ("volver") o, si no hay ninguna, al inicio.
describe("InicioSesion: destino después de entrar", () => {
  const respuesta = (rol: string) => ({ token: 't', tipo: 'Bearer', expiraEnSegundos: 3600, correo: 'ana@correo.com', rol });

  function entrar(rol: string, volver?: string) {
    TestBed.configureTestingModule({
      imports: [InicioSesion],
      providers: [
        provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(volver ? { volver } : {}) } } },
      ],
    });
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const login = TestBed.createComponent(InicioSesion).componentInstance;
    login.formulario.setValue({ correo: 'ana@correo.com', contrasena: 'secreta' });
    login.enviar();
    TestBed.inject(HttpTestingController).expectOne('/api/auth/login').flush(respuesta(rol));
    return navegar;
  }

  afterEach(() => sessionStorage.removeItem('fast-food-sesion'));

  it("un cliente que entra desde el encabezado va al inicio, no al carrito", () => {
    expect(entrar('CLIENTE')).toHaveBeenCalledWith('/');
  });

  it("un cliente que entra desde el carrito vuelve al carrito", () => {
    expect(entrar('CLIENTE', '/carrito')).toHaveBeenCalledWith('/carrito');
  });

  it("un destino de otro sitio se ignora y va al inicio", () => {
    expect(entrar('CLIENTE', '//otro-sitio.com')).toHaveBeenCalledWith('/');
  });

  it("el personal va al panel de gestión", () => {
    expect(entrar('EMPLEADO')).toHaveBeenCalledWith('/gestion');
  });
});
