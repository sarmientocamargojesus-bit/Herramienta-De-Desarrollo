import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { CarritoService } from '../../services/carrito.service';
import { SesionService } from '../../services/sesion.service';

@Component({
  selector: 'app-encabezado',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './encabezado.html',
  styleUrl: './encabezado.scss'
})
export class Encabezado {
  readonly sesion = inject(SesionService);
  readonly carrito = inject(CarritoService);
  private readonly router = inject(Router);
  // Al cerrar sesión se vuelve al inicio, igual que desde el panel: así una página privada
  // (Mis pedidos, checkout) no sigue mostrando los datos de la cuenta que salió.
  salir(): void { this.sesion.salir(); this.carrito.cargar().subscribe(); void this.router.navigateByUrl('/'); }
}
