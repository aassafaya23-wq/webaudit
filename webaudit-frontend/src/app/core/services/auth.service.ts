import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal, computed } from '@angular/core';
import { Observable, tap, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ApiResponse } from '../models/api.model';
import { AuthTokens, LoginResponse, User } from '../models/user.model';
import { TokenService } from './token.service';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly tokens = inject(TokenService);
  private readonly base = `${environment.apiUrl}/auth`;

  readonly currentUser = signal<User | null>(null);
  readonly isLoggedIn = computed(() => this.currentUser() !== null);
  readonly isAdmin = computed(() => this.currentUser()?.role === 'admin');

  register(payload: { name: string; email: string; password: string }): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(`${this.base}/register`, payload);
  }

  verifyEmail(token: string): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(`${this.base}/verify-email`, { token });
  }

  login(payload: { email: string; password: string }): Observable<User> {
    return this.http.post<ApiResponse<LoginResponse>>(`${this.base}/login`, payload).pipe(
      tap(({ data }) => {
        this.tokens.store(data.accessToken, data.refreshToken);
        this.currentUser.set(data.user);
      }),
      map(({ data }) => data.user)
    );
  }

  /** Refresh silencieux (utilisé par auth.interceptor) */
  refresh(): Observable<AuthTokens> {
    return this.http
      .post<ApiResponse<AuthTokens>>(`${this.base}/refresh`, { refreshToken: this.tokens.refreshToken })
      .pipe(
        tap(({ data }) => this.tokens.store(data.accessToken, data.refreshToken)),
        map(({ data }) => data)
      );
  }

  /** Restaure la session au démarrage si un token est présent */
  loadCurrentUser(): Observable<User> {
    return this.http.get<ApiResponse<User>>(`${this.base}/me`).pipe(
      tap(({ data }) => this.currentUser.set(data)),
      map(({ data }) => data)
    );
  }

  forgotPassword(email: string): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(`${this.base}/forgot-password`, { email });
  }

  resetPassword(token: string, password: string): Observable<ApiResponse<null>> {
    return this.http.post<ApiResponse<null>>(`${this.base}/reset-password`, { token, password });
  }

  logout(): void {
    this.http.post(`${this.base}/logout`, {}).subscribe({ complete: () => undefined });
    this.tokens.clear();
    this.currentUser.set(null);
  }
}
