import { Component, inject } from '@angular/core';
import { ToastService } from '../../core/services/toast.service';

@Component({
  selector: 'app-toast-container',
  standalone: true,
  template: `
    <div class="fixed bottom-4 right-4 z-50 flex w-80 flex-col gap-2" aria-live="polite">
      @for (t of toastService.toasts(); track t.id) {
        <div class="flex items-start justify-between gap-3 rounded-lg px-4 py-3 text-sm text-white shadow-lg"
             [class.bg-emerald-600]="t.type === 'success'"
             [class.bg-red-600]="t.type === 'error'"
             [class.bg-ink]="t.type === 'info'">
          <span>{{ t.message }}</span>
          <button class="opacity-70 hover:opacity-100" (click)="toastService.dismiss(t.id)" aria-label="Fermer">✕</button>
        </div>
      }
    </div>
  `,
})
export class ToastContainerComponent {
  readonly toastService = inject(ToastService);
}
