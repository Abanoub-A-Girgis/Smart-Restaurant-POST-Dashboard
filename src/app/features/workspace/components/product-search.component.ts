import { ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, ViewChild } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Product } from '../../../core/models';
import { SearchStore } from '../../../core/search.store';
import { ToastService } from '../../../core/toast.service';
import { OrderDraftStore } from '../order-draft.store';
import { OrderFiltersComponent } from './order-filters.component';

@Component({
  selector: 'app-product-search',
  standalone: true,
  imports: [CurrencyPipe, OrderFiltersComponent],
  templateUrl: './product-search.component.html',
  host: { class: 'tools' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductSearchComponent {
  @ViewChild('query') queryInput?: ElementRef<HTMLInputElement>;
  readonly search = inject(SearchStore);
  readonly draft = inject(OrderDraftStore);
  private readonly toasts = inject(ToastService);
  readonly categories: (Product['category'] | 'All')[] = ['All', 'Meals', 'Sides', 'Drinks', 'Desserts'];
  searchOpen = false;

  @HostListener('document:keydown', ['$event'])
  openShortcut(event: KeyboardEvent): void {
    if (event.key.toLowerCase() !== 'k' || (!event.metaKey && !event.ctrlKey)) return;
    event.preventDefault();
    this.searchOpen = true;
    window.setTimeout(() => this.queryInput?.nativeElement.focus());
  }

  handleKey(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown') { event.preventDefault(); this.search.move(1); }
    if (event.key === 'ArrowUp') { event.preventDefault(); this.search.move(-1); }
    if (event.key === 'Escape') this.searchOpen = false;
    if (event.key === 'Enter') {
      const product = this.search.results()[this.search.activeIndex()];
      if (product) this.choose(product);
    }
  }

  choose(product: Product): void {
    this.search.choose(product);
    if (!product.available) { this.toasts.show(`${product.name} is currently unavailable.`, 'error'); return; }
    this.draft.add(product);
    this.draft.show();
    this.toasts.show(`${product.name} added to the new order.`, 'success');
    this.searchOpen = false;
  }
}
