import { Routes } from '@angular/router';
import { HistoryPage } from './history.page';
import { HistoryStore } from './history.store';

export const HISTORY_ROUTES: Routes = [
  { path: '', component: HistoryPage, providers: [HistoryStore] },
];
