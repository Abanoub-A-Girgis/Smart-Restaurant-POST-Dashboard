import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { Product } from '../../../core/models';
import { SearchStore } from '../../../core/search.store';

@Component({
  selector: 'app-product-search',
  standalone: true,
  imports: [CurrencyPipe],
  templateUrl: './product-search.component.html',
  host: { class: 'tools' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProductSearchComponent {
  readonly search = inject(SearchStore);
  readonly categories: (Product['category'] | 'All')[] = ['All', 'Meals', 'Sides', 'Drinks', 'Desserts'];
  searchOpen = false;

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
    this.searchOpen = false;
  }
}
