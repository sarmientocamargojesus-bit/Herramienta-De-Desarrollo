import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AvisosService } from '../../services/avisos.service';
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
  private readonly avisos = inject(AvisosService);
  // Al cerrar sesión se vuelve al inicio, igual que desde el panel: así una página privada
  // (Mis pedidos, checkout) no sigue mostrando los datos de la cuenta que salió.
  salir(): void { this.sesion.salir(); this.carrito.cargar().subscribe(); this.avisos.exito('Sesión cerrada. ¡Vuelve pronto!'); void this.router.navigateByUrl('/'); }
}
