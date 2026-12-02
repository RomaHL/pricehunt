import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { MAT_DIALOG_DATA } from '@angular/material/dialog';
import { Observable, Subject, of, throwError } from 'rxjs';
import { HistoryApi, SearchDetails } from '../../../../core/api/history.api';
import { SEARCH_DETAILS_MESSAGES, SearchDetailsDialog } from './search-details-dialog';

const details: SearchDetails = {
  id: 's1',
  from: { code: 'NLRTM', name: 'Rotterdam' },
  to: { code: 'CNSHA', name: 'Shanghai' },
  fromDate: '2026-12-10',
  toDate: '2026-12-20',
  createdAt: '2026-12-02T10:00:00+00:00',
  completedAt: '2026-12-02T10:00:06+00:00',
  status: 'TimedOut',
  supplierIds: ['bluewake', 'stormpetrel', 'quietharbor'],
  responses: [
    {
      id: 1,
      supplierId: 'bluewake',
      supplierName: 'Bluewake Freight',
      status: 'Succeeded',
      price: 1835.4,
      currency: 'USD',
      responseTimeMs: 1820,
      errorMessage: null,
      receivedAt: '2026-12-02T10:00:01.82+00:00',
    },
    {
      id: 2,
      supplierId: 'stormpetrel',
      supplierName: 'Stormpetrel Freight',
      status: 'Failed',
      price: null,
      currency: null,
      responseTimeMs: 1500,
      errorMessage: 'Supplier unavailable',
      receivedAt: '2026-12-02T10:00:01.5+00:00',
    },
    {
      id: 3,
      supplierId: 'quietharbor',
      supplierName: 'Quietharbor Shipping',
      status: 'NoResponse',
      price: null,
      currency: null,
      responseTimeMs: null,
      errorMessage: null,
      receivedAt: '2026-12-02T10:00:06+00:00',
    },
  ],
};

describe('SearchDetailsDialog', () => {
  async function render(response: Observable<SearchDetails>): Promise<HTMLElement> {
    const requestedIds: string[] = [];
    const historyApi: Pick<HistoryApi, 'getSearch'> = {
      getSearch: (id) => {
        requestedIds.push(id);
        return response;
      },
    };
    TestBed.configureTestingModule({
      providers: [
        { provide: HistoryApi, useValue: historyApi },
        { provide: MAT_DIALOG_DATA, useValue: { searchId: 's1' } },
      ],
    });
    const fixture = TestBed.createComponent(SearchDetailsDialog);
    await fixture.whenStable();
    expect(requestedIds).toEqual(['s1']);
    return fixture.nativeElement as HTMLElement;
  }

  it('shows a spinner while loading', async () => {
    const element = await render(new Subject<SearchDetails>());

    expect(element.querySelector('mat-spinner')).not.toBeNull();
  });

  it('shows the search and every supplier response in arrival order', async () => {
    const element = await render(of(details));

    expect(element.textContent).toContain('Rotterdam (NLRTM)');
    expect(element.textContent).toContain('Shanghai (CNSHA)');
    expect(element.textContent).toContain('Timed out');
    const responses = Array.from(element.querySelectorAll('.response'), (row) => row.textContent);
    expect(responses[0]).toContain('$1,835.40');
    expect(responses[1]).toContain('Failed');
    expect(responses[1]).toContain('Supplier unavailable');
    expect(responses[2]).toContain('No response');
  });

  it('says so when the search no longer exists', async () => {
    const notFound = new HttpErrorResponse({ status: HttpStatusCode.NotFound });

    const element = await render(throwError(() => notFound));

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      SEARCH_DETAILS_MESSAGES.notFound,
    );
  });

  it('reports any other failure', async () => {
    const element = await render(throwError(() => new Error('offline')));

    expect(element.querySelector('[role="alert"]')?.textContent).toContain(
      SEARCH_DETAILS_MESSAGES.failed,
    );
  });
});
