import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { API_URL } from './api.config';
import { AvisosService } from './avisos.service';
import { SesionService } from './sesion.service';

const es401 = (error: unknown) => error instanceof HttpErrorResponse && error.status === 401;

export const autenticacionInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const sesion = inject(SesionService);
  const router = inject(Router);
  const api = inject(API_URL);
  const avisos = inject(AvisosService);
  const token = sesion.token();
  // El token solo se envía a la API propia, nunca a otros sitios.
  if (!token || !peticion.url.startsWith(`${api}/`)) return siguiente(peticion);
  return siguiente(peticion.clone({ setHeaders: { Authorization: `Bearer ${token}` } })).pipe(
    // Un 401 con token significa que el backend ya no lo acepta (vencido, cuenta desactivada o rol cambiado).
    // Se cierra la sesión y se repite una sola vez sin token: las rutas públicas, como el menú, responden
    // con normalidad. Si la ruta exige sesión vuelve a responder 401 y se lleva al inicio de sesión,
    // con la página actual en "volver" para regresar a ella al entrar de nuevo.
    catchError(error => {
      if (!es401(error)) return throwError(() => error);
      sesion.salir();
      return siguiente(peticion).pipe(catchError(reintento => {
        const actual = router.url;
        if (es401(reintento) && !actual.startsWith('/iniciar-sesion')) {
          // Si la navegación no se completa, el error de la petición igual llega a la página.
          router.navigate(['/iniciar-sesion'], { queryParams: { volver: actual } }).catch(() => undefined);
          avisos.advertencia('Tu sesión venció. Inicia sesión de nuevo para continuar.');
        }
        return throwError(() => reintento);
      }));
    })
  );
};
