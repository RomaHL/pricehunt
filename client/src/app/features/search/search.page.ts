import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { REFERENCE_DATA_ERROR_MESSAGE, injectReferenceData } from '../../core/api/reference-data';
import { ResultsList } from './components/results-list/results-list';
import { SearchForm } from './components/search-form/search-form';
import { SearchProgress } from './components/search-progress/search-progress';
import { SupplierStatusStrip } from './components/supplier-status-strip/supplier-status-strip';
import { SearchDraftStore } from './search-draft.store';
import { SearchStore } from './search.store';

@Component({
  selector: 'ph-search-page',
  imports: [ResultsList, SearchForm, SearchProgress, SupplierStatusStrip],
  templateUrl: './search.page.html',
  styleUrl: './search.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchPage {
  protected readonly store = inject(SearchStore);
  protected readonly draftStore = inject(SearchDraftStore);

  protected readonly reference = injectReferenceData();
  protected readonly referenceErrorMessage = REFERENCE_DATA_ERROR_MESSAGE;
}
