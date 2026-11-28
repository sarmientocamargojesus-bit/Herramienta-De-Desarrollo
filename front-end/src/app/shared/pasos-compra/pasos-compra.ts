import { Component, computed, input } from '@angular/core';

// Pasos de la compra (carrito → entrega y pago → confirmado) para que el cliente sepa dónde está.
@Component({
  selector: 'app-pasos-compra',
  template: `
    <ol class="pasos" aria-label="Pasos del pedido">
      @for (p of pasos(); track p.numero) {
        <li [class]="p.clase" [attr.aria-current]="p.clase === 'actual' ? 'step' : null">
          <span class="numero">{{ p.clase === 'hecho' ? '✓' : p.numero }}</span><span class="texto">{{ p.texto }}</span>
        </li>
      }
    </ol>
  `,
  styleUrl: './pasos-compra.scss',
})
export class PasosCompra {
  readonly paso = input.required<1 | 2 | 3>();
  readonly pasos = computed(() => ['Tu pedido', 'Entrega y pago', 'Confirmado'].map((texto, i) => ({
    numero: i + 1, texto,
    clase: i + 1 < this.paso() ? 'hecho' : i + 1 === this.paso() ? 'actual' : 'pendiente',
  })));
}
