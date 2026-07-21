import { Component, input, output } from '@angular/core';

@Component({
  selector: 'app-confirm-dialog',
  standalone: true,
  template: `
    @if (open()) {
      <div class="fixed inset-0 z-40 flex items-center justify-center bg-ink/40 p-4"
           (click)="cancelled.emit()">
        <div class="card w-full max-w-sm" role="dialog" aria-modal="true" (click)="$event.stopPropagation()">
          <h3 class="font-display text-lg font-bold">{{ title() }}</h3>
          <p class="mt-2 text-sm text-ink-soft">{{ message() }}</p>
          <div class="mt-6 flex justify-end gap-3">
            <button class="btn-ghost" (click)="cancelled.emit()">Annuler</button>
            <button class="btn-primary !bg-red-600 hover:!bg-red-700" (click)="confirmed.emit()">
              {{ confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class ConfirmDialogComponent {
  readonly open = input(false);
  readonly title = input('Confirmer');
  readonly message = input('Cette action est irréversible.');
  readonly confirmLabel = input('Supprimer');
  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
