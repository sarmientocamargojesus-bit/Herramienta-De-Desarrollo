import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { mensajeError } from '../../shared/errores';
import { PedidosService } from '../../services/pedidos.service';
import { Pedido } from '../../models/product';
import { EtiquetaEstado } from '../../shared/etiqueta-estado/etiqueta-estado';
import { MensajeError } from '../../shared/mensaje-error/mensaje-error';
import { PasosCompra } from '../../shared/pasos-compra/pasos-compra';
@Component({ imports: [DatePipe, DecimalPipe, RouterLink, EtiquetaEstado, MensajeError, PasosCompra], selector: 'app-confirmacion-pedido', templateUrl: './confirmacion-pedido.html', styleUrl: './confirmacion-pedido.scss' })
export class ConfirmacionPedido implements OnInit {
  private readonly ruta = inject(ActivatedRoute); private readonly pedidos = inject(PedidosService);
  readonly pedido = signal<Pedido|null>(null); readonly error = signal('');
  ngOnInit(): void { this.pedidos.obtener(Number(this.ruta.snapshot.paramMap.get('id'))).subscribe({next: p=>this.pedido.set(p),error:e=>this.error.set(mensajeError(e))}); }
}
