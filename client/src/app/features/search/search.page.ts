import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Observable, catchError, of } from 'rxjs';
import { LocationsApi } from '../../core/api/locations.api';
import { SuppliersApi } from '../../core/api/suppliers.api';
import { ResultsList } from './components/results-list/results-list';
import { SearchForm } from './components/search-form/search-form';
import { SearchProgress } from './components/search-progress/search-progress';
import { SupplierStatusStrip } from './components/supplier-status-strip/supplier-status-strip';
import { SearchStore } from './search.store';

function orEmptyList<T>(source: Observable<readonly T[]>, name: string): Observable<readonly T[]> {
  return source.pipe(
    catchError((error: unknown) => {
      console.error(`Could not load ${name}`, error);
      return of([]);
    }),
  );
}

@Component({
  selector: 'ph-search-page',
  imports: [ResultsList, SearchForm, SearchProgress, SupplierStatusStrip],
  templateUrl: './search.page.html',
  styleUrl: './search.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchPage {
  protected readonly store = inject(SearchStore);

  protected readonly locations = toSignal(orEmptyList(inject(LocationsApi).getAll(), 'locations'), {
    initialValue: [],
  });
  protected readonly suppliers = toSignal(orEmptyList(inject(SuppliersApi).getAll(), 'suppliers'), {
    initialValue: [],
  });
}
