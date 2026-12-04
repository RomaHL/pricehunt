import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { LocationsApi, Port } from './locations.api';
import { injectReferenceData } from './reference-data';
import { SupplierSummary, SuppliersApi } from './suppliers.api';

const ports: readonly Port[] = [{ code: 'NLRTM', name: 'Rotterdam', country: 'Netherlands' }];
const suppliers: readonly SupplierSummary[] = [{ id: 'bluewake', name: 'Bluewake Freight' }];

function configure(
  portsResponse: Observable<readonly Port[]>,
  suppliersResponse: Observable<readonly SupplierSummary[]>,
): void {
  TestBed.configureTestingModule({
    providers: [
      { provide: LocationsApi, useValue: { getAll: () => portsResponse } },
      { provide: SuppliersApi, useValue: { getAll: () => suppliersResponse } },
    ],
  });
}

describe('injectReferenceData', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  it('exposes the loaded ports and suppliers', () => {
    configure(of(ports), of(suppliers));

    const data = TestBed.runInInjectionContext(injectReferenceData);

    expect(data.ports()).toEqual(ports);
    expect(data.suppliers()).toEqual(suppliers);
    expect(data.failed()).toBe(false);
  });

  it('reports a failure and keeps the list that did load', () => {
    configure(
      of(ports),
      throwError(() => new Error('offline')),
    );

    const data = TestBed.runInInjectionContext(injectReferenceData);

    expect(data.ports()).toEqual(ports);
    expect(data.suppliers()).toEqual([]);
    expect(data.failed()).toBe(true);
  });
});
