import { Port } from '../../../core/api/locations.api';
import { SupplierSummary } from '../../../core/api/suppliers.api';
import { HistoryFilters, defaultFilters } from '../history-query-params';
import { FilterChip, FilterChipNames, filterChips, withoutChip } from './filter-chips';

const defaults = defaultFilters(new Date(2026, 11, 4));
const suppliers: readonly SupplierSummary[] = [
  { id: 'bluewake', name: 'Bluewake Freight' },
  { id: 'coralbay', name: 'Coralbay Lines' },
];
const ports: readonly Port[] = [
  { code: 'DEHAM', name: 'Hamburg', country: 'Germany' },
  { code: 'SGSIN', name: 'Singapore', country: 'Singapore' },
];
const names: FilterChipNames = { suppliers, ports, locale: 'en-US' };

const filtered: HistoryFilters = {
  startDay: '2026-12-01',
  endDay: '2026-12-03',
  supplierIds: ['coralbay', 'bluewake'],
  fromLocation: 'DEHAM',
  toLocation: 'SGSIN',
  statuses: ['Failed'],
};

function chip(key: string): FilterChip {
  const found = filterChips(filtered, defaults, names).find((candidate) => candidate.key === key);
  if (!found) {
    throw new Error(`No chip ${key}`);
  }
  return found;
}

describe('filterChips', () => {
  it('shows no chips for the default filters', () => {
    expect(filterChips(defaults, defaults, names)).toEqual([]);
  });

  it('shows one chip per changed filter and one per selected supplier and status', () => {
    expect(filterChips(filtered, defaults, names).map((item) => item.label)).toEqual([
      'Dates: 1 Dec – 3 Dec',
      'From: Hamburg (DEHAM)',
      'To: Singapore (SGSIN)',
      'Coralbay Lines',
      'Bluewake Freight',
      'Status: Failed',
    ]);
  });

  it('shows a dates chip when only one end of the range moved', () => {
    const chips = filterChips({ ...defaults, endDay: '2026-12-03' }, defaults, names);

    expect(chips.map((item) => item.key)).toEqual(['dates']);
  });

  it('falls back to codes and ids while the names are not loaded', () => {
    const chips = filterChips(filtered, defaults, { suppliers: [], ports: [], locale: 'en-US' });

    expect(chips.map((item) => item.label)).toContain('From: DEHAM');
    expect(chips.map((item) => item.label)).toContain('coralbay');
  });
});

describe('withoutChip', () => {
  it('puts the dates back to the default range', () => {
    const filters = withoutChip(filtered, chip('dates'), defaults);

    expect([filters.startDay, filters.endDay]).toEqual([defaults.startDay, defaults.endDay]);
    expect(filters.supplierIds).toEqual(filtered.supplierIds);
  });

  it('puts a port back to any port', () => {
    expect(withoutChip(filtered, chip('fromLocation'), defaults).fromLocation).toBeNull();
    expect(withoutChip(filtered, chip('toLocation'), defaults).toLocation).toBeNull();
  });

  it('removes one supplier and keeps the others', () => {
    expect(withoutChip(filtered, chip('supplier:coralbay'), defaults).supplierIds).toEqual([
      'bluewake',
    ]);
  });

  it('returns to the default once the last supplier or status is removed', () => {
    const oneSupplier = { ...defaults, supplierIds: ['bluewake'], statuses: ['Failed'] as const };
    const [supplierChip, statusChip] = filterChips(oneSupplier, defaults, names);

    expect(withoutChip(oneSupplier, supplierChip, defaults)).toEqual({
      ...defaults,
      statuses: ['Failed'],
    });
    expect(withoutChip(oneSupplier, statusChip, defaults)).toEqual({
      ...defaults,
      supplierIds: ['bluewake'],
    });
  });
});
