import { computed, DestroyRef, effect, inject, Injectable, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, concatMap, defer, EMPTY, finalize, from, retry, Subject, takeUntil, throwError, timeout, timer } from 'rxjs';
import { ConnectivityService } from './connectivity.service';
import { INITIAL_ORDERS } from './mock-data';
import { KitchenStation, OfflineSyncState, Order, OrderChannel, OrderMutationState, OrderStatus, PendingOperation, Priority, Product, STATUS_FLOW } from './models';
import { MockBackendService } from './mock-backend.service';
import { LiveOrderEventsService } from './live-order-events.service';
import { LiveOrderEvent } from './models';
import { priorityFromCreatedAt } from './order-priority';

@Injectable({ providedIn: 'root' })
export class OrderStore {
  private manualOrderSequence = 0;
  private readonly backend = inject(MockBackendService);
  private readonly liveEvents = inject(LiveOrderEventsService);
  private readonly destroyRef = inject(DestroyRef);
  readonly connectivity = inject(ConnectivityService);
  private readonly entities = signal<Record<string, Order>>(Object.fromEntries(INITIAL_ORDERS.map(order => [order.id, { ...order, priority: priorityFromCreatedAt(order.createdAt) }])));
  private readonly orderIds = signal(INITIAL_ORDERS.map(order => order.id));
  private readonly activeAiRequests = new Map<string, { requestId: string; cancel$: Subject<void> }>();
  private readonly operationQueue = signal<PendingOperation[]>(this.restoreQueue());
  private readonly mutations = signal<Record<string, OrderMutationState>>({});
  private readonly offlineSyncState = signal<OfflineSyncState>({ status: 'idle', total: 0, completed: 0 });

  readonly selectedStatus = signal<OrderStatus | 'All'>('All');
  readonly selectedChannel = signal<OrderChannel | 'All'>('All');
  readonly selectedPriority = signal<Priority | 'All'>('All');
  readonly orderQuery = signal('');
  readonly selectedOrderId = signal<string | null>(null);
  readonly initialLoading = signal(true);
  readonly kitchenLoad = signal(78);
  readonly stations = signal<KitchenStation[]>([
    { name: 'Grill', load: 92, active: 14, capacity: 16 },
    { name: 'Fryer', load: 74, active: 9, capacity: 12 },
    { name: 'Assembly', load: 63, active: 7, capacity: 12 },
  ]);
  readonly lastUpdated = signal(new Date());
  readonly pendingCount = computed(() => this.operationQueue().length);
  readonly offlineSync = this.offlineSyncState.asReadonly();
  readonly orders = computed(() => this.orderIds().map(id => this.entities()[id]));
  readonly visibleOrders = computed(() => {
    const status = this.selectedStatus();
    const channel = this.selectedChannel();
    const priority = this.selectedPriority();
    const orderQuery = this.orderQuery().trim().replace(/^#/, '').toLocaleLowerCase();
    return this.orders().filter(order =>
      (status === 'All' || order.status === status) &&
      (channel === 'All' || order.channel === channel) &&
      (priority === 'All' || order.priority === priority) &&
      (!orderQuery || order.id.toLocaleLowerCase().includes(orderQuery))
    );
  });
  readonly counts = computed(() => Object.fromEntries(STATUS_FLOW.map(status => [status, this.orders().filter(order => order.status === status).length])) as Record<OrderStatus, number>);
  readonly selectedOrder = computed(() => this.selectedOrderId() ? this.entities()[this.selectedOrderId()!] : null);

  constructor() {
    this.restoreQueuedMutations();
    effect(() => {
      localStorage?.setItem('sahm-pending-operations', JSON.stringify(this.operationQueue()));
      if (this.connectivity.online() && this.operationQueue().length && this.offlineSyncState().status === 'idle') this.flushQueue();
    });
    this.liveEvents.stream(() => this.orders()).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe(event => this.ingestLiveEvent(event));
    timer(650).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.initialLoading.set(false));
    timer(0, 30000).pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.refreshTimeBasedPriorities());
    this.startLiveSimulation();
  }

  setFilter(status: OrderStatus | 'All'): void { this.selectedStatus.set(status); }
  clearAdvancedFilters(): void { this.selectedChannel.set('All'); this.selectedPriority.set('All'); }
  selectOrder(id: string | null): void { this.selectedOrderId.set(id); }

  createOrder(customer: string, channel: OrderChannel, lines: { product: Product; quantity: number }[]): Order {
    const items = lines.map(line => ({ name: line.product.name, quantity: line.quantity, price: line.product.price }));
    const order: Order = {
      id: `M${Date.now().toString(36)}${++this.manualOrderSequence}`,
      customer: customer.trim(), channel, status: 'Received', priority: 'normal', createdAt: new Date(),
      promisedMinutes: channel === 'Delivery' ? 35 : 25, items,
      total: items.reduce((sum, item) => sum + item.price * item.quantity, 0),
      ai: { status: 'idle', content: '', attempts: 0 }, version: 1,
    };
    this.entities.update(entities => ({ ...entities, [order.id]: order }));
    this.orderIds.update(ids => [order.id, ...ids]);
    this.lastUpdated.set(new Date());
    return order;
  }

  ingestLiveEvent(event: LiveOrderEvent): void {
    if (event.type === 'order.created') {
      if (this.entities()[event.order.id]) return;
      const order = { ...event.order, priority: priorityFromCreatedAt(event.order.createdAt) };
      this.entities.update(entities => ({ ...entities, [order.id]: order }));
      this.orderIds.update(ids => [event.order.id, ...ids].slice(0, 40));
      this.lastUpdated.set(new Date());
      return;
    }

    const current = this.entities()[event.orderId];
    if (!current || event.version <= current.version) return;
    this.clearMutation(event.orderId);
    this.patchOrder(event.orderId, { ...event.changes, version: event.version });
  }

  mutationFor(orderId: string): OrderMutationState | null {
    return this.mutations()[orderId] ?? null;
  }

  advanceStatus(orderId: string): void {
    const current = this.entities()[orderId];
    const activeMutation = this.mutations()[orderId];
    if (!current || activeMutation?.status === 'pending' || activeMutation?.status === 'queued') return;
    const next = STATUS_FLOW[STATUS_FLOW.indexOf(current.status) + 1];
    if (!next) return;
    const operationId = `${orderId}-${next}-${Date.now()}`;
    const mutation: OrderMutationState = {
      status: this.connectivity.online() ? 'pending' : 'queued',
      operationId,
      previousStatus: current.status,
      targetStatus: next,
      baseVersion: current.version,
      origin: this.connectivity.online() ? 'online' : 'offline',
    };
    this.setMutation(orderId, mutation);
    this.patchOrder(orderId, { status: next, version: current.version + 1 });
    if (!this.connectivity.online()) {
      if (!this.operationQueue().some(op => op.orderId === orderId && op.targetStatus === next)) {
        this.operationQueue.update(queue => [...queue, {
          operationId, orderId, targetStatus: next, previousStatus: current.status,
          baseVersion: current.version, createdAt: Date.now(), attempts: 0,
        }]);
      }
      return;
    }
    this.sendStatusUpdate(orderId, mutation);
  }

  retryStatusUpdate(orderId: string): void {
    const failed = this.mutations()[orderId];
    const current = this.entities()[orderId];
    if (!failed || failed.status !== 'failed') return;
    if (failed.origin === 'offline') {
      this.retryOfflineSync();
      return;
    }
    if (!current || current.status !== failed.previousStatus) return;
    const mutation: OrderMutationState = {
      ...failed,
      status: 'pending',
      baseVersion: current.version,
      error: undefined,
    };
    this.setMutation(orderId, mutation);
    this.patchOrder(orderId, { status: mutation.targetStatus, version: current.version + 1 });
    this.sendStatusUpdate(orderId, mutation);
  }

  retryOfflineSync(): void {
    if (!this.connectivity.online() || !this.operationQueue().length || this.offlineSyncState().status === 'syncing') return;
    this.operationQueue().forEach(operation => {
      const mutation = this.mutations()[operation.orderId];
      if (mutation?.operationId === operation.operationId) {
        this.setMutation(operation.orderId, { ...mutation, status: 'queued', error: undefined });
      }
    });
    this.offlineSyncState.set({ status: 'idle', total: 0, completed: 0 });
    this.flushQueue();
  }

  requestRecommendation(orderId: string): void {
    const order = this.entities()[orderId];
    if (!order) return;
    this.stopAiRequest(orderId);
    const requestId = `${orderId}-${Date.now()}-${Math.random()}`;
    const cancel$ = new Subject<void>();
    this.activeAiRequests.set(orderId, { requestId, cancel$ });
    let attempts = order.ai.attempts;

    defer(() => {
      attempts++;
      if (this.isCurrentAiRequest(orderId, requestId)) {
        this.patchOrder(orderId, { ai: { status: 'loading', content: '', attempts } });
      }
      return this.backend.streamRecommendation(orderId, attempts);
    }).pipe(
      timeout({
        first: 2500,
        each: 1500,
        with: () => throwError(() => new Error('Assistant response timed out')),
      }),
      retry({ count: 2, delay: (_error, retryCount) => timer(300 * 2 ** (retryCount - 1)) }),
      takeUntil(cancel$),
      takeUntilDestroyed(this.destroyRef),
      catchError(error => {
        if (this.isCurrentAiRequest(orderId, requestId)) {
          this.patchOrder(orderId, { ai: { status: 'error', content: error.message, attempts } });
        }
        return EMPTY;
      }),
      finalize(() => {
        if (this.isCurrentAiRequest(orderId, requestId)) this.activeAiRequests.delete(orderId);
      }),
    ).subscribe(update => {
      if (!this.isCurrentAiRequest(orderId, requestId)) return;
      this.patchOrder(orderId, { ai: { ...this.entities()[orderId].ai, ...update, attempts } });
    });
  }

  cancelRecommendation(orderId: string): void {
    const order = this.entities()[orderId];
    if (!order) return;
    this.stopAiRequest(orderId);
    this.patchOrder(orderId, { ai: { ...order.ai, status: 'cancelled' } });
  }

  private isCurrentAiRequest(orderId: string, requestId: string): boolean {
    return this.activeAiRequests.get(orderId)?.requestId === requestId;
  }

  private stopAiRequest(orderId: string): void {
    const active = this.activeAiRequests.get(orderId);
    if (!active) return;
    active.cancel$.next();
    active.cancel$.complete();
    this.activeAiRequests.delete(orderId);
  }

  private patchOrder(id: string, changes: Partial<Order>): void {
    this.entities.update(entities => ({ ...entities, [id]: { ...entities[id], ...changes } }));
    this.lastUpdated.set(new Date());
  }

  private sendStatusUpdate(orderId: string, mutation: OrderMutationState): void {
    this.backend.updateStatus(orderId, mutation.targetStatus, mutation.operationId).pipe(
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: () => {
        if (this.mutations()[orderId]?.operationId === mutation.operationId) this.clearMutation(orderId);
      },
      error: error => {
        const active = this.mutations()[orderId];
        if (!active || active.operationId !== mutation.operationId) return;
        const current = this.entities()[orderId];
        if (current?.status === active.targetStatus && current.version === active.baseVersion + 1) {
          this.patchOrder(orderId, { status: active.previousStatus, version: active.baseVersion });
        }
        this.setMutation(orderId, { ...active, status: 'failed', error: error?.message ?? 'Status update failed' });
      },
    });
  }

  private setMutation(orderId: string, mutation: OrderMutationState): void {
    this.mutations.update(mutations => ({ ...mutations, [orderId]: mutation }));
  }

  private clearMutation(orderId: string): void {
    this.mutations.update(mutations => {
      if (!mutations[orderId]) return mutations;
      const remaining = { ...mutations };
      delete remaining[orderId];
      return remaining;
    });
  }

  private flushQueue(): void {
    const queue = [...this.operationQueue()];
    if (!queue.length || !this.connectivity.online() || this.offlineSyncState().status !== 'idle') return;
    this.offlineSyncState.set({ status: 'syncing', total: queue.length, completed: 0 });

    from(queue).pipe(
      concatMap(operation => defer(() => {
        if (!this.connectivity.online()) return throwError(() => new Error('Connection lost during synchronization'));
        this.offlineSyncState.update(state => ({ ...state, currentOrderId: operation.orderId }));
        const mutation = this.mutations()[operation.orderId];
        if (mutation?.operationId === operation.operationId) {
          this.setMutation(operation.orderId, { ...mutation, status: 'pending', error: undefined });
        }
        return this.backend.syncOperation(operation).pipe(
          retry({ count: 3, delay: (_error, retryCount) => timer(250 * 2 ** (retryCount - 1)) }),
        );
      }).pipe(
        catchError(error => throwError(() => ({ operation, error }))),
      )),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: operation => {
        this.operationQueue.update(items => items.filter(item => item.operationId !== operation.operationId));
        if (this.mutations()[operation.orderId]?.operationId === operation.operationId) this.clearMutation(operation.orderId);
        this.offlineSyncState.update(state => ({ ...state, completed: state.completed + 1 }));
      },
      error: failure => {
        const operation = failure.operation as PendingOperation;
        const message = failure.error?.message ?? 'Offline synchronization failed';
        this.operationQueue.update(items => items.map(item => item.operationId === operation.operationId
          ? { ...item, attempts: item.attempts + 4 }
          : item));
        const mutation = this.mutations()[operation.orderId];
        if (mutation?.operationId === operation.operationId) {
          this.setMutation(operation.orderId, { ...mutation, status: 'failed', error: message });
        }
        this.offlineSyncState.update(state => ({ ...state, status: 'failed', currentOrderId: operation.orderId, error: message }));
      },
      complete: () => this.offlineSyncState.set({ status: 'idle', total: 0, completed: 0 }),
    });
  }

  private restoreQueue(): PendingOperation[] {
    try { return JSON.parse(localStorage?.getItem('sahm-pending-operations') ?? '[]'); }
    catch { return []; }
  }

  private restoreQueuedMutations(): void {
    this.operationQueue().forEach(operation => {
      const order = this.entities()[operation.orderId];
      if (!order) return;
      const targetIndex = STATUS_FLOW.indexOf(operation.targetStatus);
      const previousStatus = operation.previousStatus ?? STATUS_FLOW[Math.max(0, targetIndex - 1)];
      const baseVersion = operation.baseVersion ?? order.version;
      if (STATUS_FLOW.indexOf(order.status) < targetIndex) {
        this.entities.update(entities => ({ ...entities, [order.id]: { ...order, status: operation.targetStatus, version: baseVersion + 1 } }));
      }
      this.setMutation(order.id, {
        status: 'queued', operationId: operation.operationId, previousStatus,
        targetStatus: operation.targetStatus, baseVersion, origin: 'offline',
      });
    });
  }

  private refreshTimeBasedPriorities(): void {
    const now = Date.now();
    let changed = false;
    const updated = Object.fromEntries(Object.entries(this.entities()).map(([id, order]) => {
      const priority = priorityFromCreatedAt(order.createdAt, now);
      if (priority !== order.priority) changed = true;
      return [id, priority === order.priority ? order : { ...order, priority }];
    })) as Record<string, Order>;
    if (changed) {
      this.entities.set(updated);
      this.lastUpdated.set(new Date());
    }
  }

  private startLiveSimulation(): void {
    if (typeof window === 'undefined') return;
    window.setInterval(() => {
      const delta = Math.round(Math.random() * 12 - 6);
      const load = Math.max(42, Math.min(97, this.kitchenLoad() + delta));
      this.kitchenLoad.set(load);
      this.stations.update(stations => stations.map(station => ({ ...station, load: Math.max(30, Math.min(98, station.load + Math.round(Math.random() * 10 - 5))) })));
    }, 7000);
  }
}
