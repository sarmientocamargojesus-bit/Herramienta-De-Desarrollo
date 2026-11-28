import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, debounceTime, distinctUntilChanged, forkJoin, map, Observable, of, switchMap, tap } from 'rxjs';
import { Producto } from '../../models/product';
import { CarritoService } from '../../services/carrito.service';
import { CatalogoService } from '../../services/catalogo.service';
import { PanelCarritoService } from '../../services/panel-carrito.service';
import { AvisosService } from '../../services/avisos.service';
import { CatalogoProductos } from '../../components/catalogo-productos/catalogo-productos';
import { esReintentable, mensajeError } from '../../shared/errores';
import { IndicadorCarga } from '../../shared/indicador-carga/indicador-carga';
import { MensajeError } from '../../shared/mensaje-error/mensaje-error';

export type Orden = 'recomendados' | 'menor' | 'mayor' | 'nombre';
const TODAS = 'TODAS';
const titulo = (nombre: string) => nombre.charAt(0) + nombre.slice(1).toLowerCase();

// Página /menu: todo el menú con categorías, buscador y orden. ?categoria=combos abre esa categoría.
@Component({
  imports: [CatalogoProductos, IndicadorCarga, MensajeError, ReactiveFormsModule, RouterLink],
  selector: 'app-menu',
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
})
export class Menu implements OnInit {
  private readonly api = inject(CatalogoService);
  private readonly carrito = inject(CarritoService);
  private readonly panel = inject(PanelCarritoService);
  private readonly avisos = inject(AvisosService);
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly productos = signal<Producto[]>([]);
  private readonly nombresCategorias = signal<string[]>([]);
  // Ids de las categorías activas: un producto de una categoría inactiva no se muestra ni se puede comprar.
  private readonly activas = signal<Set<number>>(new Set());
  readonly seleccion = signal(TODAS);
  readonly orden = signal<Orden>('recomendados');
  readonly busqueda = new FormControl('', { nonNullable: true });
  readonly termino = signal('');
  readonly buscando = signal(false);
  // null: sin búsqueda activa, se muestra el menú completo.
  readonly resultados = signal<Producto[] | null>(null);
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly reintentable = signal(false);

  private readonly esActivo = (p: Producto) => p.categoriaId == null || this.activas().has(p.categoriaId);
  // Menú completo sin categorías inactivas: da los totales de cada categoría.
  private readonly catalogo = computed(() => this.productos().filter(this.esActivo));
  readonly categorias = computed(() => [
    { valor: TODAS, nombre: 'Todo el menú', cantidad: this.catalogo().length },
    ...this.nombresCategorias().map(c => ({ valor: c, nombre: titulo(c), cantidad: this.catalogo().filter(p => p.categoria === c).length })),
  ]);
  readonly visibles = computed(() => this.ordenar((this.resultados() ?? this.productos())
    .filter(this.esActivo)
    .filter(p => this.seleccion() === TODAS || p.categoria === this.seleccion())));
  // Con "Todo el menú" y sin búsqueda, los productos se agrupan por categoría con su título.
  readonly grupos = computed(() => {
    if (this.seleccion() !== TODAS || this.termino()) return [{ titulo: '', productos: this.visibles() }];
    return this.nombresCategorias()
      .map(c => ({ titulo: titulo(c), productos: this.visibles().filter(p => p.categoria === c) }))
      .filter(g => g.productos.length);
  });

  constructor() {
    // Espera a que se deje de escribir y switchMap cancela la búsqueda anterior si llega un texto nuevo.
    this.busqueda.valueChanges.pipe(
      debounceTime(300),
      map(texto => texto.trim()),
      distinctUntilChanged(),
      tap(texto => { this.termino.set(texto); this.buscando.set(!!texto); }),
      switchMap(texto => texto ? this.buscar(texto) : of(null)),
      takeUntilDestroyed()
    ).subscribe(resultados => { this.resultados.set(resultados); this.buscando.set(false); });
  }

  ngOnInit(): void {
    const pedida = this.ruta.snapshot.queryParamMap.get('categoria');
    if (pedida) this.seleccion.set(pedida.trim().toUpperCase());
    this.cargar();
  }

  cargar(): void {
    this.error.set(''); this.reintentable.set(false); this.cargando.set(true);
    forkJoin({ productos: this.api.productos(), categorias: this.api.categorias() }).subscribe({
      next: ({ productos, categorias }) => {
        this.productos.set(productos);
        this.activas.set(new Set(categorias.map(c => c.id)));
        this.nombresCategorias.set(categorias.map(c => c.nombre).sort());
        // Una categoría de la dirección que no existe (o está inactiva) vuelve a "Todo el menú".
        if (this.seleccion() !== TODAS && !this.nombresCategorias().includes(this.seleccion())) this.seleccion.set(TODAS);
        this.cargando.set(false);
      },
      error: e => { this.error.set(mensajeError(e)); this.reintentable.set(esReintentable(e)); this.cargando.set(false); },
    });
  }

  // Elige la categoría y la deja en la dirección (/menu?categoria=combos) para poder compartirla.
  elegir(categoria: string): void {
    this.seleccion.set(categoria);
    void this.router.navigate([], {
      relativeTo: this.ruta,
      queryParams: { categoria: categoria === TODAS ? null : categoria.toLowerCase() },
      replaceUrl: true,
    });
  }

  cambiarOrden(valor: string): void { this.orden.set(valor as Orden); }

  agregar(producto: Producto): void {
    this.reintentable.set(false);
    try {
      this.carrito.agregar(producto).subscribe({
        next: () => { this.panel.abrir(); this.error.set(''); },
        error: e => this.avisarError(e),
      });
    } catch (e) { this.avisarError(e); }
  }

  // El error de agregar también va a un aviso: la caja roja de arriba puede quedar fuera de la vista.
  private avisarError(error: unknown): void {
    this.error.set(mensajeError(error));
    this.avisos.error(mensajeError(error));
  }

  private ordenar(lista: Producto[]): Producto[] {
    const copia = [...lista];
    if (this.orden() === 'menor') copia.sort((a, b) => a.precio - b.precio);
    if (this.orden() === 'mayor') copia.sort((a, b) => b.precio - a.precio);
    if (this.orden() === 'nombre') copia.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    return copia;
  }

  // Un error se muestra sin cortar el flujo: la siguiente búsqueda sigue funcionando.
  private buscar(texto: string): Observable<Producto[] | null> {
    return this.api.buscar(texto).pipe(
      tap(() => this.error.set('')),
      catchError(e => { this.error.set(mensajeError(e)); this.reintentable.set(false); return of(null); })
    );
  }
}
