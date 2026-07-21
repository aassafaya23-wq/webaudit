import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { ScheduleService } from '../../core/services/schedule.service';
import { ToastService } from '../../core/services/toast.service';
import { Schedule, ScheduleFrequency } from '../../core/models/schedule.model';

@Component({
  selector: 'app-schedules',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="schedules">
      <h3 style="font-weight: bold; font-size: 1.25rem; margin-bottom: 1rem;">Audits planifiés</h3>

      <!-- Liste des planifications existantes -->
      <table *ngIf="schedules.length" style="width: 100%; border-collapse: collapse; margin-bottom: 1.5rem;">
        <thead>
          <tr style="text-align: left; border-bottom: 1px solid #e5e7eb;">
            <th style="padding: 0.5rem;">Fréquence</th>
            <th style="padding: 0.5rem;">Heure</th>
            <th style="padding: 0.5rem;">Prochaine exécution</th>
            <th style="padding: 0.5rem;">Statut</th>
            <th style="padding: 0.5rem;"></th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let s of schedules" style="border-bottom: 1px solid #f3f4f6;">
            <td style="padding: 0.5rem;">{{ frequencyLabel(s) }}</td>
            <td style="padding: 0.5rem;">{{ s.hour }}h00</td>
            <td style="padding: 0.5rem;">{{ s.next_run_at | date: 'dd/MM/yyyy HH:mm' }}</td>
            <td style="padding: 0.5rem;">
              <span [style.color]="s.is_active ? '#0d9488' : '#9ca3af'">
                {{ s.is_active ? 'Active' : 'Désactivée' }}
              </span>
            </td>
            <td style="padding: 0.5rem; display: flex; gap: 0.5rem;">
              <button (click)="onToggle(s)" style="color: #0d9488; text-decoration: underline; background: none; border: none; cursor: pointer;">
                {{ s.is_active ? 'Désactiver' : 'Activer' }}
              </button>
              <button (click)="onRemove(s)" style="color: #dc2626; text-decoration: underline; background: none; border: none; cursor: pointer;">
                Supprimer
              </button>
            </td>
          </tr>
        </tbody>
      </table>

      <p *ngIf="!schedules.length && !loading" style="color: #6b7280; margin-bottom: 1.5rem;">
        Aucun audit planifié pour ce projet.
      </p>

      <!-- Formulaire de création -->
      <form (ngSubmit)="onCreate()" style="display: flex; gap: 0.75rem; align-items: end; flex-wrap: wrap;">
        <div>
          <label style="display: block; font-size: 0.85rem; margin-bottom: 0.25rem;">Fréquence</label>
          <select [(ngModel)]="form.frequency" name="frequency" style="padding: 0.5rem; border: 1px solid #d1d5db; border-radius: 4px;">
            <option value="daily">Quotidienne</option>
            <option value="weekly">Hebdomadaire</option>
            <option value="monthly">Mensuelle</option>
          </select>
        </div>

        <div>
          <label style="display: block; font-size: 0.85rem; margin-bottom: 0.25rem;">Heure</label>
          <input type="number" min="0" max="23" [(ngModel)]="form.hour" name="hour"
                 style="width: 70px; padding: 0.5rem; border: 1px solid #d1d5db; border-radius: 4px;" />
        </div>

        <div *ngIf="form.frequency === 'weekly'">
          <label style="display: block; font-size: 0.85rem; margin-bottom: 0.25rem;">Jour de la semaine</label>
          <select [(ngModel)]="form.dayOfWeek" name="dayOfWeek" style="padding: 0.5rem; border: 1px solid #d1d5db; border-radius: 4px;">
            <option [ngValue]="1">Lundi</option>
            <option [ngValue]="2">Mardi</option>
            <option [ngValue]="3">Mercredi</option>
            <option [ngValue]="4">Jeudi</option>
            <option [ngValue]="5">Vendredi</option>
            <option [ngValue]="6">Samedi</option>
            <option [ngValue]="0">Dimanche</option>
          </select>
        </div>

        <div *ngIf="form.frequency === 'monthly'">
          <label style="display: block; font-size: 0.85rem; margin-bottom: 0.25rem;">Jour du mois</label>
          <input type="number" min="1" max="31" [(ngModel)]="form.dayOfMonth" name="dayOfMonth"
                 style="width: 70px; padding: 0.5rem; border: 1px solid #d1d5db; border-radius: 4px;" />
        </div>

        <button type="submit" [disabled]="creating"
                style="padding: 0.5rem 1rem; background: #0d9488; color: white; border: none; border-radius: 4px; cursor: pointer;">
          {{ creating ? 'Création...' : 'Planifier' }}
        </button>
      </form>
    </div>
  `,
})
export class SchedulesComponent implements OnInit {
  @Input() projectId!: number;

  schedules: Schedule[] = [];
  loading = true;
  creating = false;

  form: { frequency: ScheduleFrequency; hour: number; dayOfWeek: number; dayOfMonth: number } = {
    frequency: 'daily',
    hour: 8,
    dayOfWeek: 1,
    dayOfMonth: 1,
  };

  constructor(
    private scheduleService: ScheduleService,
    private toast: ToastService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.projectId = this.projectId || parseInt(this.route.snapshot.paramMap.get('id') || '0', 10);
    this.load();
  }

  private load(): void {
    this.loading = true;
    this.scheduleService.listForProject(this.projectId).subscribe({
      next: (list) => { this.schedules = list; this.loading = false; },
      error: () => { this.loading = false; this.toast.error('Impossible de charger les planifications'); },
    });
  }

  frequencyLabel(s: Schedule): string {
    if (s.frequency === 'daily') return 'Quotidienne';
    if (s.frequency === 'weekly') {
      const days = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
      return `Hebdomadaire (${days[s.day_of_week ?? 1]})`;
    }
    return `Mensuelle (le ${s.day_of_month})`;
  }

  onCreate(): void {
    this.creating = true;
    const payload = {
      frequency: this.form.frequency,
      hour: Number(this.form.hour),
      dayOfWeek: this.form.frequency === 'weekly' ? Number(this.form.dayOfWeek) : null,
      dayOfMonth: this.form.frequency === 'monthly' ? Number(this.form.dayOfMonth) : null,
    };
    this.scheduleService.create(this.projectId, payload).subscribe({
      next: () => {
        this.creating = false;
        this.toast.success('Planification créée');
        this.load();
      },
      error: (err) => {
        this.creating = false;
        this.toast.error(err?.error?.message || 'Erreur lors de la création');
      },
    });
  }

  onToggle(s: Schedule): void {
    this.scheduleService.toggle(s.id).subscribe({
      next: () => { this.toast.success('Statut mis à jour'); this.load(); },
      error: () => this.toast.error('Impossible de modifier le statut'),
    });
  }

  onRemove(s: Schedule): void {
    if (!confirm('Supprimer cette planification ?')) return;
    this.scheduleService.remove(s.id).subscribe({
      next: () => { this.toast.success('Planification supprimée'); this.load(); },
      error: () => this.toast.error('Impossible de supprimer'),
    });
  }
}