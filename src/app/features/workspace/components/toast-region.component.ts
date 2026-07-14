import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ToastService } from '../../../core/toast.service';

@Component({
  selector: 'app-toast-region', standalone: true,
  template: `<div class="toast-region" aria-live="polite" aria-atomic="false">@for (message of toasts.messages(); track message.id) { <div class="toast" [class]="message.tone"><span>{{ message.tone === 'success' ? '✓' : message.tone === 'error' ? '!' : 'i' }}</span><p>{{ message.text }}</p><button (click)="toasts.dismiss(message.id)" [attr.aria-label]="'Dismiss ' + message.text">×</button></div> }</div>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastRegionComponent { readonly toasts = inject(ToastService); }
