import { Injectable } from '@angular/core';

const ACCESS_KEY = 'wa_access';
const REFRESH_KEY = 'wa_refresh';

@Injectable({ providedIn: 'root' })
export class TokenService {
  get accessToken(): string | null { return localStorage.getItem(ACCESS_KEY); }
  get refreshToken(): string | null { return localStorage.getItem(REFRESH_KEY); }

  store(access: string, refresh: string): void {
    localStorage.setItem(ACCESS_KEY, access);
    localStorage.setItem(REFRESH_KEY, refresh);
  }

  clear(): void {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
  }
}
