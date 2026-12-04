import { Routes } from '@angular/router';
import { provideFormFieldDefaults } from '../../core/forms/form-field-defaults';
import { HistoryPage } from './history.page';
import { HistoryStore } from './history.store';

export const HISTORY_ROUTES: Routes = [
  { path: '', component: HistoryPage, providers: [HistoryStore, provideFormFieldDefaults()] },
];
