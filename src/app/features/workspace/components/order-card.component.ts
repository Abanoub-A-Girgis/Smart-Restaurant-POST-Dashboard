import { ChangeDetectionStrategy, Component, inject, Input } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Order, STATUS_FLOW } from '../../../core/models';
import { OrderStore } from '../../../core/order.store';
import { AiRecommendationComponent } from './ai-recommendation.component';
import { OrderStatusControlComponent } from './order-status-control.component';

@Component({
  selector: 'app-order-card',
  standalone: true,
  imports: [CurrencyPipe, AiRecommendationComponent, OrderStatusControlComponent],
  templateUrl: './order-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderCardComponent {
  @Input({ required: true }) order!: Order;
  readonly store = inject(OrderStore);
  readonly statuses = STATUS_FLOW;

  minutesAgo(date: Date): number {
    return Math.max(1, Math.floor((Date.now() - date.getTime()) / 60000));
  }

  openFromKeyboard(event: Event): void {
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    this.store.selectOrder(this.order.id);
  }
}
