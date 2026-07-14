import { TestBed } from '@angular/core/testing';
import { PRODUCTS } from '../../core/mock-data';
import { OrderDraftStore } from './order-draft.store';

describe('OrderDraftStore', () => {
  it('builds a cart, merges duplicate products, and calculates totals', () => {
    const draft = TestBed.inject(OrderDraftStore);
    const product = PRODUCTS.find(item => item.available)!;
    draft.reset();

    draft.add(product);
    draft.add(product);
    expect(draft.lines()).toEqual([{ product, quantity: 2 }]);
    expect(draft.itemCount()).toBe(2);
    expect(draft.total()).toBe(product.price * 2);

    draft.changeQuantity(product.id, -2);
    expect(draft.lines()).toEqual([]);
  });
});
