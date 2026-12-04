import { Routes } from '@angular/router';
import { provideFormFieldDefaults } from '../../core/forms/form-field-defaults';
import { SearchDraftStore } from './search-draft.store';
import { SearchPage } from './search.page';
import { SearchStore } from './search.store';

export const SEARCH_ROUTES: Routes = [
  {
    path: '',
    component: SearchPage,
    providers: [SearchStore, SearchDraftStore, provideFormFieldDefaults()],
  },
];
