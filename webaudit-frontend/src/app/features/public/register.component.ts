import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

/** Miroir des règles serveur : 8+ car., majuscule, minuscule, chiffre, caractère spécial */
function strongPassword(control: AbstractControl): ValidationErrors | null {
  const v: string = control.value ?? '';
  const ok = v.length >= 8 && /[A-Z]/.test(v) && /[a-z]/.test(v) && /\d/.test(v) && /[^A-Za-z0-9]/.test(v);
  return ok ? null : { weak: true };
}

@Component({
    selector: 'app-register',
    imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent],
    template: `
    <div class="flex min-h-screen items-center justify-center p-4">
      <div class="card w-full max-w-md">
          <h1 class="font-display text-2xl font-bold">Créer un compte</h1>
          <p class="mt-1 text-sm text-ink-soft">Gratuit — 3 audits par jour.</p>

          <form class="mt-6 flex flex-col gap-4" [formGroup]="form" (ngSubmit)="submit()">
            <div>
              <label class="mb-1 block text-sm font-medium" for="name">Nom</label>
              <input id="name" class="field" formControlName="name" autocomplete="name" />
              @if (form.controls.name.touched && form.controls.name.invalid) {
                <p class="field-error">2 caractères minimum</p>
              }
            </div>
            <div>
              <label class="mb-1 block text-sm font-medium" for="email">Email</label>
              <input id="email" class="field" type="email" formControlName="email" autocomplete="email" />
              @if (form.controls.email.touched && form.controls.email.invalid) {
                <p class="field-error">Email invalide</p>
              }
            </div>
            <div>
              <label class="mb-1 block text-sm font-medium" for="password">Mot de passe</label>
              <input id="password" class="field" type="password" formControlName="password" autocomplete="new-password" />
              @if (form.controls.password.touched && form.controls.password.invalid) {
                <p class="field-error">8 caractères min. avec majuscule, minuscule, chiffre et caractère spécial</p>
              }
            </div>

            <button class="btn-primary" type="submit" [disabled]="form.invalid || loading()">
              @if (loading()) { <app-loading-spinner [size]="16" /> } Créer mon compte
            </button>
          </form>

          <p class="mt-4 text-center text-sm">
            Déjà inscrit ?
            <a routerLink="/login" [queryParams]="returnUrl() ? { returnUrl: returnUrl() } : {}" class="text-scan hover:underline">
              Se connecter
            </a>
          </p>
      </div>
    </div>
  `
})
export class RegisterComponent {
  private readonly fb = inject(FormBuilder);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  readonly loading = signal(false);
  readonly returnUrl = signal<string | null>(this.route.snapshot.queryParamMap.get('returnUrl'));

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2)]],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, strongPassword]],
  });

  submit(): void {
    if (this.form.invalid) return;
    this.loading.set(true);
    const { email, password } = this.form.getRawValue();

    // Plus de vérification email : on inscrit puis on connecte directement.
    this.auth.register(this.form.getRawValue()).subscribe({
      next: () => {
        this.auth.login({ email, password }).subscribe({
          next: () => {
            this.router.navigateByUrl(this.returnUrl() ?? '/dashboard');
          },
          error: () => {
            this.loading.set(false);
            // Le compte est créé même si l'auto-connexion échoue : on renvoie vers le login.
            this.router.navigate(['/login'], this.returnUrl() ? { queryParams: { returnUrl: this.returnUrl() } } : {});
          },
        });
      },
      error: (err) => {
        this.loading.set(false);
        this.toast.error(err.error?.message ?? 'Inscription impossible');
      },
    });
  }
}
