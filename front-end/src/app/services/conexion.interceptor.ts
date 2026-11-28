import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { finalize, tap } from 'rxjs';
import { API_URL } from './api.config';
import { AvisosService } from './avisos.service';

// Pasados estos milisegundos sin respuesta, se avisa que el servidor puede estar despertando
// (en el plan gratuito de Render, el servicio se apaga tras unos minutos sin visitas).
export const ESPERA_LENTA_MS = 5000;
export const AVISO_LENTO = 'El servidor se está despertando, puede tardar hasta un minuto.';
export const AVISO_SIN_CONEXION = 'Sin conexión con el servidor. Revisa tu conexión e intenta de nuevo.';

// Avisos generales de las peticiones a la API: servidor lento y sin conexión. Los avisos repetidos
// no se duplican, así que varias peticiones a la vez muestran un solo aviso.
export const conexionInterceptor: HttpInterceptorFn = (peticion, siguiente) => {
  const api = inject(API_URL);
  if (!peticion.url.startsWith(`${api}/`)) return siguiente(peticion);
  const avisos = inject(AvisosService);
  const lenta = setTimeout(() => avisos.info(AVISO_LENTO, 10000), ESPERA_LENTA_MS);
  return siguiente(peticion).pipe(
    tap({
      error: error => {
        // 0: sin conexión; 502, 503 y 504: el servidor no responde detrás del proxy.
        if (error instanceof HttpErrorResponse && [0, 502, 503, 504].includes(error.status)) avisos.error(AVISO_SIN_CONEXION);
      },
    }),
    finalize(() => clearTimeout(lenta))
  );
};
