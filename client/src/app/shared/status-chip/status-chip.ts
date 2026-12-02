import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { MatChipsModule } from '@angular/material/chips';
import { MatIconModule } from '@angular/material/icon';

export type StatusTone = 'success' | 'warning' | 'error' | 'neutral';

@Component({
  selector: 'ph-status-chip',
  imports: [MatChipsModule, MatIconModule],
  template: `
    <mat-chip-set>
      <mat-chip [class]="'chip chip--' + tone()" disableRipple>
        <mat-icon matChipAvatar aria-hidden="true">{{ icon() }}</mat-icon>
        {{ label() }}
      </mat-chip>
    </mat-chip-set>
  `,
  styleUrl: './status-chip.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusChip {
  readonly label = input.required<string>();
  readonly icon = input.required<string>();
  readonly tone = input<StatusTone>('neutral');
}
