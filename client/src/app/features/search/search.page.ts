import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, Subject, catchError, defer, finalize, of, switchMap } from 'rxjs';
import { LocationsApi } from '../../core/api/locations.api';
import { SearchApi, SearchEvent, SearchRequest } from '../../core/api/search.api';
import { SuppliersApi } from '../../core/api/suppliers.api';
import { SearchForm } from './components/search-form/search-form';

function orEmptyList<T>(source: Observable<readonly T[]>, name: string): Observable<readonly T[]> {
  return source.pipe(
    catchError((error: unknown) => {
      console.error(`Could not load ${name}`, error);
      return of([]);
    }),
  );
}

@Component({
  selector: 'ph-search-page',
  imports: [SearchForm],
  template: `
    <h1 class="title">Search</h1>
    <ph-search-form
      [locations]="locations()"
      [suppliers]="suppliers()"
      [running]="running()"
      (searchRequested)="startSearch($event)"
      (cancelRequested)="cancelSearch()"
    />
  `,
  styleUrl: './search.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchPage {
  private readonly searchApi = inject(SearchApi);
  private readonly searchRequests = new Subject<SearchRequest | null>();

  protected readonly locations = toSignal(orEmptyList(inject(LocationsApi).getAll(), 'locations'), {
    initialValue: [],
  });
  protected readonly suppliers = toSignal(orEmptyList(inject(SuppliersApi).getAll(), 'suppliers'), {
    initialValue: [],
  });
  protected readonly running = signal(false);

  constructor() {
    // switchMap unsubscribes the previous search before subscribing the next one, which aborts
    // its request; a null request (Cancel) only aborts.
    this.searchRequests
      .pipe(
        switchMap((request) => (request ? this.runSearch(request) : EMPTY)),
        takeUntilDestroyed(),
      )
      .subscribe((event) => console.log(`[search] ${event.type}`, event));
  }

  protected startSearch(request: SearchRequest): void {
    this.searchRequests.next(request);
  }

  protected cancelSearch(): void {
    this.searchRequests.next(null);
  }

  private runSearch(request: SearchRequest): Observable<SearchEvent> {
    return defer(() => {
      this.running.set(true);
      return this.searchApi.search(request);
    }).pipe(
      catchError((error: unknown) => {
        console.error('[search] failed', error);
        return EMPTY;
      }),
      finalize(() => this.running.set(false)),
    );
  }
}
