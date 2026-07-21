
import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe } from '@angular/common';
import { CATEGORY_LABELS, AuditCategory } from '../../core/models/audit.model';
import { AuditService, DashboardStats } from '../../core/services/audit.service';

/** Dashboard — Étape 5 (BF-16) : données réelles via GET /dashboard/stats. */
@Component({
    selector: 'app-dashboard',
    imports: [RouterLink, DatePipe],
    template: `
    <div class="flex items-center justify-between">
      <h1 class="font-display text-2xl font-bold">Tableau de bord</h1>
      <a routerLink="/projects/new" class="btn-primary">+ Nouveau projet</a>
    </div>

    <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <div class="card">
        <p class="text-sm text-ink-soft">Projets</p>
        <p class="mt-1 font-mono text-3xl font-semibold">{{ stats()?.projects ?? '—' }}</p>
        <p class="mt-1 text-xs text-ink/40">Sites suivis</p>
      </div>
      <div class="card">
        <p class="text-sm text-ink-soft">Audits réalisés</p>
        <p class="mt-1 font-mono text-3xl font-semibold">{{ stats()?.totalAudits ?? '—' }}</p>
        <p class="mt-1 text-xs text-ink/40">Audits complétés</p>
      </div>
      <div class="card">
        <p class="text-sm text-ink-soft">Score moyen</p>
        <p class="mt-1 font-mono text-3xl font-semibold">{{ stats()?.avgScore ?? '—' }}</p>
        <p class="mt-1 text-xs text-ink/40">Sur 100</p>
      </div>
      <div class="card">
        <p class="text-sm text-ink-soft">Quota du jour</p>
        <p class="mt-1 font-mono text-3xl font-semibold">3/3</p>
        <p class="mt-1 text-xs text-ink/40">Audits manuels restants</p>
      </div>
    </div>

    <div class="card mt-6">
      <h2 class="font-display font-bold">Derniers audits</h2>
      @if (stats()?.lastAudits?.length) {
        <table class="mt-4 w-full text-sm">
          <thead>
            <tr class="border-b border-ink/10 text-left text-ink-soft">
              <th class="pb-2">Projet</th>
              <th class="pb-2">Score</th>
              <th class="pb-2">Statut</th>
              <th class="pb-2">Date</th>
              <th class="pb-2"></th>
            </tr>
          </thead>
          <tbody>
            @for (a of stats()!.lastAudits; track a.id) {
              <tr class="border-b border-ink/5">
                <td class="py-2">{{ a.projectName }}</td>
                <td class="py-2 font-mono">{{ a.global_score ?? '—' }}</td>
                <td class="py-2">{{ a.status }}</td>
                <td class="py-2">{{ a.created_at | date: 'dd/MM/yyyy HH:mm' }}</td>
                <td class="py-2">
                  @if (a.status === 'completed') {
                    <a [routerLink]="['/audits', a.id]" class="text-scan underline">Voir</a>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
      } @else {
        <p class="mt-1 text-sm text-ink-soft">Aucun audit pour l'instant — lancez votre premier audit depuis un projet.</p>
      }
    </div>

    <div class="card mt-6">
      <h2 class="font-display font-bold">Les 7 catégories d'audit</h2>
      <div class="mt-4 flex flex-wrap gap-2">
        @for (c of categories; track c) {
          <span class="rounded-full border border-ink/10 bg-paper px-3 py-1 font-mono text-xs">{{ labels[c] }}</span>
        }
      </div>
    </div>
  `
})
export class DashboardComponent implements OnInit {
  private readonly auditService = inject(AuditService);

  readonly stats = signal<DashboardStats | null>(null);
  readonly categories = Object.values(AuditCategory);
  readonly labels = CATEGORY_LABELS;

  ngOnInit(): void {
    this.auditService.getDashboardStats().subscribe({
      next: (s) => this.stats.set(s),
      error: () => this.stats.set(null),
    });
  }
}