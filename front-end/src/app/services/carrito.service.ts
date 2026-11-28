import { HttpClient } from '@angular/common/http';
import { effect, inject, Injectable, signal } from '@angular/core';
import { catchError, concat, defer, from, lastValueFrom, map, Observable, of, switchMap, tap, toArray } from 'rxjs';
import { CarritoItem, DetallePedido, Producto } from '../models/product';
import { API_URL } from './api.config';
import { SesionService } from './sesion.service';
import { AvisosService } from './avisos.service';
import { mensajeError } from '../shared/errores';

const CLAVE = 'fast-food-carrito-invitado';

function fechaLocal(): string {
  const ahora = new Date();
  const digitos = (n: number) => String(n).padStart(2, '0');
  return `${ahora.getFullYear()}-${digitos(ahora.getMonth() + 1)}-${digitos(ahora.getDate())}T${digitos(ahora.getHours())}:${digitos(ahora.getMinutes())}:${digitos(ahora.getSeconds())}`;
}

function leerInvitado(): CarritoItem[] {
  try {
    const datos = JSON.parse(localStorage.getItem(CLAVE) || '[]') as CarritoItem[];
    return Array.isArray(datos) ? datos.filter(item => Number.isInteger(item.productoId) && item.cantidad > 0) : [];
  } catch { return []; }
}

@Injectable({ providedIn: 'root' })
export class CarritoService {
  private readonly http = inject(HttpClient);
  private readonly api = inject(API_URL);
  private readonly sesion = inject(SesionService);
  private readonly avisos = inject(AvisosService);
  readonly items = signal<CarritoItem[]>(leerInvitado());

  private ultimaOperacion: Promise<unknown> = Promise.resolve();

  constructor() {
    // Si la sesión del cliente termina (salida, vencimiento o 401), se muestra el carrito del navegador.
    effect(() => { if (!this.esCliente()) this.items.set(leerInvitado()); });
  }

  private esCliente(): boolean { return this.sesion.rol() === 'CLIENTE'; }
  // Los cambios del carrito del cliente se ejecutan uno después de otro: así cada clic parte de la
  // cantidad ya guardada por el anterior. Un error no detiene las operaciones siguientes.
  private enOrden<T>(operacion: () => Observable<T>): Observable<T> {
    const ejecucion = this.ultimaOperacion.catch(() => undefined).then(() => lastValueFrom(operacion()));
    this.ultimaOperacion = ejecucion;
    return from(ejecucion);
  }
  private actualizarInvitado(items: CarritoItem[], productos: Producto[]): CarritoItem[] {
    const porId = new Map(productos.map(p => [p.id, p]));
    const actualizados = items.flatMap(item => {
      const producto = porId.get(item.productoId);
      return producto ? [{ ...item, nombre: producto.nombre, precio: producto.precio, stock: producto.stock }] : [];
    });
    this.guardarInvitado(actualizados);
    return actualizados;
  }
  private guardarInvitado(items: CarritoItem[]): void {
    localStorage.setItem(CLAVE, JSON.stringify(items));
    this.items.set(items);
  }

  cargar(): Observable<CarritoItem[]> {
    if (!this.esCliente()) {
      const items = leerInvitado();
      this.items.set(items);
      if (!items.length) return of(items);
      // El carrito del navegador guarda una copia del precio y del stock: se actualiza con el menú actual
      // y se quitan los productos que ya no existen. Sin conexión se muestra lo guardado.
      return this.http.get<Producto[]>(`${this.api}/productos`).pipe(
        map(productos => this.actualizarInvitado(items, productos)),
        catchError(() => of(items))
      );
    }
    return this.http.get<CarritoItem[]>(`${this.api}/carrito`).pipe(tap(items => this.items.set(items)));
  }

  agregar(producto: Producto, cantidad = 1): Observable<CarritoItem[]> {
    if (!this.sesion.puedeComprar()) throw new Error('Las cuentas del personal no pueden hacer pedidos desde la tienda.');
    if (producto.stock < cantidad || cantidad < 1) throw new Error('El producto no tiene stock suficiente.');
    if (this.esCliente()) {
      return this.enOrden(() => this.cargar().pipe(
        switchMap(items => {
          const actual = items.find(item => item.productoId === producto.id)?.cantidad ?? 0;
          return this.http.put<CarritoItem>(`${this.api}/carrito/productos/${producto.id}`, { productoId: producto.id, cantidad: actual + cantidad });
        }),
        switchMap(() => this.cargar())
      ));
    }
    const actuales = leerInvitado();
    const anterior = actuales.find(item => item.productoId === producto.id);
    const nuevaCantidad = (anterior?.cantidad ?? 0) + cantidad;
    if (nuevaCantidad > Math.min(100, producto.stock)) throw new Error('No hay stock suficiente para esa cantidad.');
    const nuevos = anterior
      ? actuales.map(item => item.productoId === producto.id ? { ...item, cantidad: nuevaCantidad } : item)
      : [...actuales, { productoId: producto.id, nombre: producto.nombre, precio: producto.precio, stock: producto.stock, cantidad, fechaAgregado: fechaLocal() }];
    this.guardarInvitado(nuevos);
    return of(nuevos);
  }

  establecer(item: CarritoItem, cantidad: number): Observable<CarritoItem[]> {
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > Math.min(100, item.stock)) throw new Error('La cantidad supera el stock disponible.');
    if (this.esCliente()) return this.enOrden(() => this.http.put<CarritoItem>(`${this.api}/carrito/productos/${item.productoId}`, { productoId: item.productoId, cantidad })
      .pipe(switchMap(() => this.cargar())));
    const nuevos = leerInvitado().map(actual => actual.productoId === item.productoId ? { ...actual, cantidad } : actual);
    this.guardarInvitado(nuevos);
    return of(nuevos);
  }

  quitar(productoId: number): Observable<CarritoItem[]> {
    if (this.esCliente()) return this.enOrden(() => this.http.delete<void>(`${this.api}/carrito/productos/${productoId}`)
      .pipe(switchMap(() => this.cargar())));
    const nuevos = leerInvitado().filter(item => item.productoId !== productoId);
    this.guardarInvitado(nuevos);
    return of(nuevos);
  }

  // Quita el producto y ofrece "Deshacer" en un aviso durante unos segundos.
  quitarConAviso(item: CarritoItem): Observable<CarritoItem[]> {
    return this.quitar(item.productoId).pipe(tap(() => this.avisos.info(`Se quitó ${item.nombre}.`, 6000,
      { texto: 'Deshacer', ejecutar: () => this.devolver(item) })));
  }

  // Vuelve a agregar lo quitado, con el stock de hoy.
  private devolver(item: CarritoItem): void {
    const cantidad = Math.min(item.cantidad, item.stock);
    if (cantidad < 1) { this.avisos.error(`${item.nombre} ya no tiene stock.`); return; }
    const producto: Producto = { id: item.productoId, nombre: item.nombre, descripcion: '', precio: item.precio, stock: item.stock, categoria: '' };
    try {
      this.agregar(producto, cantidad).subscribe({ error: e => this.avisos.error(mensajeError(e)) });
    } catch (e) { this.avisos.error(mensajeError(e)); }
  }

  // "Volver a pedir": agrega las líneas de un pedido anterior con el stock de hoy. Si un producto ya no
  // alcanza se agrega lo que queda; si se agotó o no se pudo agregar, su nombre vuelve en noAgregados.
  repetirPedido(lineas: DetallePedido[]): Observable<{ agregados: number; noAgregados: string[] }> {
    const resultado = { agregados: 0, noAgregados: [] as string[] };
    const pasos = lineas.map(linea => {
      const cantidad = Math.min(linea.cantidad, linea.producto.stock);
      if (cantidad < 1) { resultado.noAgregados.push(linea.producto.nombre); return of(null); }
      return defer(() => this.agregar(linea.producto, cantidad)).pipe(
        tap(() => resultado.agregados += cantidad),
        catchError(() => { resultado.noAgregados.push(linea.producto.nombre); return of(null); })
      );
    });
    return concat(...pasos).pipe(toArray(), map(() => resultado));
  }

  importarInvitado(): Observable<CarritoItem[]> {
    const invitado = leerInvitado();
    if (!invitado.length || !this.esCliente()) return of([]);
    const datos = invitado.map(({ productoId, cantidad, fechaAgregado }) => ({ productoId, cantidad, fechaAgregado }));
    return this.http.post<CarritoItem[]>(`${this.api}/carrito/importar`, datos).pipe(tap(items => {
      localStorage.removeItem(CLAVE);
      this.items.set(items);
    }));
  }
}
