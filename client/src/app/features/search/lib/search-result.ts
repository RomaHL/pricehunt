import { QuoteEvent } from '../../../core/api/search.api';

export interface SearchResult {
  readonly key: string;
  readonly supplierId: string;
  readonly supplierName: string;
  readonly price: number;
  readonly currency: string;
  readonly responseTimeMs: number;
  readonly receivedAt: string;
}

export function toSearchResult(quote: QuoteEvent): SearchResult {
  return {
    key: `${quote.searchId}:${quote.supplierId}`,
    supplierId: quote.supplierId,
    supplierName: quote.supplierName,
    price: quote.price,
    currency: quote.currency,
    responseTimeMs: quote.responseTimeMs,
    receivedAt: quote.receivedAt,
  };
}

export function compareResults(a: SearchResult, b: SearchResult): number {
  return a.price - b.price || Date.parse(a.receivedAt) - Date.parse(b.receivedAt);
}
