import { Signal, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, map, of } from 'rxjs';
import { LocationsApi, Port } from './locations.api';
import { SupplierSummary, SuppliersApi } from './suppliers.api';

export interface ReferenceData {
  readonly ports: Signal<readonly Port[]>;
  readonly suppliers: Signal<readonly SupplierSummary[]>;
  readonly failed: Signal<boolean>;
}

export const REFERENCE_DATA_ERROR_MESSAGE =
  'Ports or suppliers could not be loaded. Reload the page to try again.';

interface ReferenceList<T> {
  readonly items: readonly T[];
  readonly failed: boolean;
}

const NOT_LOADED: ReferenceList<never> = { items: [], failed: false };

export function injectReferenceData(): ReferenceData {
  const ports = toSignal(load(inject(LocationsApi).getAll(), 'ports'), {
    initialValue: NOT_LOADED,
  });
  const suppliers = toSignal(load(inject(SuppliersApi).getAll(), 'suppliers'), {
    initialValue: NOT_LOADED,
  });
  return {
    ports: computed(() => ports().items),
    suppliers: computed(() => suppliers().items),
    failed: computed(() => ports().failed || suppliers().failed),
  };
}

function load<T>(source: Observable<readonly T[]>, name: string): Observable<ReferenceList<T>> {
  return source.pipe(
    map((items) => ({ items, failed: false })),
    catchError((error: unknown) => {
      console.error(`Could not load ${name}`, error);
      return of({ items: [], failed: true });
    }),
  );
}
