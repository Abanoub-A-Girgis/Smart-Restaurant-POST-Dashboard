import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, concatMap, EMPTY, finalize, retry, Subject, takeUntil } from 'rxjs';
import { ConnectivityService } from './connectivity.service';
import { INITIAL_ORDERS } from './mock-data';
import { KitchenStation, Order, OrderStatus, PendingOperation, STATUS_FLOW } from './models';
import { MockBackendService } from './mock-backend.service';
import { LiveOrderEventsService } from './live-order-events.service';
import { LiveOrderEvent } from './models';

@Injectable({ providedIn: 'root' })
export class OrderStore {
  private readonly backend = inject(MockBackendService);
  private readonly liveEvents = inject(LiveOrderEventsService);
  private readonly destroyRef = inject(DestroyRef);
  readonly connectivity = inject(ConnectivityService);
  private readonly entities = signal<Record<string, Order>>(Object.fromEntries(INITIAL_ORDERS.map(order => [order.id, order])));
  private readonly orderIds = signal(INITIAL_ORDERS.map(order => order.id));
  private readonly aiCancellation = new Map<string, Subject<void>>();
  private readonly operationQueue = signal<PendingOperation[]>(this.restoreQueue());
  private readonly syncing = signal(false);

  readonly selectedStatus = signal<OrderStatus | 'All'>('All');
  readonly selectedOrderId = signal<string | null>(null);
  readonly kitchenLoad = signal(78);
  readonly stations = signal<KitchenStation[]>([
    { name: 'Grill', load: 92, active: 14, capacity: 16 },
    { name: 'Fryer', load: 74, active: 9, capacity: 12 },
    { name: 'Assembly', load: 63, active: 7, capacity: 12 },
  ]);
  readonly lastUpdated = signal(new Date());
  readonly pendingCount = computed(() => this.operationQueue().length);
  readonly orders = computed(() => this.orderIds().map(id => this.entities()[id]));
  readonly visibleOrders = computed(() => {
    const filter = this.selectedStatus();
    return this.orders().filter(order => filter === 'All' || order.status === filter);
  });
  readonly counts = computed(() => Object.fromEntries(STATUS_FLOW.map(status => [status, this.orders().filter(order => order.status === status).length])) as Record<OrderStatus, number>);
  readonly selectedOrder = computed(() => this.selectedOrderId() ? this.entities()[this.selectedOrderId()!] : null);

  constructor() {
    effect(() => {
      localStorage?.setItem('sahm-pending-operations', JSON.stringify(this.operationQueue()));
      if (this.connectivity.online() && this.operationQueue().length && !this.syncing()) this.flushQueue();
    });
    this.liveEvents.stream(() => this.orders()).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(event => this.ingestLiveEvent(event));
    this.startLiveSimulation();
  }

  setFilter(status: OrderStatus | 'All'): void { this.selectedStatus.set(status); }
  selectOrder(id: string | null): void { this.selectedOrderId.set(id); }

  ingestLiveEvent(event: LiveOrderEvent): void {
    if (event.type === 'order.created') {
      if (this.entities()[event.order.id]) return;
      this.entities.update(entities => ({ ...entities, [event.order.id]: event.order }));
      this.orderIds.update(ids => [event.order.id, ...ids].slice(0, 40));
      this.lastUpdated.set(new Date());
      return;
    }

    const current = this.entities()[event.orderId];
    if (!current || event.version <= current.version) return;
    this.patchOrder(event.orderId, { ...event.changes, version: event.version });
  }

  advanceStatus(orderId: string): void {
    const current = this.entities()[orderId];
    if (!current) return;
    const next = STATUS_FLOW[STATUS_FLOW.indexOf(current.status) + 1];
    if (!next) return;
    const operationId = `${orderId}-${next}-${Date.now()}`;
    this.patchOrder(orderId, { status: next, version: current.version + 1 });
    if (!this.connectivity.online()) {
      if (!this.operationQueue().some(op => op.orderId === orderId && op.targetStatus === next)) {
        this.operationQueue.update(queue => [...queue, { operationId, orderId, targetStatus: next, createdAt: Date.now(), attempts: 0 }]);
      }
      return;
    }
    this.backend.updateStatus(orderId, next, operationId).subscribe();
  }

  requestRecommendation(orderId: string): void {
    const order = this.entities()[orderId];
    if (!order || order.ai.status === 'loading' || order.ai.status === 'streaming') return;
    this.aiCancellation.get(orderId)?.next();
    const cancel$ = new Subject<void>();
    this.aiCancellation.set(orderId, cancel$);
    const attempts = order.ai.attempts + 1;
    this.patchOrder(orderId, { ai: { status: 'loading', content: '', attempts } });
    this.backend.streamRecommendation(orderId, attempts).pipe(
      takeUntil(cancel$),
      catchError(error => {
        this.patchOrder(orderId, { ai: { status: 'error', content: error.message, attempts } });
        return EMPTY;
      }),
      finalize(() => this.aiCancellation.delete(orderId)),
    ).subscribe(update => this.patchOrder(orderId, { ai: { ...this.entities()[orderId].ai, ...update, attempts } }));
  }

  private patchOrder(id: string, changes: Partial<Order>): void {
    this.entities.update(entities => ({ ...entities, [id]: { ...entities[id], ...changes } }));
    this.lastUpdated.set(new Date());
  }

  private flushQueue(): void {
    const queue = [...this.operationQueue()];
    this.syncing.set(true);
    queue.forEach(operation => {
      this.backend.syncOperation(operation).pipe(
        retry({ count: 2, delay: 300 }),
        finalize(() => {
          if (operation === queue[queue.length - 1]) this.syncing.set(false);
        }),
        catchError(() => EMPTY),
      ).subscribe(() => this.operationQueue.update(items => items.filter(item => item.operationId !== operation.operationId)));
    });
  }

  private restoreQueue(): PendingOperation[] {
    try { return JSON.parse(localStorage?.getItem('sahm-pending-operations') ?? '[]'); }
    catch { return []; }
  }

  private startLiveSimulation(): void {
    if (typeof window === 'undefined') return;
    window.setInterval(() => {
      const delta = Math.round(Math.random() * 12 - 6);
      const load = Math.max(42, Math.min(97, this.kitchenLoad() + delta));
      this.kitchenLoad.set(load);
      this.stations.update(stations => stations.map(station => ({ ...station, load: Math.max(30, Math.min(98, station.load + Math.round(Math.random() * 10 - 5))) })));
      this.entities.update(entities => Object.fromEntries(Object.entries(entities).map(([id, order]) => [id, {
        ...order,
        priority: load > 88 && order.status === 'Preparing' ? 'urgent' : order.priority,
      }])));
      this.lastUpdated.set(new Date());
    }, 7000);
  }
}
