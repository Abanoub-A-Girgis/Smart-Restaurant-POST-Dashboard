import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { OrderStore } from '../../../core/order.store';

@Component({
  selector: 'app-kitchen-monitor',
  standalone: true,
  templateUrl: './kitchen-monitor.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KitchenMonitorComponent {
  readonly store = inject(OrderStore);
}
