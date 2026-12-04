import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject } from 'rxjs';
import { HistoryApi, HistoryItem, HistoryPage, HistoryRequest } from '../../core/api/history.api';
import { CLOCK } from '../../core/time/clock';
import { HistoryFilters } from './history-query-params';
import { HISTORY_ERROR_MESSAGE, HistoryStore } from './history.store';

const today = new Date(2026, 11, 2, 15, 30);

let connectedStore: HistoryStore | null = null;

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class HistoryHost {
  constructor() {
    connectedStore = inject(HistoryStore);
    connectedStore.connect(inject(ActivatedRoute), inject(DestroyRef));
  }
}

@Component({ template: '', changeDetection: ChangeDetectionStrategy.OnPush })
class OtherPage {}

function item(id: number): HistoryItem {
  return {
    id,
    searchId: 's1',
    receivedAt: '2026-12-02T10:00:01+00:00',
    from: { code: 'NLRTM', name: 'Rotterdam' },
    to: { code: 'CNSHA', name: 'Shanghai' },
    supplierId: 'bluewake',
    supplierName: 'Bluewake Freight',
    status: 'Succeeded',
    price: 1835.4,
    currency: 'USD',
    responseTimeMs: 1820,
  };
}

function page(items: readonly HistoryItem[], totalCount = items.length): HistoryPage {
  return { items, page: 1, pageSize: 20, totalCount };
}

const filters: HistoryFilters = {
  startDay: '2026-11-01',
  endDay: '2026-11-30',
  supplierIds: ['bluewake', 'coralbay'],
  fromLocation: 'NLRTM',
  toLocation: null,
  statuses: ['Failed'],
};

describe('HistoryStore', () => {
  let harness: RouterTestingHarness;
  let requests: HistoryRequest[];
  let responses: Subject<HistoryPage>[];

  beforeEach(async () => {
    connectedStore = null;
    requests = [];
    responses = [];
    const historyApi: Pick<HistoryApi, 'getPage'> = {
      getPage: (request) => {
        const response = new Subject<HistoryPage>();
        requests.push(request);
        responses.push(response);
        return response;
      },
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'history', component: HistoryHost, providers: [HistoryStore] },
          { path: 'search', component: OtherPage },
        ]),
        { provide: HistoryApi, useValue: historyApi },
        { provide: CLOCK, useValue: () => today },
      ],
    });
    harness = await RouterTestingHarness.create();
  });

  function store(): HistoryStore {
    if (!connectedStore) {
      throw new Error('The history page has not connected the store.');
    }
    return connectedStore;
  }

  function lastRequest(): HistoryRequest {
    return requests[requests.length - 1];
  }

  function url(): string {
    return TestBed.inject(Router).url;
  }

  async function settle(): Promise<void> {
    await harness.fixture.whenStable();
  }

  it('requests the last 7 days, newest first, first page when the URL has no params', async () => {
    await harness.navigateByUrl('/history');

    expect(requests).toEqual([
      {
        startDate: new Date(2026, 10, 26).toISOString(),
        endDate: new Date(2026, 11, 3).toISOString(),
        supplierIds: [],
        fromLocation: null,
        toLocation: null,
        statuses: [],
        sortBy: 'date',
        sortDirection: 'desc',
        page: 1,
        pageSize: 20,
      },
    ]);
    expect(store().loading()).toBe(true);
  });

  it('requests what the URL says', async () => {
    await harness.navigateByUrl(
      '/history?supplierIds=bluewake&sortBy=price&sortDirection=asc&page=2&pageSize=50',
    );

    expect(lastRequest()).toMatchObject({
      supplierIds: ['bluewake'],
      sortBy: 'price',
      sortDirection: 'asc',
      page: 2,
      pageSize: 50,
    });
  });

  it('shows the loaded page', async () => {
    await harness.navigateByUrl('/history');

    responses[0].next(page([item(1), item(2)], 42));

    expect(
      store()
        .items()
        .map((row) => row.id),
    ).toEqual([1, 2]);
    expect(store().totalCount()).toBe(42);
    expect(store().loading()).toBe(false);
  });

  it('writes new filters to the URL and requests them from the first page', async () => {
    await harness.navigateByUrl('/history?page=3');

    store().applyFilters(filters);
    await settle();

    expect(url()).toBe(
      '/history?startDate=2026-11-01&endDate=2026-11-30&supplierIds=bluewake&supplierIds=coralbay&fromLocation=NLRTM&statuses=Failed',
    );
    expect(requests).toHaveLength(2);
    expect(lastRequest()).toMatchObject({
      startDate: new Date(2026, 10, 1).toISOString(),
      endDate: new Date(2026, 11, 1).toISOString(),
      supplierIds: ['bluewake', 'coralbay'],
      fromLocation: 'NLRTM',
      toLocation: null,
      statuses: ['Failed'],
      page: 1,
    });
  });

  it('resets the filters to the defaults but keeps the sort', async () => {
    await harness.navigateByUrl('/history?supplierIds=bluewake&sortBy=supplier&page=2');

    store().resetFilters();
    await settle();

    expect(url()).toBe('/history?sortBy=supplier');
    expect(lastRequest()).toMatchObject({ supplierIds: [], sortBy: 'supplier', page: 1 });
  });

  it('removes one filter value, keeps the rest and goes back to the first page', async () => {
    await harness.navigateByUrl(
      '/history?supplierIds=bluewake&supplierIds=coralbay&fromLocation=DEHAM&page=3',
    );

    store().removeFilter({
      kind: 'supplier',
      key: 'supplier:coralbay',
      label: 'Coralbay Lines',
      id: 'coralbay',
    });
    await settle();

    expect(url()).toBe('/history?supplierIds=bluewake&fromLocation=DEHAM');
    expect(lastRequest()).toMatchObject({
      supplierIds: ['bluewake'],
      fromLocation: 'DEHAM',
      page: 1,
    });
  });

  it('requests a new sort from the first page and keeps the filters', async () => {
    await harness.navigateByUrl('/history?supplierIds=bluewake&page=4');

    store().sort({ by: 'responseTime', direction: 'asc' });
    await settle();

    expect(url()).toBe('/history?supplierIds=bluewake&sortBy=responseTime&sortDirection=asc');
    expect(lastRequest()).toMatchObject({
      supplierIds: ['bluewake'],
      sortBy: 'responseTime',
      sortDirection: 'asc',
      page: 1,
    });
  });

  it('requests another page and page size and keeps filters and sort', async () => {
    await harness.navigateByUrl('/history?supplierIds=bluewake&sortBy=price');

    store().changePage(3, 50);
    await settle();

    expect(url()).toBe('/history?supplierIds=bluewake&sortBy=price&page=3&pageSize=50');
    expect(lastRequest()).toMatchObject({
      supplierIds: ['bluewake'],
      sortBy: 'price',
      page: 3,
      pageSize: 50,
    });
  });

  it('does not request again when the URL changes to the same query', async () => {
    await harness.navigateByUrl('/history');

    await harness.navigateByUrl('/history?sortBy=date&page=1');

    expect(requests).toHaveLength(1);
  });

  it('drops a late response for a query that is no longer current', async () => {
    await harness.navigateByUrl('/history');
    store().changePage(2, 20);
    await settle();

    responses[0].next(page([item(1)], 40));
    expect(store().items()).toEqual([]);
    expect(store().loading()).toBe(true);

    responses[1].next(page([item(21)], 40));
    expect(
      store()
        .items()
        .map((row) => row.id),
    ).toEqual([21]);
  });

  it('moves to the last page when the requested page is past the end', async () => {
    await harness.navigateByUrl('/history?page=9');

    responses[0].next(page([], 45));
    await settle();

    expect(url()).toBe('/history?page=3');
    expect(lastRequest().page).toBe(3);
  });

  it('shows an error message and no rows when loading fails', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    await harness.navigateByUrl('/history');
    responses[0].next(page([item(1)], 1));
    store().changePage(1, 50);
    await settle();

    responses[1].error(new Error('offline'));

    expect(store().errorMessage()).toBe(HISTORY_ERROR_MESSAGE);
    expect(store().items()).toEqual([]);
    expect(store().loading()).toBe(false);
  });

  it('stops requesting once the page is left', async () => {
    await harness.navigateByUrl('/history');

    await harness.navigateByUrl('/search?page=2');

    expect(requests).toHaveLength(1);
  });
});
