import { TestBed } from '@angular/core/testing';
import { AvisosService } from './avisos.service';

describe('AvisosService', () => {
  afterEach(() => vi.useRealTimers());

  it('muestra el aviso de éxito y lo oculta después de unos segundos', () => {
    vi.useFakeTimers();
    const avisos = TestBed.inject(AvisosService);
    avisos.exito('Producto guardado.');
    expect(avisos.mensaje()).toBe('Producto guardado.');
    vi.advanceTimersByTime(4000);
    expect(avisos.mensaje()).toBe('');
  });

  it('apila varios avisos y el más reciente es el último', () => {
    vi.useFakeTimers();
    const avisos = TestBed.inject(AvisosService);
    avisos.exito('Primero');
    vi.advanceTimersByTime(3000);
    avisos.exito('Segundo');
    expect(avisos.avisos().map(a => a.texto)).toEqual(['Primero', 'Segundo']);
    vi.advanceTimersByTime(3000);
    expect(avisos.mensaje()).toBe('Segundo');
  });

  it('cada tipo dura lo suyo y el error queda hasta que se cierra', () => {
    vi.useFakeTimers();
    const avisos = TestBed.inject(AvisosService);
    avisos.error('Sin conexión');
    avisos.advertencia('Stock bajo');
    avisos.info('Se quitó Papas');
    vi.advanceTimersByTime(60000);
    expect(avisos.avisos().map(a => a.tipo)).toEqual(['error']);
    avisos.cerrar(avisos.avisos()[0].id);
    expect(avisos.avisos()).toEqual([]);
  });

  it('un aviso repetido no se duplica y como máximo se muestran cuatro', () => {
    const avisos = TestBed.inject(AvisosService);
    avisos.error('Sin conexión');
    avisos.error('Sin conexión');
    expect(avisos.avisos().length).toBe(1);
    ['a', 'b', 'c', 'd', 'e'].forEach(t => avisos.info(t));
    expect(avisos.avisos().map(a => a.texto)).toEqual(['b', 'c', 'd', 'e']);
  });

  it('el botón del aviso ejecuta la acción y lo cierra', () => {
    const avisos = TestBed.inject(AvisosService);
    const deshacer = vi.fn();
    avisos.info('Se quitó Papas', 6000, { texto: 'Deshacer', ejecutar: deshacer });
    avisos.ejecutar(avisos.avisos()[0]);
    expect(deshacer).toHaveBeenCalled();
    expect(avisos.avisos()).toEqual([]);
  });

  it('se pueden cerrar todos', () => {
    const avisos = TestBed.inject(AvisosService);
    avisos.exito('Rol actualizado.');
    avisos.error('Algo falló');
    avisos.cerrar();
    expect(avisos.mensaje()).toBe('');
    expect(avisos.avisos()).toEqual([]);
  });
});
