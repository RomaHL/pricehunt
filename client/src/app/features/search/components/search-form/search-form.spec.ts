import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatAutocompleteHarness } from '@angular/material/autocomplete/testing';
import { MatButtonHarness } from '@angular/material/button/testing';
import { provideNativeDateAdapter } from '@angular/material/core';
import { MatDateRangeInputHarness } from '@angular/material/datepicker/testing';
import { MatFormFieldHarness } from '@angular/material/form-field/testing';
import { MatSelectHarness } from '@angular/material/select/testing';
import { Port } from '../../../../core/api/locations.api';
import { SearchRequest } from '../../../../core/api/search.api';
import { SupplierSummary } from '../../../../core/api/suppliers.api';
import { SearchForm } from './search-form';
import { SearchFormValue } from './search-form.model';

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
  let drafts: SearchFormValue[];

  async function createForm(draft: SearchFormValue | null = null) {
    fixture = TestBed.createComponent(SearchForm);
    fixture.componentRef.setInput('locations', ports);
    fixture.componentRef.setInput('suppliers', suppliers);
    fixture.componentRef.setInput('draft', draft);
    emitted = [];
    drafts = [];
    fixture.componentInstance.searchRequested.subscribe((request) => emitted.push(request));
    fixture.componentInstance.draftChange.subscribe((value) => drafts.push(value));
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  }

  beforeEach(async () => {
    TestBed.configureTestingModule({
      imports: [SearchForm],
      providers: [provideNativeDateAdapter()],
    });
    await createForm();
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

  async function supplierSelect(): Promise<MatSelectHarness> {
    return loader.getHarness(MatSelectHarness);
  }

  async function errorTexts(): Promise<string[]> {
    const fields = await loader.getAllHarnesses(MatFormFieldHarness);
    const texts = await Promise.all(fields.map((field) => field.getTextErrors()));
    return texts.flat();
  }

  it('selects every supplier once the list arrives', async () => {
    const select = await supplierSelect();
    await select.open();

    expect(await select.getValueText()).toBe('All suppliers');
    expect(await select.getOptions({ isSelected: true })).toHaveLength(suppliers.length + 1);
  });

  it('clears and restores every supplier with Select all', async () => {
    const select = await supplierSelect();
    await select.open();

    await select.clickOptions({ text: 'Select all' });
    expect(await select.getOptions({ isSelected: true })).toHaveLength(0);

    await select.clickOptions({ text: 'Coralbay Lines' });
    expect(await select.getValueText()).toBe('Coralbay Lines');

    await select.clickOptions({ text: 'Select all' });
    expect(await select.getValueText()).toBe('All suppliers');
    expect(await select.getOptions({ isSelected: true })).toHaveLength(suppliers.length + 1);
  });

  it('checks Select all again once the last missing supplier is ticked', async () => {
    const select = await supplierSelect();
    await select.open();
    await select.clickOptions({ text: 'Driftwood Cargo' });

    expect(await (await select.getOptions({ text: 'Select all' }))[0].isSelected()).toBe(false);
    expect(await select.getValueText()).toBe('Bluewake Freight, Coralbay Lines');

    await select.clickOptions({ text: 'Driftwood Cargo' });
    expect(await (await select.getOptions({ text: 'Select all' }))[0].isSelected()).toBe(true);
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
    const select = await supplierSelect();
    await select.open();
    await select.clickOptions({ text: 'Coralbay Lines' });
    await select.close();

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
    const select = await supplierSelect();
    await select.open();
    await select.clickOptions({ text: 'Select all' });
    await select.close();

    await clickButton('Search');

    expect(emitted).toEqual([]);
    expect(await errorTexts()).toContain('Select at least one supplier.');
  });

  it('fills the form from a saved draft and keeps its suppliers', async () => {
    await createForm({
      from: ports[0],
      to: ports[1],
      dates: { start: new Date(2026, 11, 10), end: new Date(2026, 11, 20) },
      supplierIds: ['coralbay'],
    });
    const autocompletes = await loader.getAllHarnesses(MatAutocompleteHarness);

    expect(await autocompletes[0].getValue()).toBe('Rotterdam (NLRTM)');
    expect(await autocompletes[1].getValue()).toBe('Shanghai (CNSHA)');
    expect(await (await supplierSelect()).getValueText()).toBe('Coralbay Lines');

    await clickButton('Search');

    expect(emitted).toEqual([
      {
        fromLocation: 'NLRTM',
        toLocation: 'CNSHA',
        fromDate: '2026-12-10',
        toDate: '2026-12-20',
        supplierIds: ['coralbay'],
      },
    ]);
  });

  it('selects every supplier when the draft was saved before the list arrived', async () => {
    await createForm({ from: '', to: '', dates: { start: null, end: null }, supplierIds: [] });

    expect(await (await supplierSelect()).getValueText()).toBe('All suppliers');
  });

  it('reports every change as a draft', async () => {
    await choosePort(0, 'Rotter', /Rotterdam/);

    expect(drafts.at(-1)).toEqual({
      from: ports[0],
      to: '',
      dates: { start: null, end: null },
      supplierIds: suppliers.map((supplier) => supplier.id),
    });
  });
});
