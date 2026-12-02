import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { HistoryApi, HistoryRequest } from './history.api';

const request: HistoryRequest = {
  startDate: '2026-11-25T23:00:00.000Z',
  endDate: '2026-12-02T23:00:00.000Z',
  supplierIds: ['bluewake', 'coralbay'],
  fromLocation: 'NLRTM',
  toLocation: null,
  statuses: ['Failed', 'NoResponse'],
  sortBy: 'price',
  sortDirection: 'asc',
  page: 2,
  pageSize: 50,
};

describe('HistoryApi', () => {
  let api: HistoryApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(HistoryApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends lists as repeated parameters and leaves out empty values', () => {
    api.getPage(request).subscribe();

    const call = http.expectOne((req) => req.url === '/api/history');
    const params = call.request.params;
    expect(params.getAll('supplierIds')).toEqual(['bluewake', 'coralbay']);
    expect(params.getAll('statuses')).toEqual(['Failed', 'NoResponse']);
    expect(params.get('fromLocation')).toBe('NLRTM');
    expect(params.has('toLocation')).toBe(false);
    expect(params.get('startDate')).toBe('2026-11-25T23:00:00.000Z');
    expect(params.get('sortBy')).toBe('price');
    expect(params.get('page')).toBe('2');
    expect(params.get('pageSize')).toBe('50');
    call.flush({ items: [], page: 2, pageSize: 50, totalCount: 0 });
  });

  it('leaves out empty lists', () => {
    api.getPage({ ...request, supplierIds: [], statuses: [] }).subscribe();

    const call = http.expectOne((req) => req.url === '/api/history');
    expect(call.request.params.has('supplierIds')).toBe(false);
    expect(call.request.params.has('statuses')).toBe(false);
    call.flush({ items: [], page: 2, pageSize: 50, totalCount: 0 });
  });

  it('loads one search by id', () => {
    api.getSearch('6f1c').subscribe();

    http.expectOne('/api/searches/6f1c').flush({});
  });
});
