import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, withInMemoryScrolling } from '@angular/router';
import { autenticacionInterceptor } from './services/autenticacion.interceptor';
import { conexionInterceptor } from './services/conexion.interceptor';
import { routes } from './app.routes';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([autenticacionInterceptor, conexionInterceptor])),
    // Cada página nueva empieza arriba, "atrás" recupera la posición anterior y los enlaces #menu bajan a su sección.
    provideRouter(routes, withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }))
  ]
};
