import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

export type SupplierResponseStatus = 'Succeeded' | 'Failed' | 'NoResponse';

export type SearchRecordStatus = 'Running' | 'Completed' | 'TimedOut' | 'Cancelled';

export type HistorySortBy = 'date' | 'route' | 'supplier' | 'price' | 'responseTime';

export type SortDirection = 'asc' | 'desc';

export interface RouteEnd {
  readonly code: string;
  readonly name: string;
}

export interface HistoryRequest {
  readonly startDate: string;
  readonly endDate: string;
  readonly supplierIds: readonly string[];
  readonly fromLocation: string | null;
  readonly toLocation: string | null;
  readonly statuses: readonly SupplierResponseStatus[];
  readonly sortBy: HistorySortBy;
  readonly sortDirection: SortDirection;
  readonly page: number;
  readonly pageSize: number;
}

export interface HistoryItem {
  readonly id: number;
  readonly searchId: string;
  readonly receivedAt: string;
  readonly from: RouteEnd;
  readonly to: RouteEnd;
  readonly supplierId: string;
  readonly supplierName: string;
  readonly status: SupplierResponseStatus;
  readonly price: number | null;
  readonly currency: string | null;
  readonly responseTimeMs: number | null;
}

export interface HistoryPage {
  readonly items: readonly HistoryItem[];
  readonly page: number;
  readonly pageSize: number;
  readonly totalCount: number;
}

export interface SearchResponse {
  readonly id: number;
  readonly supplierId: string;
  readonly supplierName: string;
  readonly status: SupplierResponseStatus;
  readonly price: number | null;
  readonly currency: string | null;
  readonly responseTimeMs: number | null;
  readonly errorMessage: string | null;
  readonly receivedAt: string;
}

export interface SearchDetails {
  readonly id: string;
  readonly from: RouteEnd;
  readonly to: RouteEnd;
  readonly fromDate: string;
  readonly toDate: string;
  readonly createdAt: string;
  readonly completedAt: string | null;
  readonly status: SearchRecordStatus;
  readonly supplierIds: readonly string[];
  readonly responses: readonly SearchResponse[];
}

const HISTORY_URL = '/api/history';
const SEARCHES_URL = '/api/searches';

export function toHttpParams(request: HistoryRequest): HttpParams {
  let params = new HttpParams();
  for (const [name, value] of Object.entries(request) as [string, unknown][]) {
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) {
      if (item !== null && item !== '') {
        params = params.append(name, String(item));
      }
    }
  }
  return params;
}

@Injectable({ providedIn: 'root' })
export class HistoryApi {
  private readonly http = inject(HttpClient);

  getPage(request: HistoryRequest): Observable<HistoryPage> {
    return this.http.get<HistoryPage>(HISTORY_URL, { params: toHttpParams(request) });
  }

  getSearch(id: string): Observable<SearchDetails> {
    return this.http.get<SearchDetails>(`${SEARCHES_URL}/${encodeURIComponent(id)}`);
  }
}
