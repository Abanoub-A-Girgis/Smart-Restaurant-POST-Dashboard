import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { STATUS_FLOW } from '../../../core/models';
import { OrderStore } from '../../../core/order.store';

@Component({
  selector: 'app-order-details-drawer', standalone: true, imports: [CurrencyPipe, DatePipe],
  templateUrl: './order-details-drawer.component.html', changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderDetailsDrawerComponent {
  readonly store = inject(OrderStore);
  readonly statuses = STATUS_FLOW;
  @HostListener('document:keydown.escape') close(): void { this.store.selectOrder(null); }
}
