import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { HistoryFilters } from '../../history-query-params';
import { HistoryFiltersForm } from './history-filters';

const TYPING_DEBOUNCE_MS = 400;

const filters: HistoryFilters = {
  startDay: '2026-11-26',
  endDay: '2026-12-02',
  supplierIds: [],
  fromLocation: null,
  toLocation: null,
  statuses: [],
};

describe('HistoryFiltersForm', () => {
  let fixture: ComponentFixture<HistoryFiltersForm>;
  let emitted: HistoryFilters[];

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideNativeDateAdapter()] });
    fixture = TestBed.createComponent(HistoryFiltersForm);
    fixture.componentRef.setInput('filters', filters);
    fixture.componentRef.setInput('suppliers', [
      { id: 'bluewake', name: 'Bluewake Freight' },
      { id: 'coralbay', name: 'Coralbay Lines' },
    ]);
    emitted = [];
    fixture.componentInstance.filtersChange.subscribe((value) => emitted.push(value));
    await fixture.whenStable();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  function element(): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function chooseSupplier(name: string) {
    element()
      .querySelector<HTMLElement>('[formControlName="supplierIds"] .mat-mdc-select-trigger')
      ?.click();
    fixture.detectChanges();
    const option = Array.from(document.querySelectorAll<HTMLElement>('mat-option')).find(
      (candidate) => (candidate.textContent ?? '').includes(name),
    );
    if (!option) {
      throw new Error(`No supplier option ${name}`);
    }
    option.click();
    fixture.detectChanges();
  }

  function typeEndDate(value: string) {
    const input = element().querySelector<HTMLInputElement>('input[formControlName="end"]');
    if (!input) {
      throw new Error('No end date input');
    }
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('shows the filters it was given', () => {
    const start = element().querySelector<HTMLInputElement>('input[formControlName="start"]');

    expect(start?.value).toBe('11/26/2026');
  });

  it('emits a complete change once, after a pause', () => {
    chooseSupplier('Bluewake Freight');

    vi.advanceTimersByTime(TYPING_DEBOUNCE_MS - 1);
    expect(emitted).toEqual([]);

    vi.advanceTimersByTime(1);
    expect(emitted).toEqual([{ ...filters, supplierIds: ['bluewake'] }]);
  });

  it('does not emit while following new filters from the URL', () => {
    fixture.componentRef.setInput('filters', { ...filters, statuses: ['Failed'] });
    fixture.detectChanges();

    vi.advanceTimersByTime(TYPING_DEBOUNCE_MS * 2);

    expect(emitted).toEqual([]);
  });

  it('does not emit an incomplete date range', () => {
    typeEndDate('');

    vi.advanceTimersByTime(TYPING_DEBOUNCE_MS * 2);

    expect(emitted).toEqual([]);
  });
});
