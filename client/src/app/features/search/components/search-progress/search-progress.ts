import { LowerCasePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { StatusChip } from '../../../../shared/status-chip/status-chip';
import { FINAL_STATUS, isFinal, progressSummary } from '../../lib/search-status';
import { SearchStatus } from '../../search.store';

const PERCENT = 100;

@Component({
  selector: 'ph-search-progress',
  imports: [LowerCasePipe, MatButtonModule, MatProgressBarModule, StatusChip],
  templateUrl: './search-progress.html',
  styleUrl: './search-progress.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchProgress {
  readonly status = input.required<SearchStatus>();
  readonly started = input(false);
  readonly respondedCount = input(0);
  readonly totalCount = input(0);
  readonly failedCount = input(0);
  readonly errorMessage = input<string | null>(null);

  readonly cancelRequested = output();

  protected readonly running = computed(() => this.status() === 'running');
  protected readonly summary = computed(() =>
    progressSummary(this.started(), this.respondedCount(), this.totalCount()),
  );
  protected readonly finalStatus = computed(() => {
    const status = this.status();
    return isFinal(status) ? FINAL_STATUS[status] : null;
  });
  protected readonly percent = computed(() => {
    if (this.finalStatus()) {
      return PERCENT;
    }
    return this.totalCount() > 0 ? (this.respondedCount() / this.totalCount()) * PERCENT : 0;
  });
  protected readonly barMode = computed(() =>
    this.running() && !this.started() ? 'indeterminate' : 'determinate',
  );
}
