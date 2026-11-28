import { Injectable, signal } from '@angular/core';

// Abre y cierra el panel lateral del carrito que aparece al agregar un producto.
@Injectable({ providedIn: 'root' })
export class PanelCarritoService {
  readonly abierto = signal(false);
  abrir(): void { this.abierto.set(true); }
  cerrar(): void { this.abierto.set(false); }
}
