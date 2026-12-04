import { TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { of, throwError } from 'rxjs';
import { HistoryApi } from '../../core/api/history.api';
import { LocationsApi } from '../../core/api/locations.api';
import { REFERENCE_DATA_ERROR_MESSAGE } from '../../core/api/reference-data';
import { SuppliersApi } from '../../core/api/suppliers.api';
import { HISTORY_ROUTES } from './history.routes';

describe('HistoryPage', () => {
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
  });

  async function render(locationsFail: boolean): Promise<HTMLElement> {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'history', children: HISTORY_ROUTES }]),
        provideNativeDateAdapter(),
        {
          provide: HistoryApi,
          useValue: { getPage: () => of({ items: [], page: 1, pageSize: 20, totalCount: 0 }) },
        },
        {
          provide: LocationsApi,
          useValue: {
            getAll: () => (locationsFail ? throwError(() => new Error('offline')) : of([])),
          },
        },
        { provide: SuppliersApi, useValue: { getAll: () => of([]) } },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/history');
    await harness.fixture.whenStable();
    return harness.routeNativeElement as HTMLElement;
  }

  it('tells the user when ports or suppliers could not be loaded', async () => {
    const page = await render(true);

    const alerts = Array.from(page.querySelectorAll('[role="alert"]'), (alert) =>
      alert.textContent?.trim(),
    );
    expect(alerts).toEqual([REFERENCE_DATA_ERROR_MESSAGE]);
  });

  it('shows no alert when the reference data loaded', async () => {
    const page = await render(false);

    expect(page.querySelector('[role="alert"]')).toBeNull();
  });
});
