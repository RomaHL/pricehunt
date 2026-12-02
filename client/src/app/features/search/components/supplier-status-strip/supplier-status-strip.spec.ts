import { TestBed } from '@angular/core/testing';
import { SupplierProgress } from '../../search.store';
import { SupplierStatusStrip } from './supplier-status-strip';

describe('SupplierStatusStrip', () => {
  it('names every supplier with its state in text, not only by color', async () => {
    const suppliers: readonly SupplierProgress[] = [
      { id: 'bluewake', name: 'Bluewake Freight', state: 'succeeded' },
      { id: 'stormpetrel', name: 'Stormpetrel Freight', state: 'failed', reason: 'Unavailable' },
      { id: 'quietharbor', name: 'Quietharbor Shipping', state: 'noResponse' },
    ];
    const fixture = TestBed.createComponent(SupplierStatusStrip);
    fixture.componentRef.setInput('suppliers', suppliers);
    await fixture.whenStable();

    const items = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll('li'),
      (item) =>
        Array.from(item.querySelectorAll('span'), (span) => (span.textContent ?? '').trim()).join(
          ' ',
        ),
    );

    expect(items).toEqual([
      'Bluewake Freight responded',
      'Stormpetrel Freight failed: Unavailable',
      'Quietharbor Shipping no response',
    ]);
  });
});
