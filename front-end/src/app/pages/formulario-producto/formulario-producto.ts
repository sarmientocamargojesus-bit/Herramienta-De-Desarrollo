import { Component, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { AvisosService } from '../../services/avisos.service';
import { CatalogoService } from '../../services/catalogo.service';
import { mensajeError } from '../../shared/errores';
import { noSoloEspacios } from '../../shared/validadores';
import { Categoria, Producto } from '../../models/product';
import { ImagenProducto } from '../../shared/imagen-producto/imagen-producto';
import { MensajeError } from '../../shared/mensaje-error/mensaje-error';

@Component({ imports: [ReactiveFormsModule, RouterLink, MensajeError, ImagenProducto], selector: 'app-formulario-producto', templateUrl: './formulario-producto.html', styleUrl: './formulario-producto.scss' })
export class FormularioProducto implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly servicio = inject(CatalogoService);
  private readonly avisos = inject(AvisosService);
  readonly id = signal<number | null>(Number(this.ruta.snapshot.paramMap.get('id')) || null);
  readonly categorias = signal<Categoria[]>([]);
  readonly producto = signal<Producto | null>(null);
  readonly archivo = signal<File | null>(null);
  readonly imagenVersion = signal(0);
  readonly tieneImagen = signal(false);
  readonly error = signal('');
  readonly aviso = signal('');
  readonly enviando = signal(false);
  readonly form = this.fb.nonNullable.group({ nombre: ['', [Validators.required, noSoloEspacios, Validators.maxLength(100)]], descripcion: ['', Validators.maxLength(255)], precio: [0, [Validators.required, Validators.min(0.01)]], stock: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]], categoria: ['', Validators.required] });

  ngOnInit(): void {
    const id = this.id();
    if (id) {
      forkJoin({ producto: this.servicio.producto(id), categorias: this.servicio.todasCategorias() }).subscribe({
        next: ({ producto, categorias }) => { this.producto.set(producto); this.categorias.set(categorias); this.form.patchValue(producto); },
        error: error => this.error.set(mensajeError(error))
      });
    } else {
      this.servicio.todasCategorias().subscribe({ next: categorias => this.categorias.set(categorias), error: error => this.error.set(mensajeError(error)) });
    }
  }

  seleccionarArchivo(evento: Event): void {
    const archivo = (evento.target as HTMLInputElement).files?.[0] ?? null;
    if (!archivo) { this.archivo.set(null); return; }
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(archivo.type) || archivo.size > 2_000_000 || archivo.size === 0) {
      this.archivo.set(null);
      (evento.target as HTMLInputElement).value = '';
      this.error.set('Selecciona una imagen PNG, JPEG o WebP de hasta 2 MB.');
      return;
    }
    this.error.set('');
    this.archivo.set(archivo);
  }

  // Se listan todas las categorías para que la de un producto ya registrado aparezca aunque esté inactiva;
  // una inactiva no se puede elegir porque el backend no acepta guardar productos en ella.
  categoriaInactiva(): boolean {
    const elegida = this.form.controls.categoria.value;
    return this.categorias().some(c => c.nombre === elegida && !c.activo);
  }

  guardar(): void {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    if (this.categoriaInactiva()) { this.error.set('La categoría de este producto está inactiva: elige una activa para guardar.'); return; }
    this.enviando.set(true);
    this.error.set('');
    const datos = this.form.getRawValue();
    const id = this.id();
    const peticion = id ? this.servicio.actualizarProducto(id, datos, this.producto()?.stock) : this.servicio.crearProducto(datos);
    peticion.subscribe({
      next: producto => {
        this.id.set(producto.id);
        this.producto.set(producto);
        const archivo = this.archivo();
        if (archivo) this.subirImagen(producto.id, archivo);
        else { this.enviando.set(false); this.avisos.exito('Producto guardado.'); void this.router.navigateByUrl('/gestion/productos'); }
      },
      error: error => { this.error.set(mensajeError(error)); this.avisos.error(mensajeError(error)); this.enviando.set(false); }
    });
  }

  quitarImagen(): void {
    const id = this.id();
    if (!id || !this.tieneImagen()) return;
    this.enviando.set(true);
    this.servicio.quitarImagen(id).subscribe({
      next: () => { this.imagenVersion.update(version => version + 1); this.tieneImagen.set(false); this.aviso.set('La imagen se quitó. Se mostrará la ilustración de la categoría.'); this.enviando.set(false); },
      error: error => { this.error.set(mensajeError(error)); this.avisos.error(mensajeError(error)); this.enviando.set(false); }
    });
  }

  private subirImagen(id: number, archivo: File): void {
    this.servicio.subirImagen(id, archivo).subscribe({
      next: () => { this.archivo.set(null); this.imagenVersion.update(version => version + 1); this.enviando.set(false); this.avisos.exito('Producto y foto guardados.'); void this.router.navigateByUrl('/gestion/productos'); },
      error: error => { this.error.set('El producto se guardó, pero no se pudo subir la imagen. Puedes volver a intentarlo sin crear otro producto. ' + mensajeError(error)); this.enviando.set(false); }
    });
  }
}
