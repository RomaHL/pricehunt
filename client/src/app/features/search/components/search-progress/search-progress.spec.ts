import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { MatButtonHarness } from '@angular/material/button/testing';
import { MatProgressBarHarness } from '@angular/material/progress-bar/testing';
import { SearchStatus } from '../../search.store';
import { SearchProgress } from './search-progress';

describe('SearchProgress', () => {
  let fixture: ComponentFixture<SearchProgress>;
  let loader: HarnessLoader;

  beforeEach(async () => {
    fixture = TestBed.createComponent(SearchProgress);
    fixture.componentRef.setInput('status', 'running');
    loader = TestbedHarnessEnvironment.loader(fixture);
    await fixture.whenStable();
  });

  async function setInputs(inputs: Record<string, unknown>) {
    Object.entries(inputs).forEach(([name, value]) => fixture.componentRef.setInput(name, value));
    await fixture.whenStable();
  }

  function liveText(): string {
    const region = (fixture.nativeElement as HTMLElement).querySelector('[aria-live="polite"]');
    return (region?.textContent ?? '').replace(/\s+/g, ' ').trim();
  }

  function chipText(): string | null {
    const chip = (fixture.nativeElement as HTMLElement).querySelector('ph-status-chip');
    return chip ? (chip.textContent ?? '').replace(/\s+/g, ' ').trim() : null;
  }

  it('waits for the search to start with an indeterminate bar', async () => {
    const bar = await loader.getHarness(MatProgressBarHarness);

    expect(liveText()).toBe('Starting search…');
    expect(await bar.getMode()).toBe('indeterminate');
  });

  it('names the status region and the progress bar differently', () => {
    const element = fixture.nativeElement as HTMLElement;

    expect(element.querySelector('section')?.getAttribute('aria-label')).toBe('Search status');
    expect(element.querySelector('mat-progress-bar')?.getAttribute('aria-label')).toBe(
      'Search progress',
    );
  });

  it('announces how many suppliers responded and how many failed', async () => {
    await setInputs({ started: true, respondedCount: 5, totalCount: 7, failedCount: 1 });
    const bar = await loader.getHarness(MatProgressBarHarness);

    expect(liveText()).toBe('5 of 7 suppliers responded, 1 failed');
    expect(await bar.getMode()).toBe('determinate');
    expect(await bar.getValue()).toBeCloseTo((5 / 7) * 100);
    expect(chipText()).toBeNull();
  });

  it.each<SearchStatus>(['completed', 'timedOut', 'cancelled', 'error'])(
    'fills the bar once the search is %s, even if suppliers did not respond',
    async (status) => {
      await setInputs({ status, started: true, respondedCount: 4, totalCount: 7, failedCount: 1 });
      const bar = await loader.getHarness(MatProgressBarHarness);

      expect(await bar.getMode()).toBe('determinate');
      expect(await bar.getValue()).toBe(100);
      expect(liveText()).toContain('4 of 7 suppliers responded, 1 failed');
    },
  );

  it.each<[SearchStatus, string, string]>([
    ['completed', 'Completed', 'Search completed. 7 of 7 suppliers responded'],
    ['timedOut', 'Timed out', 'Search timed out. 7 of 7 suppliers responded'],
    ['cancelled', 'Cancelled', 'Search cancelled. 7 of 7 suppliers responded'],
  ])('shows the final %s status as a chip and announces it', async (status, chip, announced) => {
    await setInputs({ status, started: true, respondedCount: 7, totalCount: 7 });

    expect(chipText()).toContain(chip);
    expect(liveText()).toBe(announced);
  });

  it('shows an error message when the search failed', async () => {
    await setInputs({ status: 'error', errorMessage: 'The search could not be completed.' });

    const alert = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('The search could not be completed.');
    expect(chipText()).toContain('Failed');
  });

  it('shows Cancel only while running and emits when clicked', async () => {
    let cancelled = 0;
    fixture.componentInstance.cancelRequested.subscribe(() => cancelled++);
    const cancel = await loader.getHarness(MatButtonHarness.with({ text: 'Cancel' }));

    await cancel.click();
    expect(cancelled).toBe(1);

    await setInputs({ status: 'completed' });
    expect(await loader.getAllHarnesses(MatButtonHarness.with({ text: 'Cancel' }))).toEqual([]);
  });
});
