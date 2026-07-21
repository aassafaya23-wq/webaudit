import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

@Component({
    selector: 'app-login',
    imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent],
    template: `
    <div class="flex min-h-screen items-center justify-center p-4">
      <div class="card w-full max-w-md">
        <h1 class="font-display text-2xl font-bold">Connexion</h1>
        <p class="mt-1 text-sm text-ink-soft">Retrouvez vos projets et vos audits.</p>

        <form class="mt-6 flex flex-col gap-4" [formGroup]="form" (ngSubmit)="submit()">
          <div>
            <label class="mb-1 block text-sm font-medium" for="email">Email</label>
            <input id="email" class="field" type="email" formControlName="email" autocomplete="email" />
            @if (form.controls.email.touched && form.controls.email.invalid) {
              <p class="field-error">Email invalide</p>
            }
          </div>
          <div>
            <label class="mb-1 block text-sm font-medium" for="password">Mot de passe</label>
            <input id="password" class="field" type="password" formControlName="password" autocomplete="current-password" />
          </div>

          <button class="btn-primary" type="submit" [disabled]="form.invalid || loading()">
            @if (loading()) { <app-loading-spinner [size]="16" /> } Se connecter
          </button>
        </form>

        <div class="mt-4 flex justify-between text-sm">
          <a routerLink="/forgot-password" class="text-scan hover:underline">Mot de passe oublié ?</a>
          <a routerLink="/register" class="text-scan hover:underline">Créer un compte</a>
        </div>
      </div>
    </div>
  `
})
export class LoginComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  readonly loading = signal(false);

  readonly form = this.fb.nonNullable.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
  });

  submit(): void {
    if (this.form.invalid) return;
    this.loading.set(true);
    this.auth.login(this.form.getRawValue()).subscribe({
      next: () => {
        // Retour à la page demandée après connexion (test de sortie d'étape 3)
        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/dashboard';
        this.router.navigateByUrl(returnUrl);
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(err.error?.message ?? 'Connexion impossible');
      },
    });
  }
}
