import { Injectable } from '@angular/core';
import { Observable, timer } from 'rxjs';
import { map, share } from 'rxjs/operators';
import { LiveOrderEvent, Order, OrderChannel, OrderStatus, STATUS_FLOW } from './models';

const CUSTOMERS = ['Layla Mostafa', 'Adam Fathy', 'Farah Wael', 'Ziad Tarek', 'Mariam Hany', 'Ali Emad'];
const CHANNELS: OrderChannel[] = ['Walk-in', 'Delivery', 'Online'];
const MENU = [
  { name: 'Smash Burger', price: 18 },
  { name: 'Chicken Bowl', price: 16 },
  { name: 'Halloumi Wrap', price: 13 },
  { name: 'Margherita Pizza', price: 15 },
  { name: 'Loaded Fries', price: 9 },
  { name: 'Iced Tea', price: 4 },
];

@Injectable({ providedIn: 'root' })
export class LiveOrderEventsService {
  private sequence = 1054;

  stream(currentOrders: () => Order[]): Observable<LiveOrderEvent> {
    return timer(3500, 4500).pipe(
      map(() => Math.random() < .55 ? this.createRandomOrder() : this.createRandomUpdate(currentOrders())),
      map(event => event ?? this.createRandomOrder()),
      share(),
    );
  }

  createRandomOrder(): LiveOrderEvent {
    const selected = [...MENU].sort(() => Math.random() - .5).slice(0, 1 + Math.floor(Math.random() * 3));
    const items = selected.map(item => ({ ...item, quantity: 1 + Math.floor(Math.random() * 2) }));
    const order: Order = {
      id: String(this.sequence++),
      customer: this.pick(CUSTOMERS),
      channel: this.pick(CHANNELS),
      status: 'Received',
      priority: Math.random() > .82 ? 'high' : 'normal',
      createdAt: new Date(),
      promisedMinutes: 20 + Math.floor(Math.random() * 16),
      items,
      total: items.reduce((total, item) => total + item.price * item.quantity, 0),
      ai: { status: 'idle', content: '', attempts: 0 },
      version: 1,
    };
    return { type: 'order.created', order };
  }

  createRandomUpdate(orders: Order[]): LiveOrderEvent | null {
    const candidates = orders.filter(order => order.status !== 'Completed');
    if (!candidates.length) return null;
    const order = this.pick(candidates);
    const status = STATUS_FLOW[STATUS_FLOW.indexOf(order.status) + 1] as OrderStatus;
    return { type: 'order.updated', orderId: order.id, changes: { status }, version: order.version + 1 };
  }

  private pick<T>(values: T[]): T { return values[Math.floor(Math.random() * values.length)]; }
}
