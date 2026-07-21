/** Les 7 catégories d'audit — alignées sur constants.js côté backend */
export enum AuditCategory {
  Security = 'security',
  Speed = 'speed',
  Seo = 'seo',
  Content = 'content',
  Geo = 'geo',
  Design = 'design',
  Stack = 'stack',
}

export const CATEGORY_LABELS: Record<AuditCategory, string> = {
  [AuditCategory.Security]: 'Sécurité',
  [AuditCategory.Speed]: 'Vitesse',
  [AuditCategory.Seo]: 'SEO',
  [AuditCategory.Content]: 'Contenu',
  [AuditCategory.Geo]: 'GEO',
  [AuditCategory.Design]: 'Design',
  [AuditCategory.Stack]: 'Stack',
};

export type AuditStatus = 'pending' | 'running' | 'completed' | 'failed';
export type Severity = 'critical' | 'major' | 'minor' | 'info';

export interface Audit {
  id: number;
  project_id: number;
  status: AuditStatus;
  progress: number;
  current_step: string | null;
  global_score: number | null;
  category_scores: Partial<Record<AuditCategory, number>> | null;
  created_at: string;
}

export interface Issue {
  id: number;
  audit_id: number;
  category: AuditCategory;
  severity: Severity;
  code: string;
  title: string;
}
