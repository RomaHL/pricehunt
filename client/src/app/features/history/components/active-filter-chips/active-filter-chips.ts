import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';
import { FilterChip } from '../../lib/filter-chips';

@Component({
  selector: 'ph-active-filter-chips',
  imports: [MatChipsModule, MatIconModule],
  templateUrl: './active-filter-chips.html',
  styleUrl: './active-filter-chips.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ActiveFilterChips {
  readonly chips = input.required<readonly FilterChip[]>();

  readonly chipRemoved = output<FilterChip>();
}
