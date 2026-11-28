import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvisosService, TipoAviso } from '../../services/avisos.service';

// Muestra la pila de avisos (éxito, error, advertencia, información) arriba a la derecha.
@Component({
  imports: [RouterLink],
  selector: 'app-aviso-exito',
  templateUrl: './aviso-exito.html',
  styleUrl: './aviso-exito.scss',
})
export class AvisoExito {
  readonly avisos = inject(AvisosService);
  readonly iconos: Record<TipoAviso, string> = { exito: '✓', error: '!', advertencia: '!', info: 'i' };
}
