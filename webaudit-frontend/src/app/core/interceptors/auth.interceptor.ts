import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { TokenService } from '../services/token.service';

/** Bearer sur chaque requête + refresh silencieux sur 401 (une seule tentative) */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const tokens = inject(TokenService);
  const auth = inject(AuthService);
  const router = inject(Router);

  const withBearer = (r: HttpRequest<unknown>) =>
    tokens.accessToken
      ? r.clone({ setHeaders: { Authorization: `Bearer ${tokens.accessToken}` } })
      : r;

  const isAuthRoute = req.url.includes('/auth/login') || req.url.includes('/auth/refresh');

  return next(withBearer(req)).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status !== 401 || isAuthRoute || !tokens.refreshToken) {
        return throwError(() => err);
      }
      // Refresh silencieux puis rejeu de la requête d'origine
      return auth.refresh().pipe(
        switchMap(() => next(withBearer(req))),
        catchError((refreshErr) => {
          tokens.clear();
          router.navigate(['/login']);
          return throwError(() => refreshErr);
        })
      );
    })
  );
};
