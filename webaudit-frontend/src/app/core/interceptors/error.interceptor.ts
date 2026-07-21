import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ToastService } from '../services/toast.service';

/** Toasts globaux : messages d'erreur lisibles pour l'utilisateur */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const toast = inject(ToastService);
  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401) {
        const message: string =
          err.error?.message ??
          (err.status === 0 ? 'Serveur injoignable — vérifiez votre connexion' : 'Une erreur est survenue');
        toast.error(message);
      }
      return throwError(() => err);
    })
  );
};
