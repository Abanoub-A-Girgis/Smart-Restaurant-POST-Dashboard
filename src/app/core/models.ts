export type OrderChannel = 'Walk-in' | 'Delivery' | 'Online';
export type OrderStatus = 'Received' | 'Preparing' | 'Ready' | 'Delivered' | 'Completed';
export type Priority = 'normal' | 'high' | 'urgent';
export type AiStatus = 'idle' | 'loading' | 'streaming' | 'success' | 'error' | 'cancelled';

export interface OrderItem {
  name: string;
  quantity: number;
  price: number;
}

export interface AiRecommendation {
  status: AiStatus;
  content: string;
  kind?: 'upsell' | 'allergy' | 'risk' | 'kitchen';
  attempts: number;
}

export interface Order {
  id: string;
  customer: string;
  channel: OrderChannel;
  status: OrderStatus;
  priority: Priority;
  createdAt: Date;
  promisedMinutes: number;
  items: OrderItem[];
  total: number;
  ai: AiRecommendation;
  version: number;
}

export interface KitchenStation {
  name: string;
  load: number;
  active: number;
  capacity: number;
}

export interface Product {
  id: number;
  name: string;
  category: 'Meals' | 'Sides' | 'Drinks' | 'Desserts';
  price: number;
  available: boolean;
}

export interface PendingOperation {
  operationId: string;
  orderId: string;
  targetStatus: OrderStatus;
  previousStatus: OrderStatus;
  baseVersion: number;
  createdAt: number;
  attempts: number;
}

export interface OrderMutationState {
  status: 'pending' | 'queued' | 'failed';
  operationId: string;
  previousStatus: OrderStatus;
  targetStatus: OrderStatus;
  baseVersion: number;
  origin: 'online' | 'offline';
  error?: string;
}

export interface OfflineSyncState {
  status: 'idle' | 'syncing' | 'failed';
  total: number;
  completed: number;
  currentOrderId?: string;
  error?: string;
}

export type LiveOrderEvent =
  | { type: 'order.created'; order: Order }
  | { type: 'order.updated'; orderId: string; changes: Partial<Pick<Order, 'status' | 'priority'>>; version: number };

export const STATUS_FLOW: OrderStatus[] = ['Received', 'Preparing', 'Ready', 'Delivered', 'Completed'];
