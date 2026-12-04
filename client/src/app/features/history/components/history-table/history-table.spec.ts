import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HistoryItem } from '../../../../core/api/history.api';
import { HistorySort } from '../../history-query-params';
import { HistoryPageChange } from '../../lib/history-view';
import { HistoryTable } from './history-table';

function item(id: number, overrides: Partial<HistoryItem> = {}): HistoryItem {
  return {
    id,
    searchId: 's1',
    receivedAt: '2026-12-02T10:00:01.82+00:00',
    from: { code: 'NLRTM', name: 'Rotterdam' },
    to: { code: 'CNSHA', name: 'Shanghai' },
    supplierId: 'bluewake',
    supplierName: 'Bluewake Freight',
    status: 'Succeeded',
    price: 1835.4,
    currency: 'USD',
    responseTimeMs: 1820,
    ...overrides,
  };
}

const failedItem = item(2, {
  supplierName: 'Stormpetrel Freight',
  status: 'Failed',
  price: null,
  currency: null,
  responseTimeMs: 1500,
});

const silentItem = item(3, {
  supplierName: 'Quietharbor Shipping',
  status: 'NoResponse',
  price: null,
  currency: null,
  responseTimeMs: null,
});

describe('HistoryTable', () => {
  let fixture: ComponentFixture<HistoryTable>;
  let sorts: HistorySort[];
  let pages: HistoryPageChange[];
  let selected: HistoryItem[];

  beforeEach(async () => {
    fixture = TestBed.createComponent(HistoryTable);
    fixture.componentRef.setInput('items', [item(1), failedItem, silentItem]);
    fixture.componentRef.setInput('totalCount', 45);
    fixture.componentRef.setInput('sort', { by: 'date', direction: 'desc' });
    fixture.componentRef.setInput('page', 1);
    fixture.componentRef.setInput('pageSize', 20);
    sorts = [];
    pages = [];
    selected = [];
    fixture.componentInstance.sortChange.subscribe((sort) => sorts.push(sort));
    fixture.componentInstance.pageChange.subscribe((page) => pages.push(page));
    fixture.componentInstance.itemSelected.subscribe((row) => selected.push(row));
    await fixture.whenStable();
  });

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function header(label: string): HTMLElement {
    const match = Array.from(element().querySelectorAll<HTMLElement>('th')).find((cell) =>
      (cell.textContent ?? '').includes(label),
    );
    if (!match) {
      throw new Error(`No column header ${label}`);
    }
    return match;
  }

  function rows(): HTMLElement[] {
    return Array.from(element().querySelectorAll<HTMLElement>('tr.row'));
  }

  it('has a sortable header for every column', () => {
    for (const label of ['Date', 'Route', 'Supplier', 'Price', 'Response time']) {
      expect(header(label).hasAttribute('mat-sort-header')).toBe(true);
    }
  });

  it.each([
    ['Route', 'route'],
    ['Supplier', 'supplier'],
    ['Price', 'price'],
    ['Response time', 'responseTime'],
  ])('asks for an ascending sort when the %s header is clicked', async (label, by) => {
    header(label).click();
    await fixture.whenStable();

    expect(sorts).toEqual([{ by, direction: 'asc' }]);
  });

  it('flips the direction when the active column is clicked', async () => {
    header('Date').click();
    await fixture.whenStable();

    expect(sorts).toEqual([{ by: 'date', direction: 'asc' }]);
  });

  it('asks for the next page as a one-based page number', async () => {
    element().querySelector<HTMLButtonElement>('.mat-mdc-paginator-navigation-next')?.click();
    await fixture.whenStable();

    expect(pages).toEqual([{ page: 2, pageSize: 20 }]);
  });

  it('shows the price of a successful response', () => {
    expect(rows()[0].textContent).toContain('$1,835.40');
    expect(rows()[0].textContent).toContain('1.8 s');
  });

  it('shows a status chip instead of a price for failed and silent suppliers', () => {
    const [, failed, silent] = rows();

    expect(failed.querySelector('ph-status-chip')?.textContent).toContain('Failed');
    expect(failed.textContent).not.toContain('$');
    expect(silent.querySelector('ph-status-chip')?.textContent).toContain('No response');
  });

  it('selects a row on click, with Enter and with Space without scrolling the page', () => {
    rows()[1].click();
    rows()[2].dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    const space = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
    rows()[0].dispatchEvent(space);

    expect(selected.map((row) => row.id)).toEqual([2, 3, 1]);
    expect(space.defaultPrevented).toBe(true);
  });

  it('describes a missing response time in text, not only with a dash', () => {
    const cell = rows()[2].querySelector('.mat-column-responseTime');

    expect(cell?.textContent).toContain('No response time');
    expect(cell?.querySelector('[aria-label]')).toBeNull();
  });

  it('shows the first row of a new page or order instead of keeping the old scroll offset', async () => {
    const container: HTMLElement = fixture.nativeElement.querySelector('.scroll-container');
    const scrollTops: number[] = [];
    Object.defineProperty(container, 'scrollTop', {
      configurable: true,
      get: () => 0,
      set: (value: number) => scrollTops.push(value),
    });

    fixture.componentRef.setInput('page', 2);
    await fixture.whenStable();
    fixture.componentRef.setInput('sort', { by: 'price', direction: 'asc' });
    await fixture.whenStable();

    expect(scrollTops).toEqual([0, 0]);
  });
});
