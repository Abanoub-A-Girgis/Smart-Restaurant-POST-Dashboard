import { ChangeDetectionStrategy, Component, ElementRef, HostListener, inject, ViewChild } from '@angular/core';
import { OrderStore } from '../../../core/order.store';
import { OrderFiltersComponent } from './order-filters.component';

@Component({
  selector: 'app-order-search',
  standalone: true,
  imports: [OrderFiltersComponent],
  templateUrl: './order-search.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'tools' },
})
export class OrderSearchComponent {
  readonly store = inject(OrderStore);
  @ViewChild('query') private queryInput?: ElementRef<HTMLInputElement>;

  @HostListener('document:keydown', ['$event'])
  focusShortcut(event: KeyboardEvent): void {
    if ((event.metaKey || event.ctrlKey) && event.key.toLocaleLowerCase() === 'k') {
      event.preventDefault();
      this.queryInput?.nativeElement.focus();
    }
  }
}
