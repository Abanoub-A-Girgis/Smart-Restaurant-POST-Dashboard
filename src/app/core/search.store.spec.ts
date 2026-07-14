import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { SearchStore } from './search.store';

describe('SearchStore', () => {
  let store: SearchStore;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({});
    store = TestBed.inject(SearchStore);
  });

  it('debounces queries and filters products by category', fakeAsync(() => {
    store.input('burger');
    tick(100);
    expect(store.query()).toBe('');
    tick(80);
    expect(store.results().length).toBeGreaterThan(0);
    expect(store.results().every(product => product.name.toLowerCase().includes('burger'))).toBeTrue();
    store.setCategory('Drinks');
    expect(store.results()).toEqual([]);
  }));

  it('wraps keyboard navigation and persists recent selections', () => {
    const last = store.results().length - 1;
    store.move(-1);
    expect(store.activeIndex()).toBe(last);
    store.choose(store.results()[0]);
    expect(store.recent()[0]).toBe(store.results()[0].name);
    expect(JSON.parse(localStorage.getItem('sahm-recent-searches')!)).toContain(store.results()[0].name);
  });
});

