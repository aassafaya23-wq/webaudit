
/**
 * Audit Result Component — Étape 5 + 7
 * Résultats détaillés + recommandations (IA/statique)
 */

import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AuditService, Audit, Issue } from '../../core/services/audit.service';
import { ToastService } from '../../core/services/toast.service';

@Component({
    selector: 'app-audit-result',
    imports: [CommonModule, FormsModule],
    template: `
    <div *ngIf="audit" class="audit-results">
      <div class="score-circle">
        <svg viewBox="0 0 200 200">
          <circle cx="100" cy="100" r="90" fill="none" stroke="#e5e7eb" stroke-width="8" />
          <circle
            cx="100"
            cy="100"
            r="90"
            fill="none"
            [attr.stroke]="getScoreColor(audit.globalScore ?? 0)"
            stroke-width="8"
            [style.strokeDasharray]="((audit.globalScore ?? 0) / 100) * 565.48 + ' 565.48'"
            style="transform: rotate(-90deg); transform-origin: 100px 100px; transition: stroke-dasharray 0.5s;"
          />
        </svg>
       <div class="score-text">{{ audit.globalScore ?? 0 }}/100</div>
      </div>

      <div style="text-align: center; margin-bottom: 1rem;">
        <button (click)="exportPdf()" style="background: #0d9488; color: white; border: none; padding: 0.6rem 1.2rem; border-radius: 6px; cursor: pointer; font-weight: bold;">
          📄 Exporter en PDF
        </button>
      </div>

      <div class="category-grid">
        <div *ngFor="let category of categories" class="category-card">
          <h4>{{ getCategoryLabel(category) }}</h4>
          <div class="mini-score">{{ audit.categoryScores[category] ?? '-' }}</div>
        </div>
      </div>

      <div class="reco-section" *ngIf="recommendations.length">
        <h3>💡 Recommandations ({{ recommendations.length }})</h3>
        <div *ngFor="let reco of recommendations" class="reco-card" [ngClass]="'prio-' + reco.priority">
          <div class="reco-head">
            <span class="prio-badge" [ngClass]="'prio-badge-' + reco.priority">P{{ reco.priority }}</span>
            <strong>{{ reco.title }}</strong>
            <span class="source-badge">{{ reco.source === 'gemini' ? '🤖 IA' : '📘' }}</span>
          </div>
          <p *ngIf="reco.explanation" class="reco-expl">{{ reco.explanation }}</p>
          <p *ngIf="reco.how_to_fix" class="reco-fix"><strong>Comment corriger :</strong> {{ reco.how_to_fix }}</p>
        </div>
      </div>

      <div class="filters">
        <label>Category:</label>
        <select [(ngModel)]="selectedCategory" (change)="filterIssues()">
          <option value="">All</option>
          <option *ngFor="let cat of categories" [value]="cat">{{ getCategoryLabel(cat) }}</option>
        </select>

        <label>Severity:</label>
        <select [(ngModel)]="selectedSeverity" (change)="filterIssues()">
          <option value="">All</option>
          <option value="critical">Critical</option>
          <option value="major">Major</option>
          <option value="minor">Minor</option>
          <option value="info">Info</option>
        </select>
      </div>

      <div class="issues-list">
        <h3>Issues ({{ filteredIssues.length }})</h3>
        <div *ngFor="let issue of filteredIssues" class="issue-card">
          <span class="severity-badge" [ngClass]="'severity-' + issue.severity">
            {{ issue.severity | uppercase }}
          </span>
          <h5>{{ issue.title }}</h5>
          <p>{{ issue.code }}</p>
        </div>
      </div>
    </div>
  `,
    styles: [`
    .score-circle { width: 150px; height: 150px; margin: 2rem auto; position: relative; }
    .score-circle svg { width: 100%; height: 100%; }
    .score-text { position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); font-size: 2rem; font-weight: bold; }
    .category-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(100px, 1fr)); gap: 1rem; margin: 2rem 0; }
    .category-card { background: #f9fafb; padding: 1rem; border-radius: 8px; text-align: center; }
    .reco-section { margin: 2rem 0; }
    .reco-card { background: #f0fdfa; border-left: 4px solid #0d9488; border-radius: 6px; padding: 1rem; margin: 0.75rem 0; }
    .reco-card.prio-1 { border-left-color: #dc2626; background: #fef2f2; }
    .reco-card.prio-2 { border-left-color: #ea580c; background: #fff7ed; }
    .reco-head { display: flex; align-items: center; gap: 0.5rem; flex-wrap: wrap; }
    .prio-badge { font-size: 0.7rem; font-weight: bold; padding: 0.15rem 0.5rem; border-radius: 4px; background: #ccfbf1; color: #115e59; }
    .prio-badge-1 { background: #fee2e2; color: #991b1b; }
    .prio-badge-2 { background: #fed7aa; color: #9a3412; }
    .source-badge { margin-left: auto; font-size: 0.75rem; opacity: 0.7; }
    .reco-expl { margin: 0.5rem 0 0.25rem; font-size: 0.9rem; color: #374151; }
    .reco-fix { margin: 0.25rem 0 0; font-size: 0.9rem; color: #065f46; }
    .severity-badge { padding: 0.25rem 0.75rem; border-radius: 4px; font-weight: bold; font-size: 0.75rem; }
    .severity-critical { background: #fee2e2; color: #991b1b; }
    .severity-major { background: #fed7aa; color: #92400e; }
    .severity-minor { background: #fef3c7; color: #78350f; }
    .severity-info { background: #dbeafe; color: #1e40af; }
    .issue-card { background: #f9fafb; padding: 1rem; margin: 0.5rem 0; border-radius: 6px; border-left: 4px solid #3b82f6; }
  `]
})
export class AuditResultComponent implements OnInit {
  @Input() auditId!: number;

  audit: Audit | null = null;
  filteredIssues: Issue[] = [];
  recommendations: any[] = [];
  selectedCategory = '';
  selectedSeverity = '';
  categories = ['security', 'speed', 'seo', 'content', 'geo', 'design', 'stack'];

  constructor(
    private auditService: AuditService,
    private route: ActivatedRoute,
    private toastService: ToastService
  ) {}

  ngOnInit(): void {
    this.auditId = parseInt(this.route.snapshot.paramMap.get('id') || '0');
    this.loadAudit();
    this.loadRecommendations();
  }

  private loadAudit(): void {
    this.auditService.getAudit(this.auditId).subscribe({
      next: (audit) => {
        this.audit = audit;
        this.filteredIssues = audit.issues;
      },
      error: () => {
        this.toastService.error('Failed to load audit');
      },
    });
  }

  private loadRecommendations(): void {
    this.auditService.getRecommendations(this.auditId).subscribe({
      next: (recos) => (this.recommendations = recos || []),
      error: () => (this.recommendations = []),
    });
  }

  filterIssues(): void {
    if (!this.audit) return;
    this.filteredIssues = this.audit.issues.filter((issue) => {
      const categoryMatch = !this.selectedCategory || issue.category === this.selectedCategory;
      const severityMatch = !this.selectedSeverity || issue.severity === this.selectedSeverity;
      return categoryMatch && severityMatch;
    });
  }

  exportPdf(): void {
    window.open(`http://localhost:3000/api/v1/audits/${this.auditId}/pdf`, '_blank');
  }

  getScoreColor(score: number): string {
    if (score >= 90) return '#10b981';
    if (score >= 75) return '#3b82f6';
    if (score >= 60) return '#f59e0b';
    if (score >= 40) return '#ef6461';
    return '#dc2626';
  }

  getCategoryLabel(category: string): string {
    const labels: { [key: string]: string } = {
      security: '🔒 Security',
      speed: '⚡ Speed',
      seo: '🔎 SEO',
      content: '📝 Content',
      geo: '🌍 GEO',
      design: '🎨 Design',
      stack: '⚙️ Stack',
    };
    return labels[category] || category;
  }
}