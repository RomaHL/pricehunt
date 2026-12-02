import { PageEvent } from '@angular/material/paginator';
import { HistorySort } from '../history-query-params';

export interface HistoryPageChange {
  readonly page: number;
  readonly pageSize: number;
}

export interface SortOption {
  readonly key: string;
  readonly label: string;
  readonly sort: HistorySort;
}

export function sortKey(sort: HistorySort): string {
  return `${sort.by}:${sort.direction}`;
}

function option(label: string, sort: HistorySort): SortOption {
  return { key: sortKey(sort), label, sort };
}

export const SORT_OPTIONS: readonly SortOption[] = [
  option('Newest first', { by: 'date', direction: 'desc' }),
  option('Oldest first', { by: 'date', direction: 'asc' }),
  option('Price: low to high', { by: 'price', direction: 'asc' }),
  option('Price: high to low', { by: 'price', direction: 'desc' }),
  option('Fastest response', { by: 'responseTime', direction: 'asc' }),
  option('Slowest response', { by: 'responseTime', direction: 'desc' }),
  option('Route: A to Z', { by: 'route', direction: 'asc' }),
  option('Route: Z to A', { by: 'route', direction: 'desc' }),
  option('Supplier: A to Z', { by: 'supplier', direction: 'asc' }),
  option('Supplier: Z to A', { by: 'supplier', direction: 'desc' }),
];

export function toPageChange(event: PageEvent): HistoryPageChange {
  return { page: event.pageIndex + 1, pageSize: event.pageSize };
}
