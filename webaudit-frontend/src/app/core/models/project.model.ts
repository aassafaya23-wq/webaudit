export interface Project {
  id: number;
  name: string;
  url: string;
  description: string | null;
  created_at: string;
  last_score: number | null;
  last_audit_at: string | null;
}

export interface ProjectPayload {
  name: string;
  url: string;
  description?: string;
}
