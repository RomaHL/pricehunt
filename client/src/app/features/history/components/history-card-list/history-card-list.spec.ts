import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatPaginatorHarness } from '@angular/material/paginator/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { HistoryItem } from '../../../../core/api/history.api';
import { HistorySort } from '../../history-query-params';
import { HistoryPageChange } from '../../lib/history-view';
import { HistoryCardList } from './history-card-list';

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

describe('HistoryCardList', () => {
  let fixture: ComponentFixture<HistoryCardList>;
  let loader: HarnessLoader;
  let sorts: HistorySort[];
  let pages: HistoryPageChange[];
  let selected: HistoryItem[];

  beforeEach(async () => {
    fixture = TestBed.createComponent(HistoryCardList);
    fixture.componentRef.setInput('items', [
      item(1),
      item(2, { supplierName: 'Coralbay Lines', status: 'Failed', price: null, currency: null }),
    ]);
    fixture.componentRef.setInput('totalCount', 45);
    fixture.componentRef.setInput('sort', { by: 'date', direction: 'desc' });
    fixture.componentRef.setInput('page', 1);
    fixture.componentRef.setInput('pageSize', 20);
    sorts = [];
    pages = [];
    selected = [];
    fixture.componentInstance.sortChange.subscribe((sort) => sorts.push(sort));
    fixture.componentInstance.pageChange.subscribe((page) => pages.push(page));
    fixture.componentInstance.itemSelected.subscribe((card) => selected.push(card));
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  function cards(): HTMLButtonElement[] {
    return Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.card-button'));
  }

  it('shows the current sort and emits the chosen one', async () => {
    const select = await loader.getHarness(MatSelectHarness);

    expect(await select.getValueText()).toBe('Newest first');
    await select.open();
    await select.clickOptions({ text: 'Price: low to high' });

    expect(sorts).toEqual([{ by: 'price', direction: 'asc' }]);
  });

  it('asks for the next page as a one-based page number', async () => {
    const paginator = await loader.getHarness(MatPaginatorHarness);

    await paginator.goToNextPage();

    expect(pages).toEqual([{ page: 2, pageSize: 20 }]);
  });

  it('shows a price or a status and selects a card when clicked', () => {
    expect(cards()[0].textContent).toContain('$1,835.40');
    expect(cards()[1].textContent).toContain('Failed');

    cards()[1].click();

    expect(selected.map((card) => card.id)).toEqual([2]);
  });

  it('shows the route codes the route sort orders by, with the port names', () => {
    const route = (fixture.nativeElement as HTMLElement).querySelector('.route');

    expect(route?.querySelector('.route-codes')?.textContent?.replace(/\s+/g, ' ').trim()).toBe(
      'NLRTM → to CNSHA',
    );
    expect(route?.querySelector('.route-names')?.textContent?.trim()).toBe('Rotterdam – Shanghai');
  });

  describe('on a new page', () => {
    let top: HTMLElement;
    let scrollIntoView: ReturnType<typeof vi.fn<(options?: ScrollIntoViewOptions) => void>>;

    beforeEach(() => {
      top = fixture.nativeElement.querySelector('.sort');
      scrollIntoView = vi.fn<(options?: ScrollIntoViewOptions) => void>();
      top.scrollIntoView = scrollIntoView;
    });

    function placeTopAt(y: number): void {
      top.getBoundingClientRect = () => new DOMRect(0, y, 300, 56);
    }

    it('brings the top of the list back into view when it was scrolled past', async () => {
      placeTopAt(-800);

      fixture.componentRef.setInput('page', 2);
      await fixture.whenStable();

      expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: 'start' });
    });

    it('leaves the page where it is when the top of the list is visible', async () => {
      placeTopAt(120);

      fixture.componentRef.setInput('page', 2);
      await fixture.whenStable();

      expect(scrollIntoView).not.toHaveBeenCalled();
    });
  });
});
