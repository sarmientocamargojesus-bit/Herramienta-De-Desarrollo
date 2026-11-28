import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, switchMap } from 'rxjs';
import { DetallePedido, Pedido } from '../../models/product';
import { AvisosService } from '../../services/avisos.service';
import { CarritoService } from '../../services/carrito.service';
import { PedidosService } from '../../services/pedidos.service';
import { esReintentable, mensajeError } from '../../shared/errores';
import { EtiquetaEstado } from '../../shared/etiqueta-estado/etiqueta-estado';
import { ImagenProducto } from '../../shared/imagen-producto/imagen-producto';
import { IndicadorCarga } from '../../shared/indicador-carga/indicador-carga';
import { MensajeError } from '../../shared/mensaje-error/mensaje-error';
import { SeguimientoPedido } from '../../shared/seguimiento-pedido/seguimiento-pedido';

// Pedidos que todavía avanzan; el resto (entregados y cancelados) va al historial.
const EN_CURSO = ['PENDIENTE', 'CONFIRMADO', 'EN_PREPARACION', 'LISTO'];
type Pestana = 'curso' | 'historial';

@Component({
  imports: [DatePipe, DecimalPipe, RouterLink, EtiquetaEstado, MensajeError, IndicadorCarga, ImagenProducto, SeguimientoPedido],
  selector: 'app-mis-pedidos',
  templateUrl: './mis-pedidos.html',
  styleUrl: './mis-pedidos.scss',
})
export class MisPedidos implements OnInit {
  private readonly servicio = inject(PedidosService);
  private readonly carrito = inject(CarritoService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  readonly pedidos = signal<Pedido[]>([]);
  readonly error = signal('');
  readonly cargando = signal(true);
  readonly reintentable = signal(false);
  // Productos de los pedidos en curso, para mostrar sus fotos (se cargan aparte).
  readonly productos = signal<Record<number, DetallePedido[]>>({});
  readonly repitiendo = signal<number | null>(null);
  private readonly elegida = signal<Pestana | null>(null);

  // El pedido más reciente aparece primero.
  readonly ordenados = computed(() => [...this.pedidos()].sort((a, b) => b.fecha.localeCompare(a.fecha)));
  readonly enCurso = computed(() => this.ordenados().filter(p => EN_CURSO.includes(p.estado)));
  readonly historial = computed(() => this.ordenados().filter(p => !EN_CURSO.includes(p.estado)));
  // Sin elegir, se abre "En curso" si hay alguno; si no, el historial.
  readonly pestana = computed<Pestana>(() => this.elegida() ?? (this.enCurso().length ? 'curso' : 'historial'));

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.error.set(''); this.reintentable.set(false); this.cargando.set(true);
    this.servicio.mios().subscribe({
      next: pedidos => { this.pedidos.set(pedidos); this.cargando.set(false); this.cargarProductos(); },
      error: e => { this.error.set(mensajeError(e)); this.reintentable.set(esReintentable(e)); this.cargando.set(false); },
    });
  }

  private cargarProductos(): void {
    const activos = this.enCurso().slice(0, 5);
    if (!activos.length) return;
    // Si falla, la tarjeta se muestra igual, solo sin fotos.
    forkJoin(activos.map(p => this.servicio.detalles(p.id).pipe(map(l => [p.id, l] as const), catchError(() => of([p.id, []] as const)))))
      .subscribe(pares => this.productos.set(Object.fromEntries(pares)));
  }

  elegir(pestana: Pestana): void { this.elegida.set(pestana); }

  resumen(id: number): string {
    return (this.productos()[id] ?? []).map(l => `${l.cantidad}× ${l.producto.nombre}`).join(' · ');
  }

  entrega(p: Pedido): string { return p.tipoEntrega === 'DOMICILIO' ? 'Delivery' : 'Recojo en tienda'; }

  volverAPedir(p: Pedido): void {
    if (this.repitiendo()) return;
    this.repitiendo.set(p.id); this.error.set('');
    this.servicio.detalles(p.id).pipe(switchMap(lineas => this.carrito.repetirPedido(lineas))).subscribe({
      next: ({ agregados, noAgregados }) => {
        this.repitiendo.set(null);
        if (!agregados) { this.error.set('Los productos de ese pedido ya no tienen stock.'); return; }
        const faltan = noAgregados.length ? ` Sin stock: ${noAgregados.join(', ')}.` : '';
        this.avisos.exito(`Agregamos ${agregados} ${agregados === 1 ? 'producto' : 'productos'} a tu pedido.${faltan}`);
        void this.router.navigateByUrl('/carrito');
      },
      error: e => { this.repitiendo.set(null); this.error.set(mensajeError(e)); },
    });
  }
}
