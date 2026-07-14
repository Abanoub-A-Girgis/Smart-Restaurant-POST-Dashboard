import { ChangeDetectionStrategy, Component, inject, ViewEncapsulation } from '@angular/core';
import { DatePipe } from '@angular/common';
import { OrderStore } from '../../core/order.store';
import { OrderStatus, STATUS_FLOW } from '../../core/models';
import { KitchenMonitorComponent } from './components/kitchen-monitor.component';
import { OrderCardComponent } from './components/order-card.component';
import { ProductSearchComponent } from './components/product-search.component';
import { NewOrderDialogComponent } from './components/new-order-dialog.component';
import { OrderDetailsDrawerComponent } from './components/order-details-drawer.component';
import { ToastRegionComponent } from './components/toast-region.component';
import { OrderDraftStore } from './order-draft.store';

@Component({
  selector: 'app-workspace',
  standalone: true,
  imports: [DatePipe, KitchenMonitorComponent, NewOrderDialogComponent, OrderCardComponent, OrderDetailsDrawerComponent, ProductSearchComponent, ToastRegionComponent],
  templateUrl: './workspace.component.html',
  styleUrl: './workspace.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
})
export class WorkspaceComponent {
  readonly store = inject(OrderStore);
  readonly draft = inject(OrderDraftStore);
  readonly filters: (OrderStatus | 'All')[] = ['All', ...STATUS_FLOW];
}
