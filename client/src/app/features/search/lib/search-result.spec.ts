import { QuoteEvent } from '../../../core/api/search.api';
import { SearchResult, compareResults, toSearchResult } from './search-result';
import { sortedInsert } from './sorted-insert';

function quote(supplierId: string, price: number, receivedAt: string): QuoteEvent {
  return {
    type: 'quote',
    searchId: 's1',
    supplierId,
    supplierName: supplierId,
    price,
    currency: 'USD',
    responseTimeMs: 1000,
    receivedAt,
  };
}

describe('search results', () => {
  it('keys a result by search and supplier', () => {
    expect(toSearchResult(quote('bluewake', 10, '2026-12-02T10:00:01+00:00')).key).toBe(
      's1:bluewake',
    );
  });

  it('orders by price, then by the time the price was received', () => {
    const results = [
      quote('late', 100, '2026-12-02T10:00:03.5+00:00'),
      quote('cheap', 50, '2026-12-02T10:00:04+00:00'),
      quote('early', 100, '2026-12-02T10:00:01.25+00:00'),
    ]
      .map(toSearchResult)
      .reduce<readonly SearchResult[]>(
        (list, item) => sortedInsert(list, item, compareResults),
        [],
      );

    expect(results.map((result) => result.supplierId)).toEqual(['cheap', 'early', 'late']);
  });
});
