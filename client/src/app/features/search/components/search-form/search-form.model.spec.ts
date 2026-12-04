import { Port } from '../../../../core/api/locations.api';
import { SupplierSummary } from '../../../../core/api/suppliers.api';
import {
  ALL_SUPPLIERS_OPTION,
  SearchFormValue,
  displayPort,
  filterPorts,
  fromSupplierSelectValue,
  supplierSummary,
  toSearchRequest,
  toSupplierSelectValue,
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

describe('supplier select value', () => {
  const allIds = suppliers.map((supplier) => supplier.id);

  it('checks Select all only when every supplier is selected', () => {
    expect(toSupplierSelectValue(allIds, allIds)).toEqual([ALL_SUPPLIERS_OPTION, ...allIds]);
    expect(toSupplierSelectValue(['bluewake'], allIds)).toEqual(['bluewake']);
    expect(toSupplierSelectValue([], [])).toEqual([]);
  });

  it('selects every supplier when Select all is checked', () => {
    expect(
      fromSupplierSelectValue([ALL_SUPPLIERS_OPTION, 'bluewake'], ['bluewake'], allIds),
    ).toEqual(allIds);
  });

  it('clears the selection when Select all is unchecked', () => {
    expect(fromSupplierSelectValue(allIds, allIds, allIds)).toEqual([]);
  });

  it('keeps the other suppliers when one is unticked from a full selection', () => {
    expect(
      fromSupplierSelectValue([ALL_SUPPLIERS_OPTION, 'bluewake', 'driftwood'], allIds, allIds),
    ).toEqual(['bluewake', 'driftwood']);
  });

  it('takes a ticked supplier as it is', () => {
    expect(fromSupplierSelectValue(['bluewake', 'coralbay'], ['bluewake'], allIds)).toEqual([
      'bluewake',
      'coralbay',
    ]);
  });
});

describe('supplierSummary', () => {
  it('says All suppliers when every supplier is selected', () => {
    expect(supplierSummary(['driftwood', 'bluewake', 'coralbay'], suppliers)).toBe('All suppliers');
  });

  it('lists the selected suppliers in catalog order', () => {
    expect(supplierSummary(['driftwood', 'bluewake'], suppliers)).toBe(
      'Bluewake Freight, Driftwood Cargo',
    );
  });

  it('is empty when nothing is selected', () => {
    expect(supplierSummary([], suppliers)).toBe('');
  });
});
