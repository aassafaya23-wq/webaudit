import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { DemoService, DemoAuditResult } from '../../core/services/demo.service';
import { ToastService } from '../../core/services/toast.service';
import { ScoreBadgeComponent } from '../../shared/components/score-badge.component';

type FlowState = 'idle' | 'launching' | 'completed' | 'failed';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, FormsModule, ScoreBadgeComponent],
  template: `
    <header class="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
      <div class="flex items-center gap-2 font-display text-lg font-bold">
        <span class="inline-flex h-7 w-7 items-center justify-center rounded-md bg-scan font-mono text-sm text-white">W</span>
        WebAudit<span class="text-scan">Pro</span>
      </div>
      <nav class="flex items-center gap-3">
        @if (auth.isLoggedIn()) {
          <a routerLink="/dashboard" class="btn-primary">Mon tableau de bord</a>
        } @else {
          <a routerLink="/login" class="btn-ghost">Se connecter</a>
          <a routerLink="/register" class="btn-primary">Creer un compte</a>
        }
      </nav>
    </header>

    <main class="mx-auto max-w-6xl px-6">
      <section class="py-20 text-center">
        <p class="font-mono text-sm uppercase tracking-[0.3em] text-scan">security . speed . seo . content . geo . design . stack</p>
        <h1 class="mx-auto mt-5 max-w-3xl font-display text-4xl font-bold leading-tight sm:text-5xl">
          Votre site, passe au scanner<br />sur <span class="text-scan">7 categories</span>.
        </h1>
        <p class="mx-auto mt-5 max-w-xl text-ink-soft">
          Securite, performance, SEO, qualite du contenu, visibilite aupres des IA (GEO),
          design et stack technique.
        </p>

        @if (state() === 'idle') {
          <form class="mx-auto mt-8 flex max-w-lg gap-2" (submit)="startAudit(); $event.preventDefault()">
            <input
              class="field flex-1 font-mono"
              type="url"
              name="siteUrl"
              [ngModel]="siteUrl()"
              (ngModelChange)="siteUrl.set($event)"
              required
              placeholder="https://votre-site.com"
              aria-label="URL a auditer"
            />
            <button class="btn-primary" type="submit" [disabled]="!siteUrl().trim()">
              Auditer
            </button>
          </form>
          <p class="mt-2 text-xs text-ink/40">
            Gratuit, aucun compte requis. 3 essais par jour.
          </p>
        }

        @if (state() === 'launching') {
          <div class="mx-auto mt-10 max-w-lg card text-left">
            <p class="font-mono text-sm text-ink-soft">{{ siteUrl() }}</p>
            <div class="mt-3 h-2 w-full overflow-hidden rounded-full bg-ink/10">
              <div class="h-full bg-scan transition-all animate-pulse" style="width: 60%"></div>
            </div>
            <p class="mt-2 text-sm text-ink-soft">Analyse en cours (jusqu'a 1 minute)...</p>
          </div>
        }

        @if (state() === 'failed') {
          <div class="mx-auto mt-10 max-w-lg card text-left">
            <p class="font-medium text-red-600">{{ errorMessage() }}</p>
            <button class="btn-secondary mt-3" (click)="reset()">Reessayer</button>
          </div>
        }

        @if (state() === 'completed' && result(); as r) {
          <div class="mx-auto mt-10 max-w-2xl card text-left">
            <div class="flex items-center justify-between">
              <div>
                <p class="font-mono text-xs text-ink-soft">{{ r.url }}</p>
                <h2 class="font-display text-xl font-bold">Resultat de l'audit</h2>
              </div>
              <app-score-badge [score]="r.globalScore ?? null" />
            </div>

            <div class="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              @for (cat of categories; track cat) {
                <div class="rounded-lg bg-ink/5 p-3 text-center">
                  <p class="text-xs text-ink-soft">{{ categoryLabels[cat] }}</p>
                  <app-score-badge [score]="r.categoryScores[cat] ?? null" />
                </div>
              }
            </div>

            @if (r.issues && r.issues.length) {
              <div class="mt-5">
                <h3 class="font-display text-sm font-bold">Points a corriger ({{ r.issues.length }})</h3>
                <ul class="mt-2 flex flex-col gap-2 max-h-96 overflow-y-auto">
                  @for (issue of r.issues; track issue.code) {
                    <li class="rounded-md border-l-4 border-scan bg-ink/5 px-3 py-2 text-sm">
                      <span class="mr-2 rounded px-1.5 py-0.5 text-xs font-bold uppercase" [class]="severityClass(issue.severity)">
                        {{ issue.severity }}
                      </span>
                      {{ issue.title }}
                    </li>
                  }
                </ul>
              </div>
            }

            <div class="mt-5 flex gap-3">
              <a routerLink="/register" class="btn-primary text-sm">Creer un compte pour sauvegarder</a>
              <button class="btn-secondary text-sm" (click)="reset()">Auditer un autre site</button>
            </div>
          </div>
        }
      </section>
    </main>
  `,
})
export class LandingComponent {
  protected readonly auth = inject(AuthService);
  private readonly demoService = inject(DemoService);
  private readonly toast = inject(ToastService);

  readonly siteUrl = signal('');
  readonly state = signal<FlowState>('idle');
  readonly result = signal<DemoAuditResult | null>(null);
  readonly errorMessage = signal('');

  readonly categories = ['security', 'speed', 'seo', 'content', 'geo', 'design', 'stack'];
  readonly categoryLabels: { [key: string]: string } = {
    security: 'Securite',
    speed: 'Vitesse',
    seo: 'SEO',
    content: 'Contenu',
    geo: 'GEO',
    design: 'Design',
    stack: 'Stack',
  };

  async startAudit(): Promise<void> {
    const url = this.siteUrl().trim();
    if (!url) return;

    this.state.set('launching');
    this.result.set(null);

    const fingerprint = await this.demoService.getFingerprint();

    this.demoService.runDemoAudit(url, fingerprint).subscribe({
      next: (result) => {
        this.result.set(result);
        this.state.set('completed');
      },
      error: (err) => {
        this.state.set('failed');
        this.errorMessage.set(err.error?.message ?? "Impossible de lancer l'audit, verifiez l'URL et reessayez.");
        this.toast.error(this.errorMessage());
      },
    });
  }

  reset(): void {
    this.state.set('idle');
    this.result.set(null);
    this.siteUrl.set('');
    this.errorMessage.set('');
  }

  severityClass(severity: string): string {
    const map: { [key: string]: string } = {
      critical: 'bg-red-100 text-red-700',
      major: 'bg-amber-100 text-amber-700',
      minor: 'bg-yellow-100 text-yellow-700',
      info: 'bg-blue-100 text-blue-700',
    };
    return map[severity] || 'bg-ink/10 text-ink/60';
  }
}
