import { TitleCasePipe } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';
import { PanelCarritoService } from '../../services/panel-carrito.service';
import { AvisosService } from '../../services/avisos.service';
import { CarritoService } from '../../services/carrito.service';
import { CatalogoService } from '../../services/catalogo.service';
import { esReintentable, mensajeError } from '../../shared/errores';
import { Producto } from '../../models/product';
import { CatalogoProductos } from '../../components/catalogo-productos/catalogo-productos';
import { IndicadorCarga } from '../../shared/indicador-carga/indicador-carga';
import { MensajeError } from '../../shared/mensaje-error/mensaje-error';
import { Portada } from '../../components/portada/portada';
import { SobreNosotros } from '../../components/sobre-nosotros/sobre-nosotros';
import { ComoPedir } from '../../components/como-pedir/como-pedir';
import { Vitrina } from '../../components/vitrina/vitrina';

// Página de inicio. El menú completo, con buscador y filtros, está en /menu; aquí queda un adelanto.
@Component({
  imports: [CatalogoProductos, ComoPedir, IndicadorCarga, MensajeError, Portada, RouterLink, SobreNosotros, TitleCasePipe, Vitrina],
  selector: "app-inicio",
  styleUrl: "./inicio.scss",
  templateUrl: "./inicio.html",
})
export class Inicio implements OnInit {
  private readonly api = inject(CatalogoService);
  private readonly carrito = inject(CarritoService);
  private readonly panel = inject(PanelCarritoService);
  private readonly avisos = inject(AvisosService);
  private readonly router = inject(Router);
  readonly productos = signal<Producto[]>([]);
  readonly categorias = signal<{ label: string; value: string }[]>([{ label: 'Todos', value: 'TODAS' }]);
  // Ids de las categorías activas: un producto de una categoría inactiva no se muestra ni se puede comprar.
  private readonly activas = signal<Set<number>>(new Set());
  // Catálogo completo sin los productos de categorías inactivas; lo usan la portada, la vitrina y el adelanto.
  readonly catalogo = computed(() => this.productos()
    .filter(p => p.categoriaId == null || this.activas().has(p.categoriaId)));
  // Producto de la portada: el combo disponible más económico (o, si no hay combos, el primero con stock).
  readonly destacado = computed(() => {
    const disponibles = this.catalogo().filter(p => p.stock > 0);
    const combos = disponibles.filter(p => p.categoria === 'COMBOS').sort((a, b) => a.precio - b.precio);
    return combos[0] ?? disponibles[0] ?? null;
  });
  // Adelanto del menú: el primer producto con stock de cada categoría, hasta cuatro.
  readonly adelanto = computed(() => this.categorias()
    .filter(c => c.value !== 'TODAS')
    .map(c => this.catalogo().find(p => p.categoria === c.value && p.stock > 0))
    .filter((p): p is Producto => !!p)
    .slice(0, 4));
  readonly cargando = signal(true);
  readonly error = signal('');
  // Solo la carga del menú ofrece Reintentar; los errores al agregar no.
  readonly reintentable = signal(false);

  ngOnInit(): void { this.cargar(); }

  cargar(): void {
    this.error.set('');
    this.reintentable.set(false);
    this.cargando.set(true);
    forkJoin({ productos: this.api.productos(), categorias: this.api.categorias() }).subscribe({
      next: ({ productos, categorias }) => {
        this.productos.set(productos);
        this.activas.set(new Set(categorias.map(c => c.id)));
        this.categorias.set([{ label: 'Todos', value: 'TODAS' }, ...categorias.map(c => ({ label: c.nombre, value: c.nombre }))]);
        this.cargando.set(false);
      },
      error: error => { this.error.set(mensajeError(error)); this.reintentable.set(esReintentable(error)); this.cargando.set(false); }
    });
  }

  // Accesos de la portada y la vitrina: abren /menu con esa categoría elegida.
  irACategoria(categoria: string): void {
    void this.router.navigate(['/menu'], { queryParams: { categoria: categoria.toLowerCase() } });
  }

  agregar(producto: Producto): void {
    this.reintentable.set(false);
    try {
      this.carrito.agregar(producto).subscribe({
        // Al agregar se abre el panel lateral con el pedido.
        next: () => { this.panel.abrir(); this.error.set(''); },
        error: error => this.avisarError(error)
      });
    } catch (error) { this.avisarError(error); }
  }

  // El error de agregar también va a un aviso: la caja roja de la sección puede quedar fuera de la vista.
  private avisarError(error: unknown): void {
    this.error.set(mensajeError(error));
    this.avisos.error(mensajeError(error));
  }
}
