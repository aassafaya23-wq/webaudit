import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { TokenService } from '../services/token.service';

export const authGuard: CanActivateFn = (route, state) => {
  const auth = inject(AuthService);
  const tokens = inject(TokenService);
  const router = inject(Router);

  const deny = () => router.createUrlTree(['/login'], { queryParams: { returnUrl: state.url } });

  if (auth.isLoggedIn()) return true;
  if (!tokens.accessToken) return deny();

  // Session restaurable ? (retour à la page demandée après connexion)
  return auth.loadCurrentUser().pipe(
    map(() => true),
    catchError(() => of(deny()))
  );
};
