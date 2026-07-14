import { ChangeDetectionStrategy, Component, HostListener, inject } from '@angular/core';
import { CurrencyPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PRODUCTS } from '../../../core/mock-data';
import { OrderChannel } from '../../../core/models';
import { OrderStore } from '../../../core/order.store';
import { ToastService } from '../../../core/toast.service';
import { OrderDraftStore } from '../order-draft.store';

@Component({
  selector: 'app-new-order-dialog', standalone: true, imports: [CurrencyPipe, FormsModule],
  templateUrl: './new-order-dialog.component.html', changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewOrderDialogComponent {
  readonly draft = inject(OrderDraftStore);
  readonly suggestions = PRODUCTS.filter(product => product.available).slice(0, 6);
  readonly channels: OrderChannel[] = ['Walk-in', 'Delivery', 'Online'];
  private readonly orders = inject(OrderStore);
  private readonly toasts = inject(ToastService);

  @HostListener('document:keydown.escape') close(): void { this.draft.close(); }

  placeOrder(): void {
    if (!this.draft.customer().trim()) { this.toasts.show('Add a customer name before placing the order.', 'error'); return; }
    if (!this.draft.lines().length) { this.toasts.show('Add at least one menu item.', 'error'); return; }
    const order = this.orders.createOrder(this.draft.customer(), this.draft.channel(), this.draft.lines());
    this.draft.close(); this.draft.reset();
    this.orders.selectOrder(order.id);
    this.toasts.show(`Order #${order.id} was created.`, 'success');
  }
}
