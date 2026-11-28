import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AvisosService } from '../../services/avisos.service';
import { mensajeError } from '../../shared/errores';
import { GestionService } from '../../services/gestion.service';
import { Inventario } from '../../models/product';
import { estadoStock } from '../../shared/stock';
import { EtiquetaEstado } from '../../shared/etiqueta-estado/etiqueta-estado';
import { IndicadorCarga } from '../../shared/indicador-carga/indicador-carga';
import { MensajeError } from '../../shared/mensaje-error/mensaje-error';

// Mismo límite que el backend para un solo ajuste.
const MAX_AJUSTE = 1000;

// Agregar o quitar unidades del stock de un producto (empleado y administrador).
@Component({
  imports: [ReactiveFormsModule, RouterLink, MensajeError, EtiquetaEstado, IndicadorCarga],
  selector: 'app-formulario-inventario',
  templateUrl: './formulario-inventario.html',
  styleUrl: './formulario-inventario.scss',
})
export class FormularioInventario implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly servicio = inject(GestionService);
  private readonly avisos = inject(AvisosService);
  readonly id = Number(this.ruta.snapshot.paramMap.get('id'));
  readonly inventario = signal<Inventario | null>(null);
  readonly error = signal('');
  readonly enviando = signal(false);
  readonly cargando = signal(true);
  readonly maximo = MAX_AJUSTE;
  readonly estado = estadoStock;

  readonly form = this.fb.nonNullable.group({
    operacion: ['AGREGAR' as 'AGREGAR' | 'QUITAR', Validators.required],
    cantidad: [1, [Validators.required, Validators.min(1), Validators.max(MAX_AJUSTE), Validators.pattern(/^\d+$/)]],
  });
  private readonly valores = toSignal(this.form.valueChanges, { initialValue: this.form.getRawValue() });

  // Unidades con signo: positivas al agregar, negativas al quitar (null si la cantidad no es válida).
  private readonly ajuste = computed(() => {
    const cantidad = Number(this.valores().cantidad);
    if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_AJUSTE) return null;
    return this.valores().operacion === 'QUITAR' ? -cantidad : cantidad;
  });
  // Cómo quedará el producto antes de guardar.
  readonly nuevoStock = computed(() => {
    const i = this.inventario(); const ajuste = this.ajuste();
    return i && ajuste !== null ? i.producto.stock + ajuste : null;
  });
  readonly quitaDeMas = computed(() => (this.nuevoStock() ?? 0) < 0);

  ngOnInit(): void {
    this.servicio.inventario(this.id).subscribe({
      next: i => { this.inventario.set(i); this.cargando.set(false); },
      error: e => { this.error.set(mensajeError(e)); this.cargando.set(false); },
    });
  }

  guardar(): void {
    const ajuste = this.ajuste();
    if (this.form.invalid || ajuste === null) { this.form.markAllAsTouched(); return; }
    if (this.quitaDeMas() || this.enviando()) return;
    this.enviando.set(true); this.error.set('');
    this.servicio.ajustarStock(this.id, ajuste).subscribe({
      next: actualizado => {
        const { nombre, stock } = actualizado.producto;
        this.avisos.exito(`Stock de ${nombre} actualizado: ${stock} unidades.`);
        const estado = estadoStock(stock, actualizado.stockMinimo);
        if (estado === 'AGOTADO') this.avisos.advertencia(`${nombre} quedó agotado: ya no se puede comprar en la tienda.`);
        else if (estado === 'STOCK BAJO') this.avisos.advertencia(`${nombre} quedó en stock bajo (${stock} unidades).`);
        void this.router.navigateByUrl('/gestion/inventario');
      },
      error: e => { this.error.set(mensajeError(e)); this.avisos.error(mensajeError(e)); this.enviando.set(false); },
    });
  }
}
