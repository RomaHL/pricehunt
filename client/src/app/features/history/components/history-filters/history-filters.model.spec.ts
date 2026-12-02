import { HistoryFilters } from '../../history-query-params';
import { sameFilters, toFilters, toFormValue } from './history-filters.model';

const filters: HistoryFilters = {
  startDay: '2026-11-01',
  endDay: '2026-11-30',
  supplierIds: ['bluewake'],
  fromLocation: 'NLRTM',
  toLocation: null,
  statuses: ['Failed'],
};

describe('history filters form mapping', () => {
  it('shows the selected days as local dates', () => {
    expect(toFormValue(filters).dates).toEqual({
      start: new Date(2026, 10, 1),
      end: new Date(2026, 10, 30),
    });
  });

  it('maps the form value back to the same filters', () => {
    expect(toFilters(toFormValue(filters))).toEqual(filters);
  });

  it.each([
    ['no start', { start: null, end: new Date(2026, 10, 30) }],
    ['no end', { start: new Date(2026, 10, 1), end: null }],
    ['an end before the start', { start: new Date(2026, 10, 30), end: new Date(2026, 10, 1) }],
  ])('gives no filters for a range with %s', (_, dates) => {
    expect(toFilters({ ...toFormValue(filters), dates })).toBeNull();
  });

  it('compares filters by value', () => {
    expect(sameFilters(filters, { ...filters, supplierIds: ['bluewake'] })).toBe(true);
    expect(sameFilters(filters, { ...filters, toLocation: 'CNSHA' })).toBe(false);
  });
});
