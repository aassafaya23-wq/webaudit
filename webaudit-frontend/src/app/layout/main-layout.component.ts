import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/services/auth.service';

@Component({
    selector: 'app-main-layout',
    imports: [RouterOutlet, RouterLink, RouterLinkActive],
    template: `
    <div class="flex min-h-screen">
      <!-- Sidebar -->
      <aside class="fixed inset-y-0 left-0 z-30 w-60 -translate-x-full bg-ink text-white transition-transform lg:static lg:translate-x-0"
             [class.!translate-x-0]="sidebarOpen()">
        <div class="flex h-16 items-center gap-2 px-5 font-display text-lg font-bold">
          <span class="inline-flex h-7 w-7 items-center justify-center rounded-md bg-scan font-mono text-sm">W</span>
          WebAudit<span class="text-scan">Pro</span>
        </div>
        <nav class="mt-4 flex flex-col gap-1 px-3 text-sm">
          <a routerLink="/dashboard" routerLinkActive="bg-white/10 text-white"
             class="rounded-lg px-3 py-2.5 text-white/70 transition hover:bg-white/10 hover:text-white">Tableau de bord</a>
          <a routerLink="/projects" routerLinkActive="bg-white/10 text-white"
             class="rounded-lg px-3 py-2.5 text-white/70 transition hover:bg-white/10 hover:text-white">Mes projets</a>
          <span class="cursor-not-allowed rounded-lg px-3 py-2.5 text-white/30" title="Disponible à l'étape 5">Audits — bientôt</span>
        </nav>
      </aside>

      <div class="flex min-w-0 flex-1 flex-col">
        <!-- Navbar -->
        <header class="flex h-16 items-center justify-between border-b border-ink/10 bg-white px-4 lg:px-8">
          <button class="btn-ghost !px-3 lg:hidden" (click)="sidebarOpen.set(!sidebarOpen())" aria-label="Menu">☰</button>
          <div class="hidden text-sm text-ink-soft lg:block">Bonjour, {{ auth.currentUser()?.name }}</div>
          <button class="btn-ghost" (click)="logout()">Se déconnecter</button>
        </header>

        <main class="flex-1 p-4 lg:p-8">
          <router-outlet />
        </main>

        <footer class="border-t border-ink/10 px-8 py-4 text-center text-xs text-ink/40">
          WebAudit Pro — audit en 7 catégories · Sécurité 20 · Vitesse 20 · SEO 15 · Contenu 15 · GEO 10 · Design 10 · Stack 10
        </footer>
      </div>
    </div>
  `
})
export class MainLayoutComponent {
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  readonly sidebarOpen = signal(false);

  logout(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
  }
}
