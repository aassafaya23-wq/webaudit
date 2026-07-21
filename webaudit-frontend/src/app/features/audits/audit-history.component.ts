
import { Component, Input, OnInit, AfterViewInit, ViewChild, ElementRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Chart, registerables } from 'chart.js';
import { AuditService } from '../../core/services/audit.service';

Chart.register(...registerables);

@Component({
    selector: 'app-audit-history',
    imports: [CommonModule, RouterLink],
    template: `
    <div class="audit-history">
      <h3 style="font-weight: bold; font-size: 1.25rem;">Historique des audits</h3>

      <!-- Courbe d'évolution (BF-11) -->
      <div style="max-width: 700px; margin: 1.5rem 0;">
        <canvas #scoreChart></canvas>
      </div>

      <table style="width: 100%; border-collapse: collapse;">
        <thead>
          <tr style="text-align: left; border-bottom: 1px solid #e5e7eb;">
            <th style="padding: 0.5rem;">Date</th>
            <th style="padding: 0.5rem;">Score global</th>
            <th style="padding: 0.5rem;">Security</th>
            <th style="padding: 0.5rem;">Speed</th>
            <th style="padding: 0.5rem;">SEO</th>
            <th style="padding: 0.5rem;">Content</th>
            <th style="padding: 0.5rem;"></th>
          </tr>
        </thead>
        <tbody>
          <tr *ngFor="let audit of audits" style="border-bottom: 1px solid #f3f4f6;">
            <td style="padding: 0.5rem;">{{ audit.createdAt | date: 'dd/MM/yyyy HH:mm' }}</td>
            <td style="padding: 0.5rem;"><strong>{{ audit.globalScore ?? '—' }}/100</strong></td>
            <td style="padding: 0.5rem;">{{ audit.categoryScores['security'] || '-' }}</td>
            <td style="padding: 0.5rem;">{{ audit.categoryScores['speed'] || '-' }}</td>
            <td style="padding: 0.5rem;">{{ audit.categoryScores['seo'] || '-' }}</td>
            <td style="padding: 0.5rem;">{{ audit.categoryScores['content'] || '-' }}</td>
            <td style="padding: 0.5rem;"><a [routerLink]="['/audits', audit.id]" style="color: #0d9488; text-decoration: underline;">Voir</a></td>
          </tr>
        </tbody>
      </table>
    </div>
  `
})
export class AuditHistoryComponent implements OnInit, AfterViewInit {
  @Input() projectId!: number;
  @ViewChild('scoreChart') scoreChartRef!: ElementRef<HTMLCanvasElement>;

  audits: any[] = [];
  private chart: Chart | null = null;
  private viewReady = false;

  constructor(
    private auditService: AuditService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.projectId = parseInt(this.route.snapshot.paramMap.get('id') || '0');
    this.loadHistory();
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.renderChart();
  }

  private loadHistory(): void {
    this.auditService.listProjectAudits(this.projectId).subscribe({
      next: (response: any) => {
        this.audits = response.data?.audits || [];
        this.renderChart();
      },
    });
  }

  private renderChart(): void {
    if (!this.viewReady || !this.scoreChartRef) return;

    // Audits complétés, du plus ancien au plus récent
    const completed = [...this.audits]
      .filter((a) => a.globalScore !== null && a.globalScore !== undefined)
      .reverse();

    if (!completed.length) return;

    if (this.chart) this.chart.destroy();

    this.chart = new Chart(this.scoreChartRef.nativeElement, {
      type: 'line',
      data: {
        labels: completed.map((a) => new Date(a.createdAt).toLocaleDateString('fr-FR')),
        datasets: [
          {
            label: 'Score global',
            data: completed.map((a) => a.globalScore),
            borderColor: '#0d9488',
            backgroundColor: 'rgba(13, 148, 136, 0.1)',
            fill: true,
            tension: 0.3,
          },
        ],
      },
      options: {
        responsive: true,
        scales: { y: { min: 0, max: 100 } },
      },
    });
  }
}