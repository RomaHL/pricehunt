import { Port } from '../../../../core/api/locations.api';
import { SupplierSummary } from '../../../../core/api/suppliers.api';
import {
  SearchFormValue,
  displayPort,
  filterPorts,
  toIsoDate,
  toSearchRequest,
} from './search-form.model';

const rotterdam: Port = { code: 'NLRTM', name: 'Rotterdam', country: 'Netherlands' };
const shanghai: Port = { code: 'CNSHA', name: 'Shanghai', country: 'China' };
const suppliers: readonly SupplierSummary[] = [
  { id: 'bluewake', name: 'Bluewake Freight' },
  { id: 'coralbay', name: 'Coralbay Lines' },
  { id: 'driftwood', name: 'Driftwood Cargo' },
];

function formValue(overrides: Partial<SearchFormValue> = {}): SearchFormValue {
  return {
    from: rotterdam,
    to: shanghai,
    dates: { start: new Date(2026, 11, 10), end: new Date(2026, 11, 20) },
    supplierIds: ['bluewake'],
    ...overrides,
  };
}

describe('toIsoDate', () => {
  it('keeps the local calendar day at both ends of the day', () => {
    expect(toIsoDate(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01');
    expect(toIsoDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
});

describe('toSearchRequest', () => {
  it('maps the form value to a search request', () => {
    expect(toSearchRequest(formValue(), suppliers)).toEqual({
      fromLocation: 'NLRTM',
      toLocation: 'CNSHA',
      fromDate: '2026-12-10',
      toDate: '2026-12-20',
      supplierIds: ['bluewake'],
    });
  });

  it('lists suppliers in catalog order, not in selection order', () => {
    const request = toSearchRequest(
      formValue({ supplierIds: ['driftwood', 'bluewake'] }),
      suppliers,
    );

    expect(request?.supplierIds).toEqual(['bluewake', 'driftwood']);
  });

  it('returns null while a port is free text or a date is missing', () => {
    expect(toSearchRequest(formValue({ from: 'Rotter' }), suppliers)).toBeNull();
    expect(
      toSearchRequest(
        formValue({ dates: { start: new Date(2026, 11, 10), end: null } }),
        suppliers,
      ),
    ).toBeNull();
  });
});

describe('filterPorts', () => {
  const ports = [rotterdam, shanghai];

  it('matches code, name or country case-insensitively', () => {
    expect(filterPorts(ports, 'nlr')).toEqual([rotterdam]);
    expect(filterPorts(ports, 'shang')).toEqual([shanghai]);
    expect(filterPorts(ports, 'CHINA')).toEqual([shanghai]);
  });

  it('returns every port for an empty query', () => {
    expect(filterPorts(ports, '  ')).toEqual(ports);
  });
});

describe('displayPort', () => {
  it('shows name and code for a port and free text as typed', () => {
    expect(displayPort(rotterdam)).toBe('Rotterdam (NLRTM)');
    expect(displayPort('Rot')).toBe('Rot');
    expect(displayPort(null)).toBe('');
  });
});
