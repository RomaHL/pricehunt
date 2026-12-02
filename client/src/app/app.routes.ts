import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'search' },
  {
    path: 'search',
    title: 'Search · PriceHunt',
    loadChildren: () => import('./features/search/search.routes').then((m) => m.SEARCH_ROUTES),
  },
  {
    path: 'history',
    title: 'History · PriceHunt',
    loadComponent: () => import('./features/history/history.page').then((m) => m.HistoryPage),
  },
  { path: '**', redirectTo: 'search' },
];
