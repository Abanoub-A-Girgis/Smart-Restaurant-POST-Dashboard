import { TestBed } from '@angular/core/testing';
import { LiveOrderEventsService } from './live-order-events.service';

describe('LiveOrderEventsService', () => {
  it('generates uniquely identified, valid incoming orders', () => {
    const service = TestBed.inject(LiveOrderEventsService);
    const first = service.createRandomOrder();
    const second = service.createRandomOrder();

    expect(first.type).toBe('order.created');
    expect(second.type).toBe('order.created');
    if (first.type === 'order.created' && second.type === 'order.created') {
      expect(first.order.id).not.toBe(second.order.id);
      expect(first.order.status).toBe('Received');
      expect(first.order.items.length).toBeGreaterThan(0);
      expect(first.order.total).toBeGreaterThan(0);
    }
  });

  it('generates the next versioned status for an active order', () => {
    const service = TestBed.inject(LiveOrderEventsService);
    const created = service.createRandomOrder();
    if (created.type !== 'order.created') return;
    const update = service.createRandomUpdate([created.order]);

    expect(update).toEqual(jasmine.objectContaining({
      type: 'order.updated',
      orderId: created.order.id,
      version: 2,
      changes: { status: 'Preparing' },
    }));
  });
});
