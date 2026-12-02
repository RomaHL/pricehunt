import { CurrencyPipe, DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { SecondsPipe } from '../../../../shared/seconds/seconds.pipe';
import { SearchResult } from '../../lib/search-result';

@Component({
  selector: 'ph-result-card',
  imports: [CurrencyPipe, DecimalPipe, MatCardModule, MatIconModule, SecondsPipe],
  templateUrl: './result-card.html',
  styleUrl: './result-card.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResultCard {
  readonly result = input.required<SearchResult>();
  readonly rank = input.required<number>();
  readonly cheapest = input(false);
}
