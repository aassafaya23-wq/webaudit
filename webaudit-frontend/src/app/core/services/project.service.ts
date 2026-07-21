import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse, Paginated } from '../models/api.model';
import { Project, ProjectPayload } from '../models/project.model';

@Injectable({ providedIn: 'root' })
export class ProjectService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/projects`;

  list(page = 1, limit = 9, search = ''): Observable<Paginated<Project>> {
    const params = new HttpParams().set('page', page).set('limit', limit).set('search', search);
    return this.http.get<ApiResponse<Paginated<Project>>>(this.base, { params }).pipe(map((r) => r.data));
  }

  getOne(id: number): Observable<Project> {
    return this.http.get<ApiResponse<Project>>(`${this.base}/${id}`).pipe(map((r) => r.data));
  }

  create(payload: ProjectPayload): Observable<Project> {
    return this.http.post<ApiResponse<Project>>(this.base, payload).pipe(map((r) => r.data));
  }

  update(id: number, payload: ProjectPayload): Observable<Project> {
    return this.http.put<ApiResponse<Project>>(`${this.base}/${id}`, payload).pipe(map((r) => r.data));
  }

  remove(id: number): Observable<void> {
    return this.http.delete<ApiResponse<null>>(`${this.base}/${id}`).pipe(map(() => undefined));
  }
}
