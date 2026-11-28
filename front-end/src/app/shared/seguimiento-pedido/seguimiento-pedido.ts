import { Component, computed, input } from '@angular/core';

const ORDEN = ['CONFIRMADO', 'EN_PREPARACION', 'LISTO', 'ENTREGADO'];

// Barra de progreso de un pedido: confirmado → en preparación → listo → entregado.
// Un pedido cancelado o pendiente de pago muestra un aviso en lugar de la barra.
@Component({
  selector: 'app-seguimiento-pedido',
  template: `
    @if (aviso(); as a) {
      <p class="aviso" [class]="a.clase" role="status">{{ a.texto }}</p>
    } @else {
      <ol class="seguimiento" [class.compacto]="compacto()" aria-label="Estado del pedido">
        @for (p of pasos(); track p.texto) {
          <li [class]="p.clase" [attr.aria-current]="p.clase === 'actual' ? 'step' : null">
            <span class="marca">{{ p.clase === 'hecho' ? '✓' : p.numero }}</span>
            <span class="texto">{{ p.texto }}<small>{{ p.detalle }}</small></span>
          </li>
        }
      </ol>
    }
  `,
  styleUrl: './seguimiento-pedido.scss',
})
export class SeguimientoPedido {
  readonly estado = input.required<string>();
  readonly tipoEntrega = input<string>('RECOJO');
  readonly compacto = input(false);

  private readonly clave = computed(() => (this.estado() ?? '').toUpperCase());
  readonly aviso = computed(() => {
    if (this.clave() === 'CANCELADO') return { clase: 'cancelado', texto: 'Este pedido fue cancelado.' };
    if (this.clave() === 'PENDIENTE') return { clase: 'pendiente', texto: 'Pendiente de pago: el pedido se confirma al registrar el pago.' };
    return null;
  });
  readonly pasos = computed(() => {
    const actual = ORDEN.indexOf(this.clave());
    const listo = this.tipoEntrega() === 'DOMICILIO' ? 'Sale a tu dirección' : 'Para recoger en tienda';
    return [
      ['Confirmado', 'Pago aprobado'], ['En preparación', 'Lo estamos cocinando'], ['Listo', listo], ['Entregado', '¡Buen provecho!'],
    ].map(([texto, detalle], i) => ({
      numero: i + 1, texto, detalle,
      // Entregado es el final: ese paso también se marca como hecho.
      clase: i < actual || (i === actual && i === ORDEN.length - 1) ? 'hecho' : i === actual ? 'actual' : 'pendiente',
    }));
  });
}
