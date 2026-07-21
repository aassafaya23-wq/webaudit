import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { AuthService } from './auth.service';
import { TokenService } from './token.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let mockTokenService: { store: (a: string, r: string) => void; clear: () => void; refreshToken: string | null };

  beforeEach(() => {
    mockTokenService = { store: () => undefined, clear: () => undefined, refreshToken: null };

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: TokenService, useValue: mockTokenService },
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('isLoggedIn est false par defaut', () => {
    expect(service.isLoggedIn()).toBe(false);
  });

  it('login stocke les tokens et met a jour currentUser', () => {
    const storeSpy = vi.spyOn(mockTokenService, 'store');
    const fakeUser = { id: 1, name: 'Test', email: 'test@example.com', role: 'user' as const };

    service.login({ email: 'test@example.com', password: 'Password123!' }).subscribe();

    const req = httpMock.expectOne((r) => r.url.endsWith('/auth/login'));
    req.flush({ success: true, message: null, data: { accessToken: 'abc', refreshToken: 'def', user: fakeUser } });

    expect(storeSpy).toHaveBeenCalledWith('abc', 'def');
    expect(service.currentUser()).toEqual(fakeUser);
    expect(service.isLoggedIn()).toBe(true);
  });

  it('logout efface les tokens et currentUser', () => {
    const clearSpy = vi.spyOn(mockTokenService, 'clear');
    service.logout();

    const req = httpMock.expectOne((r) => r.url.endsWith('/auth/logout'));
    req.flush({});

    expect(clearSpy).toHaveBeenCalled();
    expect(service.currentUser()).toBeNull();
  });

  it('isAdmin est true seulement si role est admin', () => {
    const fakeAdmin = { id: 2, name: 'Admin', email: 'admin@example.com', role: 'admin' as const };

    service.login({ email: 'admin@example.com', password: 'Password123!' }).subscribe();
    const req = httpMock.expectOne((r) => r.url.endsWith('/auth/login'));
    req.flush({ success: true, message: null, data: { accessToken: 'x', refreshToken: 'y', user: fakeAdmin } });

    expect(service.isAdmin()).toBe(true);
  });
});
