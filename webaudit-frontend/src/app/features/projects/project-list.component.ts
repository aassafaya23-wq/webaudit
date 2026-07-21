import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Subject, debounceTime, distinctUntilChanged } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Paginated } from '../../core/models/api.model';
import { Project } from '../../core/models/project.model';
import { ProjectService } from '../../core/services/project.service';
import { ToastService } from '../../core/services/toast.service';
import { ConfirmDialogComponent } from '../../shared/components/confirm-dialog.component';
import { LoadingSpinnerComponent } from '../../shared/components/loading-spinner.component';
import { ScoreBadgeComponent } from '../../shared/components/score-badge.component';

@Component({
    selector: 'app-project-list',
    imports: [RouterLink, DatePipe, ConfirmDialogComponent, LoadingSpinnerComponent, ScoreBadgeComponent],
    template: `
    <div class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="font-display text-2xl font-bold">Mes projets</h1>
      <div class="flex items-center gap-3">
        <input class="field w-56" placeholder="Rechercher…" aria-label="Rechercher un projet"
               (input)="onSearch($any($event.target).value)" />
        <a routerLink="/projects/new" class="btn-primary shrink-0">+ Nouveau</a>
      </div>
    </div>

    @if (loading()) {
      <div class="mt-16 flex justify-center"><app-loading-spinner [size]="32" /></div>
    } @else {
      @if (page(); as p) {
      @if (p.items.length === 0) {
        <div class="card mt-8 text-center">
          <h2 class="font-display font-bold">Aucun projet pour l'instant</h2>
          <p class="mt-1 text-sm text-ink-soft">Ajoutez l'URL d'un site pour lancer votre premier audit.</p>
          <a routerLink="/projects/new" class="btn-primary mt-4">Créer mon premier projet</a>
        </div>
      } @else {
        <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          @for (project of p.items; track project.id) {
            <div class="card flex flex-col">
              <div class="flex items-start justify-between gap-2">
                <h3 class="font-display font-bold">{{ project.name }}</h3>
                <app-score-badge [score]="project.last_score" />
              </div>
              <a [href]="project.url" target="_blank" rel="noopener"
                 class="mt-1 truncate font-mono text-xs text-scan hover:underline">{{ project.url }}</a>
              <p class="mt-2 line-clamp-2 flex-1 text-sm text-ink-soft">{{ project.description || 'Sans description' }}</p>
              <p class="mt-3 text-xs text-ink/40">
                Dernier audit : {{ project.last_audit_at ? (project.last_audit_at | date: 'dd/MM/yyyy HH:mm') : 'jamais' }}
              </p>
              <div class="mt-4 flex gap-2">
                <a [routerLink]="['/projects', project.id, 'launch']" class="btn-primary flex-1 text-center text-sm">Auditer</a>
                <a [routerLink]="['/projects', project.id, 'audits']" class="btn-ghost flex-1 text-center text-sm">Historique</a>
              </div>
              <div class="mt-2 flex gap-2">
                <a [routerLink]="['/projects', project.id, 'edit']" class="btn-ghost flex-1 text-sm">Modifier</a>
                <button class="btn-ghost flex-1 text-sm !text-red-600" (click)="toDelete.set(project)">Supprimer</button>
              </div>
            </div>
          }
        </div>

        <!-- Pagination -->
        @if (p.pages > 1) {
          <div class="mt-6 flex items-center justify-center gap-3 text-sm">
            <button class="btn-ghost" [disabled]="p.page <= 1" (click)="load(p.page - 1)">← Précédent</button>
            <span class="font-mono">{{ p.page }} / {{ p.pages }}</span>
            <button class="btn-ghost" [disabled]="p.page >= p.pages" (click)="load(p.page + 1)">Suivant →</button>
          </div>
        }
      }
      }
    }

    <app-confirm-dialog
      [open]="toDelete() !== null"
      title="Supprimer ce projet ?"
      [message]="'« ' + (toDelete()?.name ?? '') + ' » et tous ses audits seront définitivement supprimés.'"
      (confirmed)="confirmDelete()"
      (cancelled)="toDelete.set(null)" />
  `
})
export class ProjectListComponent {
  private readonly projectService = inject(ProjectService);
  private readonly toast = inject(ToastService);
  private readonly search$ = new Subject<string>();

  readonly loading = signal(true);
  readonly page = signal<Paginated<Project> | null>(null);
  readonly toDelete = signal<Project | null>(null);
  private search = '';

  constructor() {
    this.search$
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((term) => {
        this.search = term;
        this.load(1);
      });
    this.load(1);
  }

  onSearch(term: string): void { this.search$.next(term); }

  load(pageNumber: number): void {
    this.loading.set(true);
    this.projectService.list(pageNumber, 9, this.search).subscribe({
      next: (data) => { this.page.set(data); this.loading.set(false); },
      error: () => this.loading.set(false),
    });
  }

  confirmDelete(): void {
    const project = this.toDelete();
    if (!project) return;
    this.projectService.remove(project.id).subscribe({
      next: () => {
        this.toast.success('Projet supprimé');
        this.toDelete.set(null);
        this.load(this.page()?.page ?? 1);
      },
    });
  }
}
