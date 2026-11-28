import { computed, Injectable, signal } from '@angular/core';

export type TipoAviso = 'exito' | 'error' | 'advertencia' | 'info';
export interface EnlaceAviso { texto: string; ruta: string; }
// Botón dentro del aviso, por ejemplo "Deshacer".
export interface AccionAviso { texto: string; ejecutar: () => void; }
export interface Aviso { id: number; tipo: TipoAviso; texto: string; enlace: EnlaceAviso | null; accion: AccionAviso | null; }

// Cuánto dura cada tipo. Los errores no se cierran solos: quedan hasta que el usuario los cierra.
const DURACION: Record<TipoAviso, number | null> = { exito: 4000, info: 5000, advertencia: 7000, error: null };
const MAXIMO = 4;

// Avisos de toda la página (éxito, error, advertencia e información). Se apilan, un aviso repetido no
// se duplica (solo reinicia su tiempo) y siguen visibles aunque la vista cambie de ruta.
@Injectable({ providedIn: 'root' })
export class AvisosService {
  private readonly lista = signal<Aviso[]>([]);
  readonly avisos = this.lista.asReadonly();
  // El aviso más reciente (compatibilidad con el aviso único anterior).
  readonly mensaje = computed(() => this.lista().at(-1)?.texto ?? '');
  readonly enlace = computed(() => this.lista().at(-1)?.enlace ?? null);
  private siguienteId = 1;
  private readonly temporizadores = new Map<number, ReturnType<typeof setTimeout>>();

  exito(texto: string, duracionMs = DURACION.exito!, enlace: EnlaceAviso | null = null): void {
    this.mostrar('exito', texto, duracionMs, enlace);
  }
  error(texto: string): void { this.mostrar('error', texto, DURACION.error); }
  advertencia(texto: string, duracionMs = DURACION.advertencia!): void { this.mostrar('advertencia', texto, duracionMs); }
  info(texto: string, duracionMs = DURACION.info!, accion: AccionAviso | null = null): void {
    this.mostrar('info', texto, duracionMs, null, accion);
  }

  // Sin id cierra todos los avisos.
  cerrar(id?: number): void {
    const cerrados = id === undefined ? this.lista() : this.lista().filter(a => a.id === id);
    cerrados.forEach(a => { clearTimeout(this.temporizadores.get(a.id)); this.temporizadores.delete(a.id); });
    this.lista.update(lista => id === undefined ? [] : lista.filter(a => a.id !== id));
  }

  // Cierra los errores que ya no aplican (por ejemplo, el de un intento de login fallido al entrar bien).
  cerrarErrores(): void {
    this.lista().filter(a => a.tipo === 'error').forEach(a => this.cerrar(a.id));
  }

  ejecutar(aviso: Aviso): void {
    aviso.accion?.ejecutar();
    this.cerrar(aviso.id);
  }

  private mostrar(tipo: TipoAviso, texto: string, duracionMs: number | null,
                  enlace: EnlaceAviso | null = null, accion: AccionAviso | null = null): void {
    // El mismo aviso repetido (por ejemplo, varios errores de conexión seguidos) se muestra una sola vez.
    const repetido = this.lista().find(a => a.tipo === tipo && a.texto === texto);
    if (repetido) this.cerrar(repetido.id);
    const aviso: Aviso = { id: this.siguienteId++, tipo, texto, enlace, accion };
    this.lista.update(lista => [...lista, aviso].slice(-MAXIMO));
    if (duracionMs !== null) this.temporizadores.set(aviso.id, setTimeout(() => this.cerrar(aviso.id), duracionMs));
  }
}
