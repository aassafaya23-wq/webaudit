import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { authGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

describe('authGuard', () => {
  let mockAuthService: { isLoggedIn: () => boolean };
  let router: Router;

  function runGuard(url: string) {
    return TestBed.runInInjectionContext(() =>
      authGuard({} as any, { url } as any)
    );
  }

  beforeEach(() => {
    mockAuthService = { isLoggedIn: () => false };

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthService, useValue: mockAuthService },
        Router,
      ],
    });

    router = TestBed.inject(Router);
  });

  it('autorise l acces si l utilisateur est connecte', () => {
    mockAuthService.isLoggedIn = () => true;
    const result = runGuard('/dashboard');
    expect(result).toBe(true);
  });

  it('redirige vers /login si l utilisateur n est pas connecte', () => {
    mockAuthService.isLoggedIn = () => false;
    const result = runGuard('/dashboard');
    expect(result).not.toBe(true);
  });

  it('inclut returnUrl dans la redirection', () => {
    mockAuthService.isLoggedIn = () => false;
    const result = runGuard('/projects/42');
    const urlTree = result as any;
    expect(urlTree.queryParams['returnUrl']).toBe('/projects/42');
  });
});
