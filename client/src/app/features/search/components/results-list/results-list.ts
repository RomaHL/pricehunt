import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { FlipListDirective } from '../../lib/flip-list.directive';
import { SearchResult } from '../../lib/search-result';
import { ResultCard } from '../result-card/result-card';

@Component({
  selector: 'ph-results-list',
  imports: [FlipListDirective, ResultCard],
  templateUrl: './results-list.html',
  styleUrl: './results-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResultsList {
  readonly results = input.required<readonly SearchResult[]>();
  readonly finished = input(false);
}
