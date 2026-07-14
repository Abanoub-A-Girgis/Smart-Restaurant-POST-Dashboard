import { computed, Injectable, signal } from '@angular/core';
import { Subject } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { PRODUCTS } from './mock-data';
import { Product } from './models';

@Injectable({ providedIn: 'root' })
export class SearchStore {
  private readonly queryInput = new Subject<string>();
  readonly query = signal('');
  readonly category = signal<Product['category'] | 'All'>('All');
  readonly activeIndex = signal(0);
  readonly recent = signal<string[]>(this.restoreRecent());
  readonly products = PRODUCTS;
  readonly results = computed(() => {
    const query = this.query().trim().toLocaleLowerCase();
    const category = this.category();
    return this.products.filter(product =>
      (category === 'All' || product.category === category) &&
      (!query || product.name.toLocaleLowerCase().includes(query))
    ).slice(0, 7);
  });

  constructor() {
    this.queryInput.pipe(debounceTime(180), distinctUntilChanged()).subscribe(query => {
      this.query.set(query);
      this.activeIndex.set(0);
    });
  }

  input(value: string): void { this.queryInput.next(value); }
  setCategory(category: Product['category'] | 'All'): void { this.category.set(category); this.activeIndex.set(0); }
  move(delta: number): void {
    const count = this.results().length;
    if (count) this.activeIndex.set((this.activeIndex() + delta + count) % count);
  }
  choose(product: Product): void {
    this.recent.update(items => [product.name, ...items.filter(item => item !== product.name)].slice(0, 4));
    localStorage?.setItem('sahm-recent-searches', JSON.stringify(this.recent()));
  }
  highlight(name: string): string {
    const query = this.query().trim();
    if (!query) return name;
    return name.replace(new RegExp(`(${this.escape(query)})`, 'ig'), '<mark>$1</mark>');
  }
  private escape(value: string): string { return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
  private restoreRecent(): string[] {
    try { return JSON.parse(localStorage?.getItem('sahm-recent-searches') ?? '[]'); }
    catch { return []; }
  }
}
