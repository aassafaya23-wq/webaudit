
import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { environment } from '../../../environments/environment';

export interface Audit {
  id: number;
  projectId?: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  currentStep?: string ;
  globalScore?: number | null;
  categoryScores: { [key: string]: number };
  issues: Issue[];
  createdAt?: string;
  finishedAt?: string | null;
}

export interface AuditStatus {
  id: number;
  status: 'pending' | 'running' | 'completed' | 'failed';
  progress: number;
  currentStep?: string;
  globalScore?: number | null;
  createdAt?: string;
  finishedAt?: string | null;
}

export interface Issue {
  id: number;
  auditId: number;
  category: string;
  severity: 'critical' | 'major' | 'minor' | 'info';
  code: string;
  title: string;
  details?: any;
}

export interface DashboardStats {
  projects: number;
  totalAudits: number;
  avgScore: number | null;
  lastAudits: {
    id: number;
    global_score: number | null;
    status: string;
    created_at: string;
    projectName: string;
    projectId: number;
  }[];
}

@Injectable({ providedIn: 'root' })
export class AuditService {
  private readonly apiUrl = `${environment.apiUrl}/audits`;

  constructor(private http: HttpClient) {}

 /**
   * Lancer un audit public (landing, sans compte)
   */
  launchPublicAudit(url: string): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/public`, { url });
  }

  /**
   * Lancer un audit sur un projet (connecté)
   */
  launchAudit(projectId: number): Observable<any> {
    return this.http.post<any>(this.apiUrl, { projectId });
  }

  /**
   * Récupérer un audit complet (avec issues)
   */
  getAudit(auditId: number): Observable<Audit> {
    return this.http
      .get<{ success: boolean; data: Audit }>(`${this.apiUrl}/${auditId}`)
      .pipe(map((res) => res.data));
  }

  /**
   * Statut / progression d'un audit (polling)
   */
  getAuditStatus(auditId: number): Observable<AuditStatus> {
    return this.http
      .get<{ success: boolean; data: AuditStatus }>(`${this.apiUrl}/${auditId}/status`)
      .pipe(map((res) => res.data));
  }

  /**
   * Audits d'un projet (paginés)
   */
  listProjectAudits(projectId: number, page = 1): Observable<any> {
    return this.http.get(`${environment.apiUrl}/projects/${projectId}/audits?page=${page}`);
  }

  /**
   * Comparer deux audits
   */
  compareAudits(auditId1: number, auditId2: number): Observable<any> {
    return this.http
      .get<{ success: boolean; data: any }>(`${this.apiUrl}/compare?a=${auditId1}&b=${auditId2}`)
      .pipe(map((res) => res.data));
  }

  /**
   * Étape 5 — Stats du tableau de bord (BF-16)
   */
  getDashboardStats(): Observable<DashboardStats> {
    return this.http
      .get<{ success: boolean; data: DashboardStats }>(`${environment.apiUrl}/dashboard/stats`)
      .pipe(map((res) => res.data));
  }

  /**
   * Étape 7 — Recommandations d'un audit
   */
  getRecommendations(auditId: number): Observable<any[]> {
    return this.http
      .get<{ success: boolean; data: { recommendations: any[] } }>(`${this.apiUrl}/${auditId}/recommendations`)
      .pipe(map((res) => res.data.recommendations));
  }
}