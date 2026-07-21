import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { AuditService } from '../../core/services/audit.service';

@Component({
    selector: 'app-audit-compare',
    imports: [CommonModule],
    template: `
    <div *ngIf="comparison" class="audit-compare">
      <h2>Audit Comparison</h2>
      <div class="comparison-grid">
        <div class="audit-column">
          <h3>Audit 1</h3>
          <p>{{ comparison.audit1.date | date }}</p>
          <p class="score">{{ comparison.audit1.score }}/100</p>
        </div>
        <div class="audit-column">
          <h3>Audit 2</h3>
          <p>{{ comparison.audit2.date | date }}</p>
          <p class="score">{{ comparison.audit2.score }}/100</p>
        </div>
        <div class="improvement" [ngClass]="comparison.improvement >= 0 ? 'positive' : 'negative'">
          <h3>Improvement</h3>
          <p>{{ comparison.improvement >= 0 ? '+' : '' }}{{ comparison.improvement }}</p>
        </div>
      </div>
    </div>
  `
})
export class AuditCompareComponent implements OnInit {
  comparison: any;

  constructor(
    private auditService: AuditService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    this.route.queryParams.subscribe((params) => {
      const a = parseInt(params['a'], 10);
      const b = parseInt(params['b'], 10);
      if (a && b) {
        this.loadComparison(a, b);
      }
    });
  }

  private loadComparison(a: number, b: number): void {
    this.auditService.compareAudits(a, b).subscribe({
      next: (response) => {
        this.comparison = response.data;
      },
    });
  }
}
