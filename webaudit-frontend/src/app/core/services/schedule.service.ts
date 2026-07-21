import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api.model';
import { Schedule, ScheduleFrequency } from '../models/schedule.model';

export interface SchedulePayload {
  frequency: ScheduleFrequency;
  hour: number;
  dayOfWeek?: number | null;
  dayOfMonth?: number | null;
}

@Injectable({ providedIn: 'root' })
export class ScheduleService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  listForProject(projectId: number): Observable<Schedule[]> {
    return this.http
      .get<ApiResponse<Schedule[]>>(`${this.base}/projects/${projectId}/schedules`)
      .pipe(map((r) => r.data));
  }

  create(projectId: number, payload: SchedulePayload): Observable<Schedule> {
    return this.http
      .post<ApiResponse<Schedule>>(`${this.base}/projects/${projectId}/schedules`, payload)
      .pipe(map((r) => r.data));
  }

  update(id: number, payload: SchedulePayload): Observable<Schedule> {
    return this.http.put<ApiResponse<Schedule>>(`${this.base}/schedules/${id}`, payload).pipe(map((r) => r.data));
  }

  toggle(id: number): Observable<Schedule> {
    return this.http.patch<ApiResponse<Schedule>>(`${this.base}/schedules/${id}/toggle`, {}).pipe(map((r) => r.data));
  }

  remove(id: number): Observable<void> {
    return this.http.delete<ApiResponse<null>>(`${this.base}/schedules/${id}`).pipe(map(() => undefined));
  }
}