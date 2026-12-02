import { toSearchEvent } from './search.api';

describe('toSearchEvent', () => {
  it('maps a quote frame to a typed quote event', () => {
    const event = toSearchEvent({
      event: 'quote',
      data: '{"searchId":"s1","supplierId":"bluewake","supplierName":"Bluewake Freight","price":1835.4,"currency":"USD","responseTimeMs":1820,"receivedAt":"2026-12-02T10:00:01.82+00:00"}',
    });

    expect(event).toEqual({
      type: 'quote',
      searchId: 's1',
      supplierId: 'bluewake',
      supplierName: 'Bluewake Freight',
      price: 1835.4,
      currency: 'USD',
      responseTimeMs: 1820,
      receivedAt: '2026-12-02T10:00:01.82+00:00',
    });
  });

  it.each(['search-started', 'quote', 'supplier-failed', 'search-ended'])(
    'takes the event type from the %s frame name',
    (name) => {
      expect(toSearchEvent({ event: name, data: '{"searchId":"s1"}' })).toEqual({
        type: name,
        searchId: 's1',
      });
    },
  );

  it('drops frames with an unknown event name', () => {
    expect(toSearchEvent({ event: 'message', data: '{"searchId":"s1"}' })).toBeNull();
  });
});
