import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { NEVER, Observable, of, Subject, throwError } from 'rxjs';
import { ConnectivityService } from './connectivity.service';
import { LiveOrderEventsService } from './live-order-events.service';
import { MockBackendService } from './mock-backend.service';
import { PendingOperation } from './models';
import { PRODUCTS } from './mock-data';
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

  it('creates a typed order from cart lines and places it first', () => {
    const startingCount = store.orders().length;
    const order = store.createOrder('New Customer', 'Online', [{ product: PRODUCTS[1], quantity: 2 }]);

    expect(store.orders().length).toBe(startingCount + 1);
    expect(store.orders()[0]).toBe(order);
    expect(order).toEqual(jasmine.objectContaining({ customer: 'New Customer', channel: 'Online', status: 'Received' }));
    expect(order.total).toBe(PRODUCTS[1].price * 2);
  });

  it('combines channel and priority filters with the status selector', () => {
    store.selectedChannel.set('Delivery');
    store.selectedPriority.set('urgent');
    expect(store.visibleOrders().length).toBeGreaterThan(0);
    expect(store.visibleOrders().every(order => order.channel === 'Delivery' && order.priority === 'urgent')).toBeTrue();
    store.clearAdvancedFilters();
    expect(store.selectedChannel()).toBe('All');
    expect(store.selectedPriority()).toBe('All');
  });

  it('filters orders by ID with or without a leading hash', () => {
    store.orderQuery.set('#1049');
    expect(store.visibleOrders().map(order => order.id)).toEqual(['1049']);

    store.orderQuery.set('105');
    expect(store.visibleOrders().length).toBeGreaterThan(1);
    expect(store.visibleOrders().every(order => order.id.includes('105'))).toBeTrue();

    store.orderQuery.set('missing-order');
    expect(store.visibleOrders()).toEqual([]);
  });

  it('locks an order while its status update is pending', () => {
    const response = new Subject<{ orderId: string; status: 'Preparing'; operationId: string }>();
    backend.updateStatus.and.returnValue(response);

    store.advanceStatus('1049');
    store.advanceStatus('1049');

    expect(backend.updateStatus).toHaveBeenCalledTimes(1);
    expect(store.mutationFor('1049')?.status).toBe('pending');
    response.next({ orderId: '1049', status: 'Preparing', operationId: 'ack' });
    response.complete();
    expect(store.mutationFor('1049')).toBeNull();
  });

  it('rolls back a failed optimistic update and succeeds on retry', () => {
    backend.updateStatus.and.returnValues(
      throwError(() => new Error('network unavailable')),
      of({ orderId: '1049', status: 'Preparing', operationId: 'retry' }),
    );

    store.advanceStatus('1049');
    expect(store.orders().find(order => order.id === '1049')!.status).toBe('Received');
    expect(store.mutationFor('1049')).toEqual(jasmine.objectContaining({ status: 'failed', error: 'network unavailable' }));

    store.retryStatusUpdate('1049');
    expect(store.orders().find(order => order.id === '1049')!.status).toBe('Preparing');
    expect(store.mutationFor('1049')).toBeNull();
    expect(backend.updateStatus).toHaveBeenCalledTimes(2);
  });

  it('does not let a stale failed request roll back a newer live event', () => {
    const response = new Subject<{ orderId: string; status: 'Preparing'; operationId: string }>();
    backend.updateStatus.and.returnValue(response);
    store.advanceStatus('1049');

    store.ingestLiveEvent({ type: 'order.updated', orderId: '1049', changes: { status: 'Ready' }, version: 3 });
    response.error(new Error('late failure'));

    expect(store.orders().find(order => order.id === '1049')!.status).toBe('Ready');
    expect(store.mutationFor('1049')).toBeNull();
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

  it('synchronizes queued operations sequentially', fakeAsync(() => {
    const first = new Subject<PendingOperation>();
    const second = new Subject<PendingOperation>();
    backend.syncOperation.and.returnValues(first, second);
    store.connectivity.simulate(false);
    store.advanceStatus('1049');
    store.advanceStatus('1053');

    store.connectivity.simulate(true);
    TestBed.flushEffects();
    expect(backend.syncOperation).toHaveBeenCalledTimes(1);
    expect(store.offlineSync()).toEqual(jasmine.objectContaining({ status: 'syncing', total: 2, completed: 0 }));

    first.next(backend.syncOperation.calls.argsFor(0)[0]);
    first.complete();
    tick();
    expect(backend.syncOperation).toHaveBeenCalledTimes(2);
    expect(store.offlineSync().completed).toBe(1);

    second.next(backend.syncOperation.calls.argsFor(1)[0]);
    second.complete();
    tick();
    expect(store.pendingCount()).toBe(0);
    expect(store.offlineSync().status).toBe('idle');
  }));

  it('stops after bounded exponential retries and supports manual recovery', fakeAsync(() => {
    let attempts = 0;
    backend.syncOperation.and.returnValue(new Observable<PendingOperation>(subscriber => {
      attempts++;
      subscriber.error(new Error('still offline'));
    }));
    store.connectivity.simulate(false);
    store.advanceStatus('1049');
    store.connectivity.simulate(true);
    TestBed.flushEffects();

    tick(1750);
    expect(attempts).toBe(4);
    expect(store.pendingCount()).toBe(1);
    expect(store.offlineSync()).toEqual(jasmine.objectContaining({ status: 'failed', error: 'still offline' }));
    expect(store.mutationFor('1049')?.status).toBe('failed');

    backend.syncOperation.and.callFake(operation => of(operation));
    store.retryOfflineSync();
    tick();
    expect(store.pendingCount()).toBe(0);
    expect(store.offlineSync().status).toBe('idle');
  }));

  it('moves AI through streaming success', () => {
    backend.streamRecommendation.and.returnValue(of(
      { status: 'streaming' as const, content: 'Add a drink' },
      { status: 'success' as const, content: 'Add a drink to this meal', kind: 'upsell' as const },
    ));
    store.requestRecommendation('1050');
    expect(store.orders().find(order => order.id === '1050')!.ai.status).toBe('success');
  });

  it('retries transient AI failures with backoff', fakeAsync(() => {
    let calls = 0;
    backend.streamRecommendation.and.callFake(() => {
      calls++;
      return calls < 3
        ? throwError(() => new Error('temporary AI failure'))
        : of({ status: 'success' as const, content: 'Recovered recommendation', kind: 'risk' as const });
    });

    store.requestRecommendation('1052');
    tick(900);

    const ai = store.orders().find(order => order.id === '1052')!.ai;
    expect(calls).toBe(3);
    expect(ai).toEqual(jasmine.objectContaining({ status: 'success', content: 'Recovered recommendation', attempts: 3 }));
  }));

  it('cancels an active AI stream and ignores later chunks', () => {
    const response = new Subject<{ status: 'streaming' | 'success'; content: string }>();
    backend.streamRecommendation.and.returnValue(response);
    store.requestRecommendation('1050');
    store.cancelRecommendation('1050');
    response.next({ status: 'success', content: 'stale recommendation' });

    const ai = store.orders().find(order => order.id === '1050')!.ai;
    expect(ai.status).toBe('cancelled');
    expect(ai.content).not.toBe('stale recommendation');
  });

  it('replaces an active AI request without allowing the old request to win', () => {
    const first = new Subject<{ status: 'success'; content: string }>();
    const second = new Subject<{ status: 'success'; content: string }>();
    backend.streamRecommendation.and.returnValues(first, second);

    store.requestRecommendation('1050');
    store.requestRecommendation('1050');
    first.next({ status: 'success', content: 'old response' });
    second.next({ status: 'success', content: 'new response' });
    second.complete();

    expect(store.orders().find(order => order.id === '1050')!.ai.content).toBe('new response');
  });

  it('times out silent AI requests after bounded retries', fakeAsync(() => {
    backend.streamRecommendation.and.returnValue(NEVER);
    store.requestRecommendation('1052');
    tick(8500);

    expect(backend.streamRecommendation).toHaveBeenCalledTimes(3);
    expect(store.orders().find(order => order.id === '1052')!.ai).toEqual(jasmine.objectContaining({
      status: 'error', content: 'Assistant response timed out', attempts: 3,
    }));
  }));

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
