import { CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { HistoryItem } from '../../../../core/api/history.api';
import { StatusChip } from '../../../../shared/status-chip/status-chip';
import { RESPONSE_STATUS } from '../../lib/history-status';

@Component({
  selector: 'ph-history-price',
  imports: [CurrencyPipe, StatusChip],
  template: `
    @if (item().price !== null) {
      {{ item().price | currency: item().currency ?? undefined }}
    } @else {
      <ph-status-chip [label]="status().label" [icon]="status().icon" [tone]="status().tone" />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryPrice {
  readonly item = input.required<Pick<HistoryItem, 'status' | 'price' | 'currency'>>();

  protected readonly status = computed(() => RESPONSE_STATUS[this.item().status]);
}
