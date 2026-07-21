import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
    selector: 'app-verify-email',
    imports: [RouterLink, LoadingSpinnerComponent],
    template: `
    <div class="flex min-h-screen items-center justify-center p-4">
      <div class="card w-full max-w-md text-center">
        @switch (state()) {
          @case ('loading') {
            <app-loading-spinner [size]="32" />
            <p class="mt-4 text-sm text-ink-soft">Confirmation en cours…</p>
          }
          @case ('ok') {
            <h1 class="font-display text-2xl font-bold text-scan">Adresse confirmée ✓</h1>
            <p class="mt-2 text-sm text-ink-soft">Votre compte est actif, vous pouvez vous connecter.</p>
            <a routerLink="/login" class="btn-primary mt-6 w-full">Se connecter</a>
          }
          @case ('error') {
            <h1 class="font-display text-2xl font-bold text-red-600">Lien invalide</h1>
            <p class="mt-2 text-sm text-ink-soft">Ce lien de confirmation est invalide ou a déjà été utilisé.</p>
            <a routerLink="/" class="btn-ghost mt-6 w-full">Retour à l'accueil</a>
          }
        }
      </div>
    </div>
  `
})
export class VerifyEmailComponent {
  private readonly auth = inject(AuthService);
  readonly state = signal<'loading' | 'ok' | 'error'>('loading');

  constructor(route: ActivatedRoute) {
    const token = route.snapshot.queryParamMap.get('token');
    if (!token) { this.state.set('error'); return; }
    this.auth.verifyEmail(token).subscribe({
      next: () => this.state.set('ok'),
      error: () => this.state.set('error'),
    });
  }
}
