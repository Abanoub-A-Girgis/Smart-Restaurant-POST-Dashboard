import { computed, Injectable, signal } from '@angular/core';
import { OrderChannel, Product } from '../../core/models';

export interface DraftLine { product: Product; quantity: number; }

@Injectable({ providedIn: 'root' })
export class OrderDraftStore {
  readonly open = signal(false);
  readonly customer = signal('');
  readonly channel = signal<OrderChannel>('Walk-in');
  readonly lines = signal<DraftLine[]>([]);
  readonly itemCount = computed(() => this.lines().reduce((sum, line) => sum + line.quantity, 0));
  readonly total = computed(() => this.lines().reduce((sum, line) => sum + line.product.price * line.quantity, 0));

  startFresh(): void { this.reset(); this.open.set(true); }
  show(): void { this.open.set(true); }
  close(): void { this.open.set(false); }
  reset(): void { this.customer.set(''); this.channel.set('Walk-in'); this.lines.set([]); }

  add(product: Product): void {
    if (!product.available) return;
    this.lines.update(lines => {
      const existing = lines.find(line => line.product.id === product.id);
      return existing
        ? lines.map(line => line.product.id === product.id ? { ...line, quantity: line.quantity + 1 } : line)
        : [...lines, { product, quantity: 1 }];
    });
  }

  changeQuantity(productId: number, delta: number): void {
    this.lines.update(lines => lines
      .map(line => line.product.id === productId ? { ...line, quantity: line.quantity + delta } : line)
      .filter(line => line.quantity > 0));
  }
}
