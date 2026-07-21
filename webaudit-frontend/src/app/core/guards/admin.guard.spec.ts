import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { adminGuard } from './admin.guard';
import { AuthService } from '../services/auth.service';

describe('adminGuard', () => {
  let mockAuthService: { isAdmin: () => boolean };

  function runGuard() {
    return TestBed.runInInjectionContext(() => adminGuard({} as any, {} as any));
  }

  beforeEach(() => {
    mockAuthService = { isAdmin: () => false };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        Router,
      ],
    });
  });

  it('autorise l acces si l utilisateur est admin', () => {
    mockAuthService.isAdmin = () => true;
    const result = runGuard();
    expect(result).toBe(true);
  });

  it('redirige vers /dashboard si l utilisateur n est pas admin', () => {
    mockAuthService.isAdmin = () => false;
    const result = runGuard();
    expect(result).not.toBe(true);
  });
});
