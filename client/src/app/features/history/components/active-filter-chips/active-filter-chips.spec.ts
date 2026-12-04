import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatChipSetHarness } from '@angular/material/chips/testing';
import { FilterChip } from '../../lib/filter-chips';
import { ActiveFilterChips } from './active-filter-chips';

const chips: readonly FilterChip[] = [
  { kind: 'dates', key: 'dates', label: 'Dates: 1 Dec – 3 Dec' },
  { kind: 'supplier', key: 'supplier:bluewake', label: 'Bluewake Freight', id: 'bluewake' },
];

describe('ActiveFilterChips', () => {
  let fixture: ComponentFixture<ActiveFilterChips>;
  let loader: HarnessLoader;
  let removed: FilterChip[];

  beforeEach(async () => {
    fixture = TestBed.createComponent(ActiveFilterChips);
    fixture.componentRef.setInput('chips', chips);
    removed = [];
    fixture.componentInstance.chipRemoved.subscribe((chip) => removed.push(chip));
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  it('shows one chip per active filter', async () => {
    const set = await loader.getHarness(MatChipSetHarness);
    const texts = await Promise.all((await set.getChips()).map((chip) => chip.getText()));

    expect(texts).toEqual(['Dates: 1 Dec – 3 Dec', 'Bluewake Freight']);
  });

  it('names each remove button after its filter', () => {
    const buttons = (fixture.nativeElement as HTMLElement).querySelectorAll('button');

    expect([...buttons].map((button) => button.getAttribute('aria-label'))).toEqual([
      'Remove filter Dates: 1 Dec – 3 Dec',
      'Remove filter Bluewake Freight',
    ]);
  });

  it('reports the chip whose remove button was pressed', async () => {
    const [, supplierChip] = await (await loader.getHarness(MatChipSetHarness)).getChips();

    await supplierChip.remove();

    expect(removed).toEqual([chips[1]]);
  });
});
