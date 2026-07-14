import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NEVER, of, throwError } from 'rxjs';
import { ConnectivityService } from './connectivity.service';
import { LiveOrderEventsService } from './live-order-events.service';
import { MockBackendService } from './mock-backend.service';
import { OrderStore } from './order.store';

describe('OrderStore', () => {
  const backend = jasmine.createSpyObj<MockBackendService>('MockBackendService', ['updateStatus', 'syncOperation', 'streamRecommendation']);
  const liveEvents = jasmine.createSpyObj<LiveOrderEventsService>('LiveOrderEventsService', ['stream']);
  let store: OrderStore;

  beforeEach(() => {
    localStorage.clear();
    backend.updateStatus.calls.reset();
    backend.syncOperation.calls.reset();
    backend.streamRecommendation.calls.reset();
    backend.updateStatus.and.returnValue(of({ orderId: '1049', status: 'Preparing', operationId: 'test' }));
    backend.syncOperation.and.callFake(operation => of(operation));
    liveEvents.stream.and.returnValue(NEVER);
    TestBed.configureTestingModule({ providers: [
      { provide: MockBackendService, useValue: backend },
      { provide: LiveOrderEventsService, useValue: liveEvents },
    ] });
    store = TestBed.inject(OrderStore);
  });

  it('optimistically advances status and sends a deduplicated command', () => {
    const order = store.orders().find(item => item.id === '1049')!;
    expect(order.status).toBe('Received');
    store.advanceStatus(order.id);
    expect(store.orders().find(item => item.id === order.id)!.status).toBe('Preparing');
    expect(backend.updateStatus).toHaveBeenCalledTimes(1);
  });

  it('queues offline actions and synchronizes on reconnect', fakeAsync(() => {
    store.connectivity.simulate(false);
    store.advanceStatus('1049');
    expect(store.pendingCount()).toBe(1);
    store.connectivity.simulate(true);
    TestBed.flushEffects();
    tick();
    expect(backend.syncOperation).toHaveBeenCalled();
    expect(store.pendingCount()).toBe(0);
  }));

  it('moves AI through streaming success and exposes errors for retry', () => {
    backend.streamRecommendation.and.returnValue(of(
      { status: 'streaming' as const, content: 'Add a drink' },
      { status: 'success' as const, content: 'Add a drink to this meal', kind: 'upsell' as const },
    ));
    store.requestRecommendation('1050');
    expect(store.orders().find(order => order.id === '1050')!.ai.status).toBe('success');

    backend.streamRecommendation.and.returnValue(throwError(() => new Error('timeout')));
    store.requestRecommendation('1052');
    expect(store.orders().find(order => order.id === '1052')!.ai).toEqual(jasmine.objectContaining({ status: 'error', content: 'timeout' }));
  });

  it('ingests new live orders once and applies only newer status events', () => {
    const incoming = {
      ...store.orders()[0],
      id: '2001',
      customer: 'Live Customer',
      status: 'Received' as const,
      version: 1,
    };
    const startingCount = store.orders().length;

    store.ingestLiveEvent({ type: 'order.created', order: incoming });
    store.ingestLiveEvent({ type: 'order.created', order: incoming });
    expect(store.orders().length).toBe(startingCount + 1);
    expect(store.orders()[0].id).toBe('2001');

    store.ingestLiveEvent({ type: 'order.updated', orderId: '2001', changes: { status: 'Preparing' }, version: 2 });
    store.ingestLiveEvent({ type: 'order.updated', orderId: '2001', changes: { status: 'Received' }, version: 1 });
    expect(store.orders()[0].status).toBe('Preparing');
    expect(store.orders()[0].version).toBe(2);
  });
});
