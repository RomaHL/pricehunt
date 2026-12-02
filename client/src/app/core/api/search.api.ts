import { Injectable, inject } from '@angular/core';
import { Observable, filter, map } from 'rxjs';
import { SseClient } from '../sse/sse-client';
import { SseMessage } from '../sse/sse-parser';
import { SupplierSummary } from './suppliers.api';

export interface SearchRequest {
  readonly fromLocation: string;
  readonly toLocation: string;
  readonly fromDate: string;
  readonly toDate: string;
  readonly supplierIds: readonly string[];
}

export type SearchEndStatus = 'Completed' | 'TimedOut' | 'Cancelled';

export interface SearchStartedEvent {
  readonly type: 'search-started';
  readonly searchId: string;
  readonly startedAt: string;
  readonly timeoutMs: number;
  readonly suppliers: readonly SupplierSummary[];
}

export interface QuoteEvent {
  readonly type: 'quote';
  readonly searchId: string;
  readonly supplierId: string;
  readonly supplierName: string;
  readonly price: number;
  readonly currency: string;
  readonly responseTimeMs: number;
  readonly receivedAt: string;
}

export interface SupplierFailedEvent {
  readonly type: 'supplier-failed';
  readonly searchId: string;
  readonly supplierId: string;
  readonly supplierName: string;
  readonly reason: string;
  readonly responseTimeMs: number;
  readonly receivedAt: string;
}

export interface SearchEndedEvent {
  readonly type: 'search-ended';
  readonly searchId: string;
  readonly status: SearchEndStatus;
  readonly totalCount: number;
  readonly respondedCount: number;
  readonly succeededCount: number;
  readonly failedCount: number;
  readonly noResponseCount: number;
  readonly durationMs: number;
}

export type SearchEvent = SearchStartedEvent | QuoteEvent | SupplierFailedEvent | SearchEndedEvent;

type SearchEventType = SearchEvent['type'];

const SEARCH_URL = '/api/search';

const SEARCH_EVENT_TYPES: ReadonlySet<string> = new Set<SearchEventType>([
  'search-started',
  'quote',
  'supplier-failed',
  'search-ended',
]);

function isSearchEventType(name: string): name is SearchEventType {
  return SEARCH_EVENT_TYPES.has(name);
}

export function toSearchEvent(message: SseMessage): SearchEvent | null {
  if (!isSearchEventType(message.event)) {
    return null;
  }

  const payload = JSON.parse(message.data) as Omit<SearchEvent, 'type'>;
  return { ...payload, type: message.event } as SearchEvent;
}

@Injectable({ providedIn: 'root' })
export class SearchApi {
  private readonly sse = inject(SseClient);

  search(request: SearchRequest): Observable<SearchEvent> {
    return this.sse.stream(SEARCH_URL, request).pipe(
      map(toSearchEvent),
      filter((event): event is SearchEvent => event !== null),
    );
  }
}
