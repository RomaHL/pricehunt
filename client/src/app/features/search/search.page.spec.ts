import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { of, throwError } from 'rxjs';
import { LocationsApi } from '../../core/api/locations.api';
import { REFERENCE_DATA_ERROR_MESSAGE } from '../../core/api/reference-data';
import { SuppliersApi } from '../../core/api/suppliers.api';
import { SearchDraftStore } from './search-draft.store';
import { SearchPage } from './search.page';
import { SearchStore } from './search.store';

describe('SearchPage', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  async function render(suppliersFail: boolean): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [
        SearchStore,
        SearchDraftStore,
        provideNativeDateAdapter(),
        { provide: LocationsApi, useValue: { getAll: () => of([]) } },
        {
          provide: SuppliersApi,
          useValue: {
            getAll: () => (suppliersFail ? throwError(() => new Error('offline')) : of([])),
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(SearchPage);
    await fixture.whenStable();
    return fixture.nativeElement;
  }

  it('tells the user when ports or suppliers could not be loaded', async () => {
    const page = await render(true);

    expect(page.querySelector('[role="alert"]')?.textContent?.trim()).toBe(
      REFERENCE_DATA_ERROR_MESSAGE,
    );
  });

  it('shows no alert when the reference data loaded', async () => {
    const page = await render(false);

    expect(page.querySelector('[role="alert"]')).toBeNull();
  });
});
