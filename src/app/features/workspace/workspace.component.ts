import { ChangeDetectionStrategy, Component, inject, ViewEncapsulation } from '@angular/core';
import { DatePipe } from '@angular/common';
import { OrderStore } from '../../core/order.store';
import { OrderStatus, STATUS_FLOW } from '../../core/models';
import { KitchenMonitorComponent } from './components/kitchen-monitor.component';
import { OrderCardComponent } from './components/order-card.component';
import { ProductSearchComponent } from './components/product-search.component';

@Component({
  selector: 'app-workspace',
  standalone: true,
  imports: [DatePipe, KitchenMonitorComponent, OrderCardComponent, ProductSearchComponent],
  templateUrl: './workspace.component.html',
  styleUrl: './workspace.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class WorkspaceComponent {
  readonly store = inject(OrderStore);
  readonly filters: (OrderStatus | 'All')[] = ['All', ...STATUS_FLOW];
}
