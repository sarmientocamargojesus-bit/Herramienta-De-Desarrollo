import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter, Router } from '@angular/router';
import { Encabezado } from '../components/encabezado/encabezado';
import { AvisosService } from '../services/avisos.service';
import { CarritoService } from '../services/carrito.service';
import { AVISO_LENTO, AVISO_SIN_CONEXION, conexionInterceptor, ESPERA_LENTA_MS } from '../services/conexion.interceptor';
import { SesionService } from '../services/sesion.service';
import { InicioSesion } from './inicio-sesion/inicio-sesion';

const CARRITO = 'fast-food-carrito-invitado';
const SESION = 'fast-food-sesion';
const avisos = () => TestBed.inject(AvisosService).avisos().map(a => [a.tipo, a.texto]);

describe('Avisos de las acciones', () => {
  beforeEach(() => {
    localStorage.removeItem(CARRITO); sessionStorage.removeItem(SESION);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([conexionInterceptor])), provideHttpClientTesting(), provideRouter([])],
    });
  });
  afterEach(() => { vi.useRealTimers(); localStorage.removeItem(CARRITO); sessionStorage.removeItem(SESION); });

  function login(): InicioSesion {
    const pagina = TestBed.createComponent(InicioSesion).componentInstance;
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    pagina.formulario.setValue({ correo: 'ana@correo.com', contrasena: 'secreta' });
    pagina.enviar();
    return pagina;
  }

  it('al iniciar sesión avisa en verde y cierra el error del intento anterior', () => {
    TestBed.inject(AvisosService).error('Correo o contraseña incorrectos.');
    login();
    TestBed.inject(HttpTestingController).expectOne('/api/auth/login')
      .flush({ token: 't', tipo: 'Bearer', expiraEnSegundos: 3600, correo: 'ana@correo.com', rol: 'CLIENTE' });
    expect(avisos()).toEqual([['exito', 'Sesión iniciada. ¡Qué bueno verte de nuevo!']]);
  });

  it('con correo o contraseña incorrectos avisa en rojo', () => {
    const pagina = login();
    TestBed.inject(HttpTestingController).expectOne('/api/auth/login')
      .flush({ mensaje: 'Credenciales inválidas' }, { status: 401, statusText: 'Unauthorized' });
    expect(avisos()).toEqual([['error', 'Correo o contraseña incorrectos.']]);
    expect(pagina.error()).toBe('El correo o la contraseña son incorrectos.');
  });

  it('al cerrar sesión avisa en verde', () => {
    vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    TestBed.createComponent(Encabezado).componentInstance.salir();
    expect(avisos()).toEqual([['exito', 'Sesión cerrada. ¡Vuelve pronto!']]);
  });

  it('cuando la sesión vence avisa en amarillo', () => {
    vi.useFakeTimers();
    sessionStorage.setItem(SESION, JSON.stringify({ token: 't', tipo: 'Bearer', expiraEnSegundos: 60, correo: 'a@correo.com', rol: 'CLIENTE', venceEn: Date.now() + 60000 }));
    const sesion = TestBed.inject(SesionService);
    expect(sesion.autenticado()).toBe(true);
    vi.advanceTimersByTime(60000);
    expect(sesion.autenticado()).toBe(false);
    expect(avisos()).toEqual([['advertencia', 'Tu sesión venció. Inicia sesión de nuevo para continuar.']]);
  });

  it('quitar un producto del carrito ofrece deshacer', () => {
    localStorage.setItem(CARRITO, JSON.stringify([
      { productoId: 1, nombre: 'Burger Brava', precio: 24.9, stock: 10, cantidad: 2, fechaAgregado: '2026-11-28T10:00:00' },
    ]));
    const carrito = TestBed.inject(CarritoService);
    carrito.cargar().subscribe();
    TestBed.inject(HttpTestingController).match('/api/productos').forEach(r => r.flush([{ id: 1, nombre: 'Burger Brava', descripcion: '', precio: 24.9, stock: 10, categoria: 'HAMBURGUESAS' }]));
    carrito.quitarConAviso(carrito.items()[0]).subscribe();
    expect(carrito.items()).toEqual([]);
    const aviso = TestBed.inject(AvisosService).avisos()[0];
    expect([aviso.tipo, aviso.texto, aviso.accion?.texto]).toEqual(['info', 'Se quitó Burger Brava.', 'Deshacer']);

    TestBed.inject(AvisosService).ejecutar(aviso);
    expect(carrito.items().map(i => [i.nombre, i.cantidad])).toEqual([['Burger Brava', 2]]);
  });

  it('sin conexión con el servidor avisa en rojo una sola vez', () => {
    const http = TestBed.inject(HttpClient);
    http.get('/api/productos').subscribe({ error: () => undefined });
    http.get('/api/categorias/activas').subscribe({ error: () => undefined });
    const control = TestBed.inject(HttpTestingController);
    control.expectOne('/api/productos').error(new ProgressEvent('error'), { status: 0 });
    control.expectOne('/api/categorias/activas').error(new ProgressEvent('error'), { status: 0 });
    expect(avisos()).toEqual([['error', AVISO_SIN_CONEXION]]);
  });

  it('si el servidor tarda, avisa que se está despertando', () => {
    vi.useFakeTimers();
    TestBed.inject(HttpClient).get('/api/productos').subscribe();
    vi.advanceTimersByTime(ESPERA_LENTA_MS);
    expect(avisos()).toEqual([['info', AVISO_LENTO]]);
    TestBed.inject(HttpTestingController).expectOne('/api/productos').flush([]);
  });

  it('una respuesta rápida no muestra el aviso de servidor lento', () => {
    vi.useFakeTimers();
    TestBed.inject(HttpClient).get('/api/productos').subscribe();
    TestBed.inject(HttpTestingController).expectOne('/api/productos').flush([]);
    vi.advanceTimersByTime(ESPERA_LENTA_MS * 2);
    expect(avisos()).toEqual([]);
  });
});
