import { ChangeDetectionStrategy, Component, inject, Input } from '@angular/core';
import { Order } from '../../../core/models';
import { OrderStore } from '../../../core/order.store';

@Component({
  selector: 'div[app-ai-recommendation]',
  standalone: true,
  templateUrl: './ai-recommendation.component.html',
  host: { class: 'ai-panel', '[class.error]': "order.ai.status === 'error'" },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AiRecommendationComponent {
  @Input({ required: true }) order!: Order;
  readonly store = inject(OrderStore);
}
