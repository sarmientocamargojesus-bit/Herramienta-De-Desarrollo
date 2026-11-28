import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { CarritoItem, Producto } from '../../models/product';
import { AvisosService } from '../../services/avisos.service';
import { CarritoService } from '../../services/carrito.service';
import { CatalogoService } from '../../services/catalogo.service';
import { SesionService } from '../../services/sesion.service';
import { mensajeError } from '../../shared/errores';
import { ImagenProducto } from '../../shared/imagen-producto/imagen-producto';
import { IndicadorCarga } from '../../shared/indicador-carga/indicador-carga';
import { MensajeError } from '../../shared/mensaje-error/mensaje-error';
import { PasosCompra } from '../../shared/pasos-compra/pasos-compra';
import { SelectorCantidad } from '../../shared/selector-cantidad/selector-cantidad';

// Categorías que se sugieren para acompañar el pedido.
const ACOMPANAMIENTOS = ['BEBIDAS', 'PIQUEOS', 'POSTRES'];

@Component({
  imports: [DatePipe, DecimalPipe, RouterLink, MensajeError, SelectorCantidad, ImagenProducto, IndicadorCarga, PasosCompra],
  selector: 'app-carrito',
  templateUrl: './carrito.html',
  styleUrl: './carrito.scss',
})
export class Carrito implements OnInit {
  readonly servicio = inject(CarritoService);
  readonly sesion = inject(SesionService);
  private readonly catalogo = inject(CatalogoService);
  private readonly avisos = inject(AvisosService);
  readonly error = signal('');
  readonly cargando = signal(false);
  // El menú actual da la foto, la categoría y las sugerencias; sin él el carrito igual funciona.
  private readonly productos = signal<Producto[]>([]);

  readonly total = computed(() => this.servicio.items().reduce((s, i) => s + i.precio * i.cantidad, 0));
  readonly unidades = computed(() => this.servicio.items().reduce((s, i) => s + i.cantidad, 0));
  // Productos cuya cantidad guardada ya supera el stock (otro cliente compró mientras tanto).
  readonly sinStock = computed(() => this.servicio.items().filter(i => i.cantidad > i.stock));
  // Cada línea con su producto del menú (para la foto y la categoría).
  readonly lineas = computed(() => {
    const porId = new Map(this.productos().map(p => [p.id, p]));
    return this.servicio.items().map(item => ({
      item,
      producto: porId.get(item.productoId)
        ?? { id: item.productoId, nombre: item.nombre, descripcion: '', precio: item.precio, stock: item.stock, categoria: '' },
    }));
  });
  readonly sugerencias = computed(() => {
    if (!this.sesion.puedeComprar()) return [];
    const enCarrito = new Set(this.servicio.items().map(i => i.productoId));
    return this.productos()
      .filter(p => p.stock > 0 && !enCarrito.has(p.id) && ACOMPANAMIENTOS.includes(p.categoria))
      .slice(0, 3);
  });

  ngOnInit(): void {
    this.cargando.set(true);
    forkJoin({
      items: this.servicio.cargar(),
      productos: this.catalogo.productos().pipe(catchError(() => of([] as Producto[]))),
    }).subscribe({
      next: ({ productos }) => { this.productos.set(productos); this.cargando.set(false); },
      error: e => { this.error.set(mensajeError(e)); this.cargando.set(false); },
    });
  }

  maximo(item: CarritoItem): number { return Math.min(item.stock, 100); }

  // Si el stock bajó, el primer clic en − deja la cantidad directamente en el máximo disponible.
  cambiar(item: CarritoItem, cantidad: number): void {
    this.error.set('');
    try {
      this.servicio.establecer(item, Math.min(cantidad, this.maximo(item))).subscribe({ error: e => this.error.set(mensajeError(e)) });
    } catch (e) { this.error.set(mensajeError(e)); }
  }

  quitar(item: CarritoItem): void { this.servicio.quitarConAviso(item).subscribe({ error: e => this.error.set(mensajeError(e)) }); }

  agregarSugerencia(producto: Producto): void {
    this.error.set('');
    try {
      this.servicio.agregar(producto).subscribe({
        next: () => this.avisos.exito(`${producto.nombre} se agregó a tu pedido.`),
        error: e => { this.error.set(mensajeError(e)); this.avisos.error(mensajeError(e)); },
      });
    } catch (e) { this.error.set(mensajeError(e)); this.avisos.error(mensajeError(e)); }
  }
}
