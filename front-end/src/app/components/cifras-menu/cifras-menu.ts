import { Component, input } from '@angular/core';

// Franja roja de la página de inicio con las cifras del menú que calcula la vitrina.
@Component({
  selector: 'app-cifras-menu',
  templateUrl: './cifras-menu.html',
  styleUrl: './cifras-menu.scss'
})
export class CifrasMenu {
  readonly cifras = input<{ valor: number; texto: string }[]>([]);
}
