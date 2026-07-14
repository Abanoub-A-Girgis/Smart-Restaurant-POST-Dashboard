import { ChangeDetectionStrategy, Component, inject, Input } from '@angular/core';
import { Order, OrderStatus, STATUS_FLOW } from '../../../core/models';
import { OrderStore } from '../../../core/order.store';

@Component({
  selector: 'div[app-order-status-control]',
  standalone: true,
  templateUrl: './order-status-control.component.html',
  host: { class: 'card-actions' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderStatusControlComponent {
  @Input({ required: true }) order!: Order;
  readonly store = inject(OrderStore);

  nextStatus(status: OrderStatus): OrderStatus | null {
    return STATUS_FLOW[STATUS_FLOW.indexOf(status) + 1] ?? null;
  }
}
