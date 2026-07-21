import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  // ── Pages publiques ──
  { path: '', loadComponent: () => import('./features/public/landing.component').then((m) => m.LandingComponent) },
  { path: 'login', loadComponent: () => import('./features/public/login.component').then((m) => m.LoginComponent) },
  { path: 'register', loadComponent: () => import('./features/public/register.component').then((m) => m.RegisterComponent) },
  { path: 'verify-email', loadComponent: () => import('./features/public/verify-email.component').then((m) => m.VerifyEmailComponent) },
  { path: 'forgot-password', loadComponent: () => import('./features/public/forgot-password.component').then((m) => m.ForgotPasswordComponent) },
  { path: 'reset-password', loadComponent: () => import('./features/public/reset-password.component').then((m) => m.ResetPasswordComponent) },

 // ── Espace privé (layout + guard) ──
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/main-layout.component').then((m) => m.MainLayoutComponent),
    children: [
      { path: 'dashboard', loadComponent: () => import('./features/dashboard/dashboard.component').then((m) => m.DashboardComponent) },
      { path: 'projects', loadComponent: () => import('./features/projects/project-list.component').then((m) => m.ProjectListComponent) },
      { path: 'projects/new', loadComponent: () => import('./features/projects/project-form.component').then((m) => m.ProjectFormComponent) },
      { path: 'projects/:id/edit', loadComponent: () => import('./features/projects/project-form.component').then((m) => m.ProjectFormComponent) },

      // ── Étape 5 : audits ──
      { path: 'projects/:id/audits', loadComponent: () => import('./features/audits/audit-history.component').then((m) => m.AuditHistoryComponent) },
      { path: 'projects/:id/launch', loadComponent: () => import('./features/audits/audit-launch.component').then((m) => m.AuditLaunchComponent) },
      { path: 'audits/:id', loadComponent: () => import('./features/audits/audit-result.component').then((m) => m.AuditResultComponent) },
      { path: 'audits/compare/:a/:b', loadComponent: () => import('./features/audits/audit-compare.component').then((m) => m.AuditCompareComponent) },

      // ── Étape 8 : planifications ──
      { path: 'projects/:id/schedules', loadComponent: () => import('./features/schedules/schedules.component').then((m) => m.SchedulesComponent) },
    ],
  },

  { path: '**', redirectTo: '' },
];