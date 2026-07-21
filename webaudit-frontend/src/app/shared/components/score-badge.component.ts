import { Component, computed, input } from '@angular/core';

/**
 * Badge de score /100 — vert / orange / rouge.
 * Prévu pour les 7 catégories : accepte un score nul ("—", audit jamais lancé).
 */
@Component({
    selector: 'app-score-badge',
    template: `
    <span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-sm font-semibold"
          [class]="classes()">
      {{ score() ?? '—' }}@if (score() !== null) {<span class="text-[10px] font-normal opacity-70">/100</span>}
    </span>
  `,
    imports: []
})
export class ScoreBadgeComponent {
  readonly score = input<number | null>(null);

  readonly classes = computed(() => {
    const s = this.score();
    if (s === null) return 'bg-ink/5 text-ink/40';
    if (s >= 80) return 'bg-emerald-100 text-emerald-700';
    if (s >= 50) return 'bg-amber-100 text-amber-700';
    return 'bg-red-100 text-red-700';
  });
}
