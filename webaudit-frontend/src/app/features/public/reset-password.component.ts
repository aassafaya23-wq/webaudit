import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

function strongPassword(control: AbstractControl): ValidationErrors | null {
  const v: string = control.value ?? '';
  const ok = v.length >= 8 && /[A-Z]/.test(v) && /[a-z]/.test(v) && /\d/.test(v) && /[^A-Za-z0-9]/.test(v);
  return ok ? null : { weak: true };
}

@Component({
    selector: 'app-reset-password',
    imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent],
    template: `
    <div class="flex min-h-screen items-center justify-center p-4">
      <div class="card w-full max-w-md">
        <h1 class="font-display text-2xl font-bold">Nouveau mot de passe</h1>
        <form class="mt-6 flex flex-col gap-4" [formGroup]="form" (ngSubmit)="submit()">
          <div>
            <input class="field" type="password" formControlName="password"
                   placeholder="Nouveau mot de passe" autocomplete="new-password" aria-label="Nouveau mot de passe" />
            @if (form.controls.password.touched && form.controls.password.invalid) {
              <p class="field-error">8 caractères min. avec majuscule, minuscule, chiffre et caractère spécial</p>
            }
          </div>
          <button class="btn-primary" type="submit" [disabled]="form.invalid || loading()">
            @if (loading()) { <app-loading-spinner [size]="16" /> } Mettre à jour
          </button>
        </form>
        <p class="mt-4 text-center text-sm">
          <a routerLink="/login" class="text-scan hover:underline">Retour à la connexion</a>
        </p>
      </div>
    </div>
  `
})
export class ResetPasswordComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly token: string;

  readonly loading = signal(false);

  readonly form = this.fb.nonNullable.group({
    password: ['', [Validators.required, strongPassword]],
  });

  constructor(route: ActivatedRoute) {
    this.token = route.snapshot.queryParamMap.get('token') ?? '';
  }

  submit(): void {
    if (this.form.invalid || !this.token) return;
    this.loading.set(true);
    this.auth.resetPassword(this.token, this.form.getRawValue().password).subscribe({
      next: () => {
        this.toast.success('Mot de passe mis à jour, connectez-vous.');
        this.router.navigate(['/login']);
      },
      error: () => this.loading.set(false),
    });
  }
}
