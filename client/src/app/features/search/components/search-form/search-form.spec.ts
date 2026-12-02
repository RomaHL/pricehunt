import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatAutocompleteHarness } from '@angular/material/autocomplete/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDateRangeInputHarness } from '@angular/material/datepicker/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatSelectionListHarness } from '@angular/material/list/testing';
import { Port } from '../../../../core/api/locations.api';
import { SearchRequest } from '../../../../core/api/search.api';
import { SupplierSummary } from '../../../../core/api/suppliers.api';
import { SearchForm } from './search-form';

const ports: readonly Port[] = [
  { code: 'NLRTM', name: 'Rotterdam', country: 'Netherlands' },
  { code: 'CNSHA', name: 'Shanghai', country: 'China' },
];
const suppliers: readonly SupplierSummary[] = [
  { id: 'bluewake', name: 'Bluewake Freight' },
  { id: 'coralbay', name: 'Coralbay Lines' },
  { id: 'driftwood', name: 'Driftwood Cargo' },
];

describe('SearchForm', () => {
  let fixture: ComponentFixture<SearchForm>;
  let loader: HarnessLoader;
  let emitted: SearchRequest[];

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [SearchForm],
      providers: [provideNativeDateAdapter()],
    });
    fixture = TestBed.createComponent(SearchForm);
    fixture.componentRef.setInput('locations', ports);
    fixture.componentRef.setInput('suppliers', suppliers);
    emitted = [];
    fixture.componentInstance.searchRequested.subscribe((request) => emitted.push(request));
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  async function choosePort(index: number, text: string, option: string | RegExp) {
    const autocompletes = await loader.getAllHarnesses(MatAutocompleteHarness);
    await autocompletes[index].enterText(text);
    await autocompletes[index].selectOption({ text: option });
  }

  async function enterDates(start: string, end: string) {
    const range = await loader.getHarness(MatDateRangeInputHarness);
    await (await range.getStartInput()).setValue(start);
    await (await range.getEndInput()).setValue(end);
  }

  async function clickButton(text: string) {
    await (await loader.getHarness(MatButtonHarness.with({ text }))).click();
  }

  async function errorTexts(): Promise<string[]> {
    const fields = await loader.getAllHarnesses(MatFormFieldHarness);
    const texts = await Promise.all(fields.map((field) => field.getTextErrors()));
    return texts.flat();
  }

  it('selects every supplier once the list arrives', async () => {
    const list = await loader.getHarness(MatSelectionListHarness);

    expect(await list.getItems({ selected: true })).toHaveLength(suppliers.length);
  });

  it('does not emit an empty form and shows what is missing', async () => {
    await clickButton('Search');

    expect(emitted).toEqual([]);
    expect(await errorTexts()).toEqual([
      'Choose the port of origin.',
      'Choose the destination port.',
      'Choose the from and to dates.',
    ]);
  });

  it('emits the request for a valid form with the chosen suppliers', async () => {
    await choosePort(0, 'Rotter', /Rotterdam/);
    await choosePort(1, 'china', /Shanghai/);
    await enterDates('12/10/2026', '12/20/2026');
    const list = await loader.getHarness(MatSelectionListHarness);
    await list.deselectItems({ text: 'Coralbay Lines' });

    await clickButton('Search');

    expect(emitted).toEqual([
      {
        fromLocation: 'NLRTM',
        toLocation: 'CNSHA',
        fromDate: '2026-12-10',
        toDate: '2026-12-20',
        supplierIds: ['bluewake', 'driftwood'],
      },
    ]);
  });

  it('rejects a to date before the from date', async () => {
    await choosePort(0, 'Rotter', /Rotterdam/);
    await choosePort(1, 'Shang', /Shanghai/);
    await enterDates('12/20/2026', '12/10/2026');

    await clickButton('Search');

    expect(emitted).toEqual([]);
    expect(await errorTexts()).toEqual(['The to date must not be before the from date.']);
  });

  it('rejects the same port on both sides', async () => {
    await choosePort(0, 'Rotter', /Rotterdam/);
    await choosePort(1, 'Rotter', /Rotterdam/);
    await enterDates('12/10/2026', '12/20/2026');

    await clickButton('Search');

    expect(emitted).toEqual([]);
    expect(await errorTexts()).toEqual(['Destination must differ from origin.']);
  });

  it('rejects an empty supplier selection', async () => {
    await clickButton('Select none');

    await clickButton('Search');

    expect(emitted).toEqual([]);
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Select at least one supplier.',
    );
  });

  it('enables Cancel only while a search is running', async () => {
    const cancel = await loader.getHarness(MatButtonHarness.with({ text: 'Cancel' }));
    expect(await cancel.isDisabled()).toBe(true);

    fixture.componentRef.setInput('running', true);

    expect(await cancel.isDisabled()).toBe(false);
  });
});
