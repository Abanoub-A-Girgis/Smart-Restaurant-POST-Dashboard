import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { OrderChannel, Priority } from '../../../core/models';
import { OrderStore } from '../../../core/order.store';

@Component({
  selector: 'app-order-filters', standalone: true, templateUrl: './order-filters.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class OrderFiltersComponent {
  readonly store = inject(OrderStore);
  readonly channels: (OrderChannel | 'All')[] = ['All', 'Walk-in', 'Delivery', 'Online'];
  readonly priorities: (Priority | 'All')[] = ['All', 'normal', 'high', 'urgent'];
  open = false;
  activeCount(): number { return Number(this.store.selectedChannel() !== 'All') + Number(this.store.selectedPriority() !== 'All'); }
}
