import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ProjectService } from '../../core/services/project.service';
import { ToastService } from '../../core/services/toast.service';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';

const URL_PATTERN = /^https?:\/\/.+\..+/;

@Component({
    selector: 'app-project-form',
    imports: [ReactiveFormsModule, RouterLink, LoadingSpinnerComponent],
    template: `
    <div class="mx-auto max-w-xl">
      <a routerLink="/projects" class="text-sm text-scan hover:underline">← Retour aux projets</a>
      <h1 class="mt-2 font-display text-2xl font-bold">{{ id ? 'Modifier le projet' : 'Nouveau projet' }}</h1>
      <p class="mt-1 text-sm text-ink-soft">L'accessibilité de l'URL est vérifiée à l'enregistrement.</p>

      <form class="card mt-6 flex flex-col gap-4" [formGroup]="form" (ngSubmit)="submit()">
        <div>
          <label class="mb-1 block text-sm font-medium" for="name">Nom du projet</label>
          <input id="name" class="field" formControlName="name" placeholder="Site vitrine Acme" />
          @if (form.controls.name.touched && form.controls.name.invalid) {
            <p class="field-error">2 caractères minimum</p>
          }
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="url">URL du site</label>
          <input id="url" class="field font-mono" formControlName="url" placeholder="https://exemple.com" />
          @if (form.controls.url.touched && form.controls.url.invalid) {
            <p class="field-error">URL complète requise (https://…)</p>
          }
        </div>
        <div>
          <label class="mb-1 block text-sm font-medium" for="description">Description <span class="text-ink/40">(optionnel)</span></label>
          <textarea id="description" class="field" rows="3" formControlName="description"></textarea>
        </div>

        <div class="flex justify-end gap-3">
          <a routerLink="/projects" class="btn-ghost">Annuler</a>
          <button class="btn-primary" type="submit" [disabled]="form.invalid || loading()">
            @if (loading()) { <app-loading-spinner [size]="16" /> }
            {{ id ? 'Enregistrer' : 'Créer le projet' }}
          </button>
        </div>
      </form>
    </div>
  `
})
export class ProjectFormComponent {
  private readonly fb = inject(FormBuilder);
  private readonly projectService = inject(ProjectService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);

  readonly loading = signal(false);
  readonly id: number | null;

  readonly form = this.fb.nonNullable.group({
    name: ['', [Validators.required, Validators.minLength(2), Validators.maxLength(150)]],
    url: ['', [Validators.required, Validators.pattern(URL_PATTERN)]],
    description: [''],
  });

  constructor(route: ActivatedRoute) {
    const param = route.snapshot.paramMap.get('id');
    this.id = param ? Number(param) : null;
    if (this.id) {
      this.projectService.getOne(this.id).subscribe((p) =>
        this.form.patchValue({ name: p.name, url: p.url, description: p.description ?? '' })
      );
    } else {
      // Pré-remplissage depuis la page d'accueil (bouton "Auditer")
      const prefillUrl = route.snapshot.queryParamMap.get('url');
      if (prefillUrl) this.form.patchValue({ url: prefillUrl });
    }
  }

  submit(): void {
    if (this.form.invalid) return;
    this.loading.set(true);
    const payload = this.form.getRawValue();
    const request$ = this.id
      ? this.projectService.update(this.id, payload)
      : this.projectService.create(payload);

    request$.subscribe({
      next: () => {
        this.toast.success(this.id ? 'Projet mis à jour' : 'Projet créé');
        this.router.navigate(['/projects']);
      },
      error: () => this.loading.set(false),
    });
  }
}
