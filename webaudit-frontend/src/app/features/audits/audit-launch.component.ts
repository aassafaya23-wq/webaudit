/**
 * Audit Launch Component — Étape 5
 * Lancer un audit et afficher la progression en temps réel
 */

import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, ActivatedRoute } from '@angular/router';
import { AuditService, AuditStatus } from '../../core/services/audit.service';
import { ToastService } from '../../core/services/toast.service';
import { Subject } from 'rxjs';

@Component({
    selector: 'app-audit-launch',
    imports: [CommonModule],
    template: `
    <div class="audit-launch-container">
      <button
        *ngIf="!isAuditing"
        (click)="launchAudit()"
        [disabled]="!isReady"
        class="btn btn-primary"
      >
        {{ isReady ? '🚀 Launch Audit' : 'Loading...' }}
      </button>

      <div *ngIf="isAuditing" class="audit-progress">
        <h3>Audit in progress...</h3>

        <!-- Progress bar -->
        <div class="progress-bar">
          <div class="progress-fill" [style.width]="auditStatus?.progress + '%'"></div>
        </div>

        <p>{{ auditStatus?.progress }}% - {{ getStepLabel(auditStatus?.currentStep) }}</p>

        <!-- Status -->
        <div class="status-badge" [ngClass]="'status-' + auditStatus?.status">
          {{ auditStatus?.status | uppercase }}
        </div>
      </div>

      <!-- Results -->
      <div *ngIf="auditStatus?.status === 'completed'" class="audit-results">
        <h2>✅ Audit Completed</h2>
        <p>Score: <strong>{{ auditStatus?.globalScore }}/100</strong></p>
        <button (click)="viewResults()" class="btn btn-secondary">View Results</button>
      </div>

      <!-- Error -->
      <div *ngIf="auditStatus?.status === 'failed'" class="audit-error">
        <h2>❌ Audit Failed</h2>
        <button (click)="resetAudit()" class="btn btn-secondary">Retry</button>
      </div>
    </div>
  `,
    styles: [`
    .progress-bar { width: 100%; height: 8px; background: #e5e7eb; border-radius: 4px; margin: 1rem 0; }
    .progress-fill { height: 100%; background: linear-gradient(90deg, #3b82f6, #10b981); transition: width 0.3s; }
    .status-badge { padding: 0.5rem 1rem; border-radius: 4px; font-weight: bold; }
    .status-running { background: #dbeafe; color: #1e40af; }
    .status-completed { background: #dcfce7; color: #166534; }
    .status-failed { background: #fee2e2; color: #991b1b; }
  `]
})
export class AuditLaunchComponent implements OnInit {
  @Input() projectId!: number;

  isReady = true;
  isAuditing = false;
  auditStatus: AuditStatus | null = null;
  currentAuditId: number | null = null;
  private stopPolling = new Subject<void>();

  constructor(
    private auditService: AuditService,
    private toastService: ToastService,
    private router: Router,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.projectId = parseInt(this.route.snapshot.paramMap.get('id') || '0');
  }

  launchAudit(): void {
    this.isReady = false;
    this.isAuditing = true;

    this.auditService.launchAudit(this.projectId).subscribe({
      next: (response) => {
        this.currentAuditId = response.data?.id;
        this.auditStatus = response.data;
        this.toastService.success('Audit launched! Monitoring progress...');
        this.startPolling();
      },
      error: () => {
        this.toastService.error('Failed to launch audit');
        this.isAuditing = false;
        this.isReady = true;
      },
    });
  }

  private startPolling(): void {
    if (!this.currentAuditId) return;

    // Polling simple (alternative au switchMap)
    const pollInterval = setInterval(() => {
      this.auditService.getAuditStatus(this.currentAuditId!).subscribe({
        next: (status) => {
          this.auditStatus = status;

          if (status.status === 'completed' || status.status === 'failed') {
            clearInterval(pollInterval);
            this.stopPolling.next();
            this.isAuditing = false;
          }
        },
      });
    }, 3000);
  }

  getStepLabel(step?: string): string {
    const labels: { [key: string]: string } = {
      collect: '📊 Collecting data',
      analyze: '🔍 Running analyzers',
      analyze_security: '🔒 Security',
      analyze_speed: '⚡ Performance',
      analyze_seo: '🔎 SEO',
      analyze_content: '📝 Content',
      analyze_geo: '🌍 GEO',
      analyze_design: '🎨 Design',
      analyze_stack: '⚙️ Technology',
      aggregate: '📈 Aggregating results',
      complete: '✅ Complete',
    };
    return labels[step || ''] || 'Processing...';
  }

  viewResults(): void {
    if (this.currentAuditId) {
      this.router.navigate(['/audits', this.currentAuditId]);
    }
  }

  resetAudit(): void {
    this.isAuditing = false;
    this.auditStatus = null;
    this.currentAuditId = null;
    this.isReady = true;
  }
}
