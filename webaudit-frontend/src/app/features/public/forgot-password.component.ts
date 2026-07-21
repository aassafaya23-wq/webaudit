import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
    selector: 'app-forgot-password',
    imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent],
    template: `
    <div class="flex min-h-screen items-center justify-center p-4">
      <div class="card w-full max-w-md">
        <h1 class="font-display text-2xl font-bold">Mot de passe oublié</h1>
        @if (!sent()) {
          <p class="mt-1 text-sm text-ink-soft">Recevez un lien de réinitialisation valable 1 heure.</p>
          <form class="mt-6 flex flex-col gap-4" [formGroup]="form" (ngSubmit)="submit()">
            <input class="field" type="email" formControlName="email" placeholder="votre@email.com" aria-label="Email" />
            <button class="btn-primary" type="submit" [disabled]="form.invalid || loading()">
              @if (loading()) { <app-loading-spinner [size]="16" /> } Envoyer le lien
            </button>
          </form>
        } @else {
          <p class="mt-3 text-sm text-ink-soft">
            Si un compte existe avec cet email, un lien de réinitialisation vient d'être envoyé.
          </p>
        }
        <p class="mt-4 text-center text-sm">
          <a routerLink="/login" class="text-scan hover:underline">Retour à la connexion</a>
        </p>
      </div>
    </div>
  `
})
export class ForgotPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  readonly loading = signal(false);
  readonly sent = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
  });

  submit(): void {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.auth.forgotPassword(this.form.getRawValue().email).subscribe({
      next: () => this.sent.set(true),
      error: () => this.loading.set(false),
    });
  }
}
