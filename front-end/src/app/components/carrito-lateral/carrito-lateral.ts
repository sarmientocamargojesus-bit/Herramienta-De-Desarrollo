import { DecimalPipe } from '@angular/common';
import { Component, computed, DestroyRef, effect, ElementRef, HostListener, inject, signal, viewChild } from '@angular/core';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter } from 'rxjs';
import { CarritoItem, Producto } from '../../models/product';
import { CarritoService } from '../../services/carrito.service';
import { PanelCarritoService } from '../../services/panel-carrito.service';
import { mensajeError } from '../../shared/errores';
import { ImagenProducto } from '../../shared/imagen-producto/imagen-producto';
import { SelectorCantidad } from '../../shared/selector-cantidad/selector-cantidad';

// Páginas donde el panel no se muestra: ya enseñan el pedido completo.
const SIN_PANEL = ['/carrito', '/checkout'];

// Panel lateral con el pedido: aparece al agregar un producto y permite cambiar cantidades,
// quitar productos o ir al carrito con "Realizar pedido".
@Component({
  selector: 'app-carrito-lateral',
  imports: [DecimalPipe, RouterLink, ImagenProducto, SelectorCantidad],
  templateUrl: './carrito-lateral.html',
  styleUrl: './carrito-lateral.scss',
})
export class CarritoLateral {
  readonly carrito = inject(CarritoService);
  private readonly panel = inject(PanelCarritoService);
  private readonly router = inject(Router);
  private readonly cerrarBoton = viewChild<ElementRef<HTMLButtonElement>>('cerrarBoton');
  readonly error = signal('');
  private readonly ruta = signal(this.router.url);

  readonly visible = computed(() => this.panel.abierto() && !SIN_PANEL.some(r => this.ruta().startsWith(r)));
  readonly unidades = computed(() => this.carrito.items().reduce((s, i) => s + i.cantidad, 0));
  readonly subtotal = computed(() => this.carrito.items().reduce((s, i) => s + i.precio * i.cantidad, 0));
  readonly hayFalta = computed(() => this.carrito.items().some(i => i.cantidad > i.stock));

  constructor() {
    // Al cambiar de página el panel se cierra.
    const suscripcion = this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(e => {
      this.ruta.set((e as NavigationEnd).urlAfterRedirects);
      this.panel.cerrar();
    });
    inject(DestroyRef).onDestroy(() => suscripcion.unsubscribe());
    // Al abrirse, el foco va al botón de cerrar para que se pueda usar con el teclado.
    effect(() => { if (this.visible()) setTimeout(() => this.cerrarBoton()?.nativeElement.focus()); });
  }

  @HostListener('document:keydown.escape')
  alPresionarEscape(): void { if (this.visible()) this.cerrar(); }

  cerrar(): void { this.panel.cerrar(); this.error.set(''); }

  realizarPedido(): void {
    this.cerrar();
    void this.router.navigateByUrl('/carrito');
  }

  // Producto mínimo para mostrar la foto; si no tiene, se usa la ilustración.
  producto(item: CarritoItem): Producto {
    return { id: item.productoId, nombre: item.nombre, descripcion: '', precio: item.precio, stock: item.stock, categoria: '' };
  }

  maximo(item: CarritoItem): number { return Math.min(item.stock, 100); }

  // Si el stock bajó, el primer clic en − deja la cantidad en el máximo disponible.
  cambiar(item: CarritoItem, cantidad: number): void {
    this.error.set('');
    try {
      this.carrito.establecer(item, Math.min(cantidad, this.maximo(item))).subscribe({ error: e => this.error.set(mensajeError(e)) });
    } catch (e) { this.error.set(mensajeError(e)); }
  }

  quitar(item: CarritoItem): void {
    this.error.set('');
    this.carrito.quitar(item.productoId).subscribe({ error: e => this.error.set(mensajeError(e)) });
  }
}
