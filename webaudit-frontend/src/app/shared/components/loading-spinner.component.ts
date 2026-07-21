import { Component, input } from '@angular/core';

@Component({
  selector: 'app-loading-spinner',
  standalone: true,
  template: `
    <span
      class="inline-block animate-spin rounded-full border-2 border-scan border-t-transparent"
      [style.width.px]="size()" [style.height.px]="size()"
      role="status" aria-label="Chargement"></span>
  `,
})
export class LoadingSpinnerComponent {
  readonly size = input(20);
}
