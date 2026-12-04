import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';
import { EMPTY, Observable, catchError, distinctUntilChanged, map, switchMap, tap } from 'rxjs';
import { HistoryApi, HistoryItem, HistoryPage } from '../../core/api/history.api';
import { CLOCK } from '../../core/time/clock';
import { FilterChip, withoutChip } from './lib/filter-chips';
import {
  FIRST_PAGE,
  HistoryFilters,
  HistoryQuery,
  HistorySort,
  defaultFilters,
  defaultQuery,
  fromQueryParams,
  sameQuery,
  toHistoryRequest,
  toQueryParams,
} from './history-query-params';

export const HISTORY_ERROR_MESSAGE = 'History could not be loaded.';

@Injectable()
export class HistoryStore {
  private readonly router = inject(Router);
  private readonly historyApi = inject(HistoryApi);
  private readonly clock = inject(CLOCK);
  private route: ActivatedRoute | null = null;

  private readonly queryState = signal<HistoryQuery>(defaultQuery(this.clock()));
  private readonly itemsState = signal<readonly HistoryItem[]>([]);
  private readonly totalCountState = signal(0);
  private readonly loadingState = signal(false);
  private readonly errorMessageState = signal<string | null>(null);

  readonly query = this.queryState.asReadonly();
  readonly items = this.itemsState.asReadonly();
  readonly totalCount = this.totalCountState.asReadonly();
  readonly loading = this.loadingState.asReadonly();
  readonly errorMessage = this.errorMessageState.asReadonly();

  // The store is provided at route level, whose injector outlives the page and cannot see the
  // page's ActivatedRoute, so the page connects its route and bounds the stream to its own life.
  connect(route: ActivatedRoute, destroyRef: DestroyRef): void {
    this.route = route;
    route.queryParamMap
      .pipe(
        map((params) => fromQueryParams(params, this.clock())),
        distinctUntilChanged(sameQuery),
        tap((query) => this.startLoading(query)),
        switchMap((query) => this.load(query)),
        takeUntilDestroyed(destroyRef),
      )
      .subscribe();
  }

  applyFilters(filters: HistoryFilters): void {
    this.navigate({ ...this.queryState(), filters, page: FIRST_PAGE });
  }

  resetFilters(): void {
    this.applyFilters(this.defaultFilters());
  }

  removeFilter(chip: FilterChip): void {
    this.applyFilters(withoutChip(this.queryState().filters, chip, this.defaultFilters()));
  }

  defaultFilters(): HistoryFilters {
    return defaultFilters(this.clock());
  }

  sort(sort: HistorySort): void {
    this.navigate({ ...this.queryState(), sort, page: FIRST_PAGE });
  }

  changePage(page: number, pageSize: number): void {
    this.navigate({ ...this.queryState(), page, pageSize });
  }

  private load(query: HistoryQuery): Observable<HistoryPage> {
    return this.historyApi.getPage(toHistoryRequest(query)).pipe(
      tap((page) => this.show(query, page)),
      catchError((error: unknown) => {
        console.error('Could not load history', error);
        this.fail();
        return EMPTY;
      }),
    );
  }

  private startLoading(query: HistoryQuery): void {
    this.queryState.set(query);
    this.loadingState.set(true);
    this.errorMessageState.set(null);
  }

  private show(query: HistoryQuery, page: HistoryPage): void {
    this.loadingState.set(false);
    this.itemsState.set(page.items);
    this.totalCountState.set(page.totalCount);

    const lastPage = Math.max(FIRST_PAGE, Math.ceil(page.totalCount / query.pageSize));
    if (query.page > lastPage) {
      this.navigate({ ...query, page: lastPage }, { replaceUrl: true });
    }
  }

  private fail(): void {
    this.loadingState.set(false);
    this.itemsState.set([]);
    this.totalCountState.set(0);
    this.errorMessageState.set(HISTORY_ERROR_MESSAGE);
  }

  private navigate(query: HistoryQuery, options: { replaceUrl?: boolean } = {}): void {
    if (!this.route) {
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: toQueryParams(query, this.clock()),
      ...options,
    });
  }
}
