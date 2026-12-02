import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SearchResult } from '../../lib/search-result';
import { ResultsList } from './results-list';

function result(supplierId: string, price: number): SearchResult {
  return {
    key: `s1:${supplierId}`,
    supplierId,
    supplierName: `${supplierId} Freight`,
    price,
    currency: 'USD',
    responseTimeMs: 1820,
    receivedAt: '2026-12-02T10:00:01+00:00',
  };
}

describe('ResultsList', () => {
  let fixture: ComponentFixture<ResultsList>;

  beforeEach(async () => {
    fixture = TestBed.createComponent(ResultsList);
    fixture.componentRef.setInput('results', []);
    await fixture.whenStable();
  });

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function supplierNames(): string[] {
    return Array.from(element().querySelectorAll('.supplier-name'), (name) =>
      (name.textContent ?? '').trim(),
    );
  }

  async function show(results: readonly SearchResult[]) {
    fixture.componentRef.setInput('results', results);
    await fixture.whenStable();
  }

  it('renders results in the given order, moving existing rows instead of recreating them', async () => {
    await show([result('bluewake', 1800)]);
    const bluewakeRow = element().querySelector('li');

    await show([result('coralbay', 1200), result('bluewake', 1800)]);

    expect(supplierNames()).toEqual(['coralbay Freight', 'bluewake Freight']);
    expect(element().querySelectorAll('li')[1]).toBe(bluewakeRow);
  });

  it('marks only the first result as the cheapest and shows price and response time', async () => {
    await show([result('coralbay', 1200), result('bluewake', 1835.4)]);

    const cards = element().querySelectorAll('ph-result-card');
    expect(cards[0].textContent).toContain('Cheapest');
    expect(cards[1].textContent).not.toContain('Cheapest');
    expect(cards[1].textContent).toContain('$1,835.40');
    expect(cards[1].textContent).toContain('1.8 s');
  });

  it('says so when a finished search has no prices', async () => {
    expect(element().textContent).not.toContain('No prices received.');

    fixture.componentRef.setInput('finished', true);
    await fixture.whenStable();

    expect(element().textContent).toContain('No prices received.');
  });
});
