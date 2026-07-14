import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { OrderStore } from '../../core/order.store';
import { Product, OrderStatus, STATUS_FLOW } from '../../core/models';
import { SearchStore } from '../../core/search.store';

@Component({
  selector: 'app-workspace',
  standalone: true,
  imports: [CurrencyPipe, DatePipe, FormsModule],
  templateUrl: './workspace.component.html',
  styleUrl: './workspace.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WorkspaceComponent {
  readonly store = inject(OrderStore);
  readonly search = inject(SearchStore);
  readonly statuses = STATUS_FLOW;
  readonly filters: (OrderStatus | 'All')[] = ['All', ...STATUS_FLOW];
  readonly categories: (Product['category'] | 'All')[] = ['All', 'Meals', 'Sides', 'Drinks', 'Desserts'];
  searchOpen = false;

  nextStatus(status: OrderStatus): OrderStatus | null {
    return STATUS_FLOW[STATUS_FLOW.indexOf(status) + 1] ?? null;
  }

  minutesAgo(date: Date): number { return Math.max(1, Math.floor((Date.now() - date.getTime()) / 60000)); }

  handleSearchKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') { event.preventDefault(); this.search.move(1); }
    if (event.key === 'ArrowUp') { event.preventDefault(); this.search.move(-1); }
    if (event.key === 'Escape') this.searchOpen = false;
    if (event.key === 'Enter') {
      const product = this.search.results()[this.search.activeIndex()];
      if (product) this.chooseProduct(product);
    }
  }

  chooseProduct(product: Product): void { this.search.choose(product); this.searchOpen = false; }
  trackOrder(_: number, order: { id: string }): string { return order.id; }
  trackProduct(_: number, product: Product): number { return product.id; }
}

