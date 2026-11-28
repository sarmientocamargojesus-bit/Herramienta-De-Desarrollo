import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AvisosService } from '../../services/avisos.service';
import { CatalogoService } from '../../services/catalogo.service';
import { esReintentable, mensajeError } from '../../shared/errores';
import { Categoria } from '../../models/product';
import { DialogoConfirmacion } from '../../shared/dialogo-confirmacion/dialogo-confirmacion';
import { IndicadorCarga } from '../../shared/indicador-carga/indicador-carga';
import { EtiquetaEstado } from '../../shared/etiqueta-estado/etiqueta-estado';
import { MensajeError } from '../../shared/mensaje-error/mensaje-error';
@Component({ imports:[EtiquetaEstado, IndicadorCarga, RouterLink,DialogoConfirmacion,MensajeError],selector:'app-gestion-categorias',templateUrl:'./gestion-categorias.html',styleUrl:'./gestion-categorias.scss' })
export class GestionCategorias implements OnInit {
  private readonly servicio=inject(CatalogoService); private readonly avisos=inject(AvisosService); readonly categorias=signal<Categoria[]>([]); readonly error=signal(''); readonly cargando=signal(true); readonly reintentable=signal(false); readonly elegida=signal<Categoria|null>(null);
  ngOnInit():void{this.cargar()}
  cargar():void{this.error.set('');this.reintentable.set(false);this.cargando.set(true);this.servicio.todasCategorias().subscribe({next:c=>{this.categorias.set(c);this.cargando.set(false)},error:e=>{this.error.set(mensajeError(e));this.reintentable.set(esReintentable(e));this.cargando.set(false)}})}
  eliminar():void{const c=this.elegida();if(!c)return;this.servicio.eliminarCategoria(c.id).subscribe({next:()=>{this.elegida.set(null);this.avisos.exito(`Categoría «${c.nombre}» eliminada.`);this.cargar()},error:e=>{this.elegida.set(null);this.reintentable.set(false);this.error.set(mensajeError(e));this.avisos.error(mensajeError(e))}})}
}
