export type ScheduleFrequency = 'daily' | 'weekly' | 'monthly';

export interface Schedule {
  id: number;
  project_id: number;
  frequency: ScheduleFrequency;
  hour: number;
  day_of_week: number | null;
  day_of_month: number | null;
  is_active: boolean;
  next_run_at: string | null;
}
