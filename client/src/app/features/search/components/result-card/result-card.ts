import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { SearchResult } from '../../lib/search-result';

const MS_PER_SECOND = 1000;

@Component({
  selector: 'ph-result-card',
  imports: [CurrencyPipe, DecimalPipe, MatCardModule, MatIconModule],
  templateUrl: './result-card.html',
  styleUrl: './result-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResultCard {
  readonly result = input.required<SearchResult>();
  readonly rank = input.required<number>();
  readonly cheapest = input(false);

  protected readonly responseTimeSeconds = computed(
    () => this.result().responseTimeMs / MS_PER_SECOND,
  );
}
