import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api.model';

export interface DemoAuditResult {
  url: string;
  globalScore: number;
  categoryScores: { [key: string]: number };
  issues: Array<{ code: string; severity: string; title: string }>;
  source: 'static';
}

@Injectable({ providedIn: 'root' })
export class DemoService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/demo`;

  async getFingerprint(): Promise<string | null> {
    try {
      const { Thumbmark } = await import('@thumbmarkjs/thumbmarkjs');
      const tm = new Thumbmark();
      const result = await tm.get();
      return result.thumbmark || null;
    } catch {
      return null;
    }
  }

  runDemoAudit(url: string, fingerprint: string | null): Observable<DemoAuditResult> {
    return this.http
      .post<ApiResponse<DemoAuditResult>>(`${this.base}/audit`, { url, fingerprint })
      .pipe(map((r) => r.data));
  }
}
