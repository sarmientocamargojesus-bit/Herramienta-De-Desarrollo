import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of, switchMap } from 'rxjs';
import { mensajeError } from '../../shared/errores';
import { AvisosService } from '../../services/avisos.service';
import { CarritoService } from '../../services/carrito.service';
import { PedidosService } from '../../services/pedidos.service';
import { SesionService } from '../../services/sesion.service';
import { DetallePedido as Linea, Pago, Pedido } from '../../models/product';
import { nombreEstado, SIGUIENTE_ESTADO } from '../../shared/estados-pedido';
import { EtiquetaEstado } from '../../shared/etiqueta-estado/etiqueta-estado';
import { ImagenProducto } from '../../shared/imagen-producto/imagen-producto';
import { IndicadorCarga } from '../../shared/indicador-carga/indicador-carga';
import { MensajeError } from '../../shared/mensaje-error/mensaje-error';
import { SeguimientoPedido } from '../../shared/seguimiento-pedido/seguimiento-pedido';

const METODOS: Record<string, string> = { YAPE: 'Yape', TARJETA: 'Tarjeta' };

@Component({
  imports: [EtiquetaEstado, DatePipe, DecimalPipe, RouterLink, MensajeError, IndicadorCarga, ImagenProducto, SeguimientoPedido],
  selector: 'app-detalle-pedido',
  templateUrl: './detalle-pedido.html',
  styleUrl: './detalle-pedido.scss',
})
export class DetallePedido implements OnInit {
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly servicio = inject(PedidosService);
  private readonly avisos = inject(AvisosService);
  private readonly carrito = inject(CarritoService);
  private readonly sesion = inject(SesionService);
  // El mismo detalle se abre desde /gestion/pedidos/:id y desde /mis-pedidos/:id; el regreso depende de ese origen.
  readonly enGestion = this.ruta.snapshot.pathFromRoot.flatMap(r => r.url.map(s => s.path))[0] === 'gestion';
  readonly pedido = signal<Pedido | null>(null);
  readonly detalles = signal<Linea[]>([]);
  readonly pago = signal<Pago | null>(null);
  readonly error = signal('');
  readonly cargando = signal(true);
  readonly avanzando = signal(false);
  readonly repitiendo = signal(false);
  // Solo en Gestión y solo si el estado actual tiene un paso siguiente (no en PENDIENTE, ENTREGADO ni CANCELADO).
  readonly siguiente = computed(() => { const p = this.pedido(); return this.enGestion && p ? SIGUIENTE_ESTADO[p.estado] ?? null : null; });
  readonly metodoPago = computed(() => { const p = this.pago(); return p ? METODOS[p.metodo] ?? p.metodo : ''; });

  ngOnInit(): void {
    const id = Number(this.ruta.snapshot.paramMap.get('id'));
    forkJoin({ pedido: this.servicio.obtener(id), detalles: this.servicio.detalles(id) }).subscribe({
      next: r => { this.pedido.set(r.pedido); this.detalles.set(r.detalles); this.cargando.set(false); this.cargarPago(id); },
      error: e => { this.error.set(mensajeError(e)); this.cargando.set(false); },
    });
  }

  // El pago lo ven el cliente dueño y el administrador (el empleado no tiene permiso). Si no hay, no se muestra.
  private cargarPago(id: number): void {
    if (this.enGestion && this.sesion.rol() !== 'ADMINISTRADOR') return;
    this.servicio.pago(id).pipe(catchError(() => of(null))).subscribe(pago => this.pago.set(pago));
  }

  avanzar(): void {
    const p = this.pedido(); const paso = this.siguiente();
    if (!p || !paso || this.avanzando()) return;
    this.avanzando.set(true); this.error.set('');
    this.servicio.cambiarEstado(p.id, paso.estado).subscribe({
      next: actualizado => { this.pedido.set(actualizado); this.avanzando.set(false); this.avisos.exito(`Pedido #${p.id}: ${nombreEstado(actualizado.estado)}.`); },
      error: e => { this.error.set(mensajeError(e)); this.avisos.error(mensajeError(e)); this.avanzando.set(false); },
    });
  }

  volverAPedir(): void {
    const p = this.pedido();
    if (!p || this.repitiendo()) return;
    this.repitiendo.set(true); this.error.set('');
    // Se vuelven a leer los productos para usar el stock de hoy.
    this.servicio.detalles(p.id).pipe(switchMap(lineas => this.carrito.repetirPedido(lineas))).subscribe({
      next: ({ agregados, noAgregados }) => {
        this.repitiendo.set(false);
        if (!agregados) { this.error.set('Los productos de este pedido ya no tienen stock.'); return; }
        const faltan = noAgregados.length ? ` Sin stock: ${noAgregados.join(', ')}.` : '';
        this.avisos.exito(`Agregamos ${agregados} ${agregados === 1 ? 'producto' : 'productos'} a tu pedido.${faltan}`);
        void this.router.navigateByUrl('/carrito');
      },
      error: e => { this.repitiendo.set(false); this.error.set(mensajeError(e)); },
    });
  }
}
