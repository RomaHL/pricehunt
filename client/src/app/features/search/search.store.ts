import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, Subject, catchError, switchMap, tap } from 'rxjs';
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
import { SearchResult, compareResults, toSearchResult } from './lib/search-result';
import { sortedInsert } from './lib/sorted-insert';

export type SearchStatus = 'idle' | 'running' | 'completed' | 'timedOut' | 'cancelled' | 'error';

export type SupplierState = 'pending' | 'succeeded' | 'failed' | 'noResponse';

export interface SupplierProgress {
  readonly id: string;
  readonly name: string;
  readonly state: SupplierState;
  readonly reason?: string;
}

const END_STATUS: Readonly<Record<SearchEndStatus, SearchStatus>> = {
  Completed: 'completed',
  TimedOut: 'timedOut',
  Cancelled: 'cancelled',
};

export const SEARCH_ERROR_MESSAGES = {
  rejected: 'The search request was rejected.',
  failed: 'The search could not be completed.',
  connectionLost: 'The connection to the server was lost.',
} as const;

@Injectable()
export class SearchStore {
  private readonly searchApi = inject(SearchApi);
  private readonly requests = new Subject<SearchRequest | null>();

  private readonly statusState = signal<SearchStatus>('idle');
  private readonly searchIdState = signal<string | null>(null);
  private readonly suppliersState = signal<readonly SupplierProgress[]>([]);
  private readonly resultsState = signal<readonly SearchResult[]>([]);
  private readonly errorMessageState = signal<string | null>(null);

  readonly status = this.statusState.asReadonly();
  readonly suppliers = this.suppliersState.asReadonly();
  readonly results = this.resultsState.asReadonly();
  readonly errorMessage = this.errorMessageState.asReadonly();

  readonly running = computed(() => this.statusState() === 'running');
  readonly started = computed(() => this.searchIdState() !== null);
  readonly totalCount = computed(() => this.suppliersState().length);
  readonly respondedCount = computed(() => this.countSuppliers('succeeded', 'failed'));
  readonly failedCount = computed(() => this.countSuppliers('failed'));
  readonly cheapest = computed<SearchResult | null>(() => this.resultsState()[0] ?? null);

  constructor() {
    // switchMap unsubscribes the previous stream before the next one starts, which aborts its
    // request; a null request (Cancel) only aborts.
    this.requests
      .pipe(
        switchMap((request) => (request ? this.run(request) : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  search(request: SearchRequest): void {
    this.reset();
    this.statusState.set('running');
    this.requests.next(request);
  }

  cancel(): void {
    if (!this.running()) {
      return;
    }
    this.requests.next(null);
    this.finish('cancelled');
  }

  private run(request: SearchRequest): Observable<SearchEvent> {
    return this.searchApi.search(request).pipe(
      tap({
        next: (event) => this.apply(event),
        complete: () => this.failIfRunning(SEARCH_ERROR_MESSAGES.connectionLost),
      }),
      catchError((error: unknown) => {
        this.failIfRunning(
          error instanceof ApiValidationError
            ? SEARCH_ERROR_MESSAGES.rejected
            : SEARCH_ERROR_MESSAGES.failed,
        );
        return EMPTY;
      }),
    );
  }

  private apply(event: SearchEvent): void {
    if (event.type === 'search-started') {
      this.start(event);
      return;
    }
    if (event.searchId !== this.searchIdState() || !this.running()) {
      return;
    }
    switch (event.type) {
      case 'quote':
        this.addQuote(event);
        break;
      case 'supplier-failed':
        this.addFailure(event);
        break;
      case 'search-ended':
        this.end(event);
        break;
    }
  }

  private start(event: SearchStartedEvent): void {
    if (this.searchIdState() !== null || !this.running()) {
      return;
    }
    this.searchIdState.set(event.searchId);
    this.suppliersState.set(
      event.suppliers.map(({ id, name }) => ({ id, name, state: 'pending' })),
    );
  }

  private addQuote(event: QuoteEvent): void {
    if (this.settle(event.supplierId, { state: 'succeeded' })) {
      this.resultsState.update((results) =>
        sortedInsert(results, toSearchResult(event), compareResults),
      );
    }
  }

  private addFailure(event: SupplierFailedEvent): void {
    this.settle(event.supplierId, { state: 'failed', reason: event.reason });
  }

  private end(event: SearchEndedEvent): void {
    this.finish(END_STATUS[event.status]);
  }

  private settle(supplierId: string, outcome: Pick<SupplierProgress, 'state' | 'reason'>): boolean {
    const settled = this.suppliersState().find((supplier) => supplier.id === supplierId);
    if (settled?.state !== 'pending') {
      return false;
    }
    this.suppliersState.update((suppliers) =>
      suppliers.map((supplier) => (supplier === settled ? { ...supplier, ...outcome } : supplier)),
    );
    return true;
  }

  private finish(status: SearchStatus): void {
    this.statusState.set(status);
    this.suppliersState.update((suppliers) =>
      suppliers.map((supplier) =>
        supplier.state === 'pending' ? { ...supplier, state: 'noResponse' } : supplier,
      ),
    );
  }

  private failIfRunning(message: string): void {
    if (this.running()) {
      this.errorMessageState.set(message);
      this.finish('error');
    }
  }

  private countSuppliers(...states: readonly SupplierState[]): number {
    return this.suppliersState().filter((supplier) => states.includes(supplier.state)).length;
  }

  private reset(): void {
    this.searchIdState.set(null);
    this.suppliersState.set([]);
    this.resultsState.set([]);
    this.errorMessageState.set(null);
  }
}
