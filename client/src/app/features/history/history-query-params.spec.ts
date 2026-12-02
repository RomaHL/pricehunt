import { convertToParamMap } from '@angular/router';
import {
  HistoryQuery,
  defaultQuery,
  fromQueryParams,
  toHistoryRequest,
  toQueryParams,
} from './history-query-params';

const today = new Date(2026, 11, 2, 15, 30);

const fullQuery: HistoryQuery = {
  filters: {
    startDay: '2026-11-01',
    endDay: '2026-11-30',
    supplierIds: ['bluewake', 'coralbay'],
    fromLocation: 'NLRTM',
    toLocation: 'CNSHA',
    statuses: ['Failed', 'NoResponse'],
  },
  sort: { by: 'price', direction: 'asc' },
  page: 3,
  pageSize: 50,
};

const fullParams = {
  startDate: '2026-11-01',
  endDate: '2026-11-30',
  supplierIds: ['bluewake', 'coralbay'],
  fromLocation: 'NLRTM',
  toLocation: 'CNSHA',
  statuses: ['Failed', 'NoResponse'],
  sortBy: 'price',
  sortDirection: 'asc',
  page: '3',
  pageSize: '50',
};

function parse(params: Record<string, string | string[]>): HistoryQuery {
  return fromQueryParams(convertToParamMap(params), today);
}

describe('fromQueryParams', () => {
  it('uses the last 7 days, newest first, first page of 20 when the URL is empty', () => {
    expect(parse({})).toEqual({
      filters: {
        startDay: '2026-11-26',
        endDay: '2026-12-02',
        supplierIds: [],
        fromLocation: null,
        toLocation: null,
        statuses: [],
      },
      sort: { by: 'date', direction: 'desc' },
      page: 1,
      pageSize: 20,
    });
  });

  it('reads every filter, the sort and the page', () => {
    expect(parse(fullParams)).toEqual(fullQuery);
  });

  it('reads a single supplier and status given once', () => {
    const query = parse({ supplierIds: 'bluewake', statuses: 'Failed' });

    expect(query.filters.supplierIds).toEqual(['bluewake']);
    expect(query.filters.statuses).toEqual(['Failed']);
  });

  it('normalizes case and drops duplicates', () => {
    const query = parse({
      supplierIds: ['bluewake', 'bluewake'],
      fromLocation: 'nlrtm',
      statuses: ['noresponse', 'FAILED', 'Failed'],
      sortBy: 'RESPONSETIME',
      sortDirection: 'ASC',
    });

    expect(query.filters.supplierIds).toEqual(['bluewake']);
    expect(query.filters.fromLocation).toBe('NLRTM');
    expect(query.filters.statuses).toEqual(['Failed', 'NoResponse']);
    expect(query.sort).toEqual({ by: 'responseTime', direction: 'asc' });
  });

  it.each([
    ['an invalid day', { startDate: '2026-02-30', endDate: '2026-03-05' }],
    ['a reversed range', { startDate: '2026-11-30', endDate: '2026-11-01' }],
    ['only one end', { startDate: '2026-11-01' }],
  ])('falls back to the last 7 days for %s', (_, params) => {
    const query = parse(params);

    expect(query.filters.startDay).toBe('2026-11-26');
    expect(query.filters.endDay).toBe('2026-12-02');
  });

  it('accepts a range of one day', () => {
    const query = parse({ startDate: '2026-11-15', endDate: '2026-11-15' });

    expect(query.filters.startDay).toBe('2026-11-15');
    expect(query.filters.endDay).toBe('2026-11-15');
  });

  it('falls back to defaults for invalid values', () => {
    expect(
      parse({
        fromLocation: 'Rotterdam',
        statuses: ['Lost'],
        sortBy: 'status',
        sortDirection: 'up',
        page: '0',
        pageSize: '33',
      }),
    ).toEqual(defaultQuery(today));
  });

  it.each(['-1', '1.5', 'two', ''])('falls back to the first page for page %j', (page) => {
    expect(parse({ page }).page).toBe(1);
  });
});

describe('toQueryParams', () => {
  it('writes nothing for the default query', () => {
    expect(toQueryParams(defaultQuery(today), today)).toEqual({});
  });

  it('writes every value that differs from the default', () => {
    expect(toQueryParams(fullQuery, today)).toEqual(fullParams);
  });

  it('writes both days when only one differs from the default range', () => {
    const query = defaultQuery(today);
    const params = toQueryParams(
      { ...query, filters: { ...query.filters, startDay: '2026-11-20' } },
      today,
    );

    expect(params).toEqual({ startDate: '2026-11-20', endDate: '2026-12-02' });
  });

  it('round-trips through the URL', () => {
    const params = toQueryParams(fullQuery, today);

    expect(parse(params as Record<string, string | string[]>)).toEqual(fullQuery);
  });
});

describe('toHistoryRequest', () => {
  it('turns the selected days into instants at local midnight, end exclusive', () => {
    expect(toHistoryRequest(fullQuery)).toEqual({
      startDate: new Date(2026, 10, 1).toISOString(),
      endDate: new Date(2026, 11, 1).toISOString(),
      supplierIds: ['bluewake', 'coralbay'],
      fromLocation: 'NLRTM',
      toLocation: 'CNSHA',
      statuses: ['Failed', 'NoResponse'],
      sortBy: 'price',
      sortDirection: 'asc',
      page: 3,
      pageSize: 50,
    });
  });

  it('covers the whole last day of the default range', () => {
    const request = toHistoryRequest(defaultQuery(today));

    expect(request.startDate).toBe(new Date(2026, 10, 26).toISOString());
    expect(request.endDate).toBe(new Date(2026, 11, 3).toISOString());
  });
});
