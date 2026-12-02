import { TestBed } from '@angular/core/testing';
import { Subject } from 'rxjs';
import { ApiValidationError } from '../../core/api/api-errors';
import {
  QuoteEvent,
  SearchApi,
  SearchEndStatus,
  SearchEndedEvent,
  SearchEvent,
  SearchRequest,
  SearchStartedEvent,
  SupplierFailedEvent,
} from '../../core/api/search.api';
import { SEARCH_ERROR_MESSAGES, SearchStore } from './search.store';

const request: SearchRequest = {
  fromLocation: 'NLRTM',
  toLocation: 'CNSHA',
  fromDate: '2026-12-10',
  toDate: '2026-12-20',
  supplierIds: ['bluewake', 'coralbay', 'stormpetrel'],
};

function started(searchId: string): SearchStartedEvent {
  return {
    type: 'search-started',
    searchId,
    startedAt: '2026-12-02T10:00:00+00:00',
    timeoutMs: 6000,
    suppliers: [
      { id: 'bluewake', name: 'Bluewake Freight' },
      { id: 'coralbay', name: 'Coralbay Lines' },
      { id: 'stormpetrel', name: 'Stormpetrel Freight' },
    ],
  };
}

function quote(searchId: string, supplierId: string, price: number): QuoteEvent {
  return {
    type: 'quote',
    searchId,
    supplierId,
    supplierName: supplierId,
    price,
    currency: 'USD',
    responseTimeMs: 1000,
    receivedAt: '2026-12-02T10:00:01+00:00',
  };
}

function failed(searchId: string, supplierId: string): SupplierFailedEvent {
  return {
    type: 'supplier-failed',
    searchId,
    supplierId,
    supplierName: supplierId,
    reason: 'Supplier unavailable',
    responseTimeMs: 1500,
    receivedAt: '2026-12-02T10:00:01.5+00:00',
  };
}

function ended(searchId: string, status: SearchEndStatus): SearchEndedEvent {
  return {
    type: 'search-ended',
    searchId,
    status,
    totalCount: 3,
    respondedCount: 0,
    succeededCount: 0,
    failedCount: 0,
    noResponseCount: 0,
    durationMs: 6000,
  };
}

describe('SearchStore', () => {
  let store: SearchStore;
  let streams: Subject<SearchEvent>[];

  beforeEach(() => {
    streams = [];
    const searchApi: Pick<SearchApi, 'search'> = {
      search: () => {
        const stream = new Subject<SearchEvent>();
        streams.push(stream);
        return stream;
      },
    };
    TestBed.configureTestingModule({
      providers: [SearchStore, { provide: SearchApi, useValue: searchApi }],
    });
    store = TestBed.inject(SearchStore);
  });

  function supplierStates(): Record<string, string> {
    return Object.fromEntries(store.suppliers().map((supplier) => [supplier.id, supplier.state]));
  }

  function resultPrices(): number[] {
    return store.results().map((result) => result.price);
  }

  it('starts idle', () => {
    expect(store.status()).toBe('idle');
    expect(store.results()).toEqual([]);
  });

  it('runs a search and lists every supplier as pending once it has started', () => {
    store.search(request);
    expect(store.status()).toBe('running');
    expect(store.started()).toBe(false);

    streams[0].next(started('s1'));

    expect(store.started()).toBe(true);
    expect(store.totalCount()).toBe(3);
    expect(store.respondedCount()).toBe(0);
    expect(supplierStates()).toEqual({
      bluewake: 'pending',
      coralbay: 'pending',
      stormpetrel: 'pending',
    });
  });

  it('counts responses and failures and keeps results sorted by price', () => {
    store.search(request);
    streams[0].next(started('s1'));

    streams[0].next(quote('s1', 'bluewake', 1800));
    streams[0].next(failed('s1', 'stormpetrel'));
    streams[0].next(quote('s1', 'coralbay', 1200));

    expect(resultPrices()).toEqual([1200, 1800]);
    expect(store.cheapest()?.supplierId).toBe('coralbay');
    expect(store.respondedCount()).toBe(3);
    expect(store.failedCount()).toBe(1);
    expect(store.suppliers().find((supplier) => supplier.id === 'stormpetrel')?.reason).toBe(
      'Supplier unavailable',
    );
  });

  it('ends as completed when the server reports Completed', () => {
    store.search(request);
    streams[0].next(started('s1'));
    streams[0].next(quote('s1', 'bluewake', 1800));

    streams[0].next(ended('s1', 'Completed'));

    expect(store.status()).toBe('completed');
    expect(store.running()).toBe(false);
  });

  it('ends as timed out and marks suppliers without an answer as no response', () => {
    store.search(request);
    streams[0].next(started('s1'));
    streams[0].next(quote('s1', 'bluewake', 1800));

    streams[0].next(ended('s1', 'TimedOut'));
    streams[0].complete();

    expect(store.status()).toBe('timedOut');
    expect(supplierStates()).toEqual({
      bluewake: 'succeeded',
      coralbay: 'noResponse',
      stormpetrel: 'noResponse',
    });
    expect(store.respondedCount()).toBe(1);
  });

  it('ignores events that arrive before the search has started', () => {
    store.search(request);

    streams[0].next(quote('s1', 'bluewake', 1800));

    expect(store.results()).toEqual([]);
  });

  it('ignores events with a search id that is not the current one', () => {
    store.search(request);
    streams[0].next(started('s1'));

    streams[0].next(quote('old', 'bluewake', 1800));
    streams[0].next(failed('old', 'coralbay'));
    streams[0].next(ended('old', 'Completed'));

    expect(store.results()).toEqual([]);
    expect(store.respondedCount()).toBe(0);
    expect(store.status()).toBe('running');
  });

  it('never shows a late result of the previous search in the new one', () => {
    store.search(request);
    streams[0].next(started('s1'));
    store.search(request);
    streams[1].next(started('s2'));

    streams[0].next(quote('s1', 'bluewake', 100));
    streams[1].next(quote('s1', 'coralbay', 200));

    expect(store.results()).toEqual([]);
  });

  it('aborts the previous stream when a new search starts', () => {
    store.search(request);

    store.search(request);

    expect(streams[0].observed).toBe(false);
    expect(streams[1].observed).toBe(true);
  });

  it('clears results and counters when a new search starts, before its first event', () => {
    store.search(request);
    streams[0].next(started('s1'));
    streams[0].next(quote('s1', 'bluewake', 1800));
    streams[0].next(failed('s1', 'stormpetrel'));
    streams[0].next(ended('s1', 'TimedOut'));

    store.search(request);

    expect(store.status()).toBe('running');
    expect(store.started()).toBe(false);
    expect(store.results()).toEqual([]);
    expect(store.totalCount()).toBe(0);
    expect(store.respondedCount()).toBe(0);
    expect(store.failedCount()).toBe(0);
    expect(store.cheapest()).toBeNull();
  });

  it('ignores a second outcome for the same supplier', () => {
    store.search(request);
    streams[0].next(started('s1'));

    streams[0].next(quote('s1', 'bluewake', 1800));
    streams[0].next(quote('s1', 'bluewake', 900));

    expect(resultPrices()).toEqual([1800]);
  });

  it('cancels by aborting the stream and keeping the results so far', () => {
    store.search(request);
    streams[0].next(started('s1'));
    streams[0].next(quote('s1', 'bluewake', 1800));

    store.cancel();

    expect(streams[0].observed).toBe(false);
    expect(store.status()).toBe('cancelled');
    expect(resultPrices()).toEqual([1800]);
    expect(supplierStates()).toEqual({
      bluewake: 'succeeded',
      coralbay: 'noResponse',
      stormpetrel: 'noResponse',
    });
  });

  it('does not change a finished search on cancel', () => {
    store.search(request);
    streams[0].next(started('s1'));
    streams[0].next(ended('s1', 'Completed'));

    store.cancel();

    expect(store.status()).toBe('completed');
  });

  it('reports a rejected request', () => {
    store.search(request);

    streams[0].error(new ApiValidationError({ supplierIds: ['Unknown supplier.'] }));

    expect(store.status()).toBe('error');
    expect(store.errorMessage()).toBe(SEARCH_ERROR_MESSAGES.rejected);
  });

  it('reports a failed stream', () => {
    store.search(request);
    streams[0].next(started('s1'));

    streams[0].error(new TypeError('Failed to fetch'));

    expect(store.status()).toBe('error');
    expect(store.errorMessage()).toBe(SEARCH_ERROR_MESSAGES.failed);
  });

  it('reports a lost connection when the stream ends without search-ended', () => {
    store.search(request);
    streams[0].next(started('s1'));

    streams[0].complete();

    expect(store.status()).toBe('error');
    expect(store.errorMessage()).toBe(SEARCH_ERROR_MESSAGES.connectionLost);
  });

  it('can search again after a failed search', () => {
    store.search(request);
    streams[0].error(new TypeError('Failed to fetch'));

    store.search(request);
    streams[1].next(started('s2'));

    expect(store.status()).toBe('running');
    expect(store.errorMessage()).toBeNull();
    expect(store.totalCount()).toBe(3);
  });
});
