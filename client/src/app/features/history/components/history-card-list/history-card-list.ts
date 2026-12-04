import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  computed,
  input,
  output,
  viewChild,
} from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSelectChange, MatSelectModule } from '@angular/material/select';
import { HistoryItem } from '../../../../core/api/history.api';
import { HistorySort, PAGE_SIZE_OPTIONS } from '../../history-query-params';
import { HistoryPrice } from '../history-price/history-price';
import { HistoryPageChange, SORT_OPTIONS, sortKey, toPageChange } from '../../lib/history-view';
import { SecondsPipe } from '../../../../shared/seconds/seconds.pipe';

@Component({
  selector: 'ph-history-card-list',
  imports: [
    DatePipe,
    DecimalPipe,
    MatCardModule,
    MatFormFieldModule,
    MatPaginatorModule,
    MatSelectModule,
    SecondsPipe,
    HistoryPrice,
  ],
  templateUrl: './history-card-list.html',
  styleUrl: './history-card-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryCardList {
  readonly items = input.required<readonly HistoryItem[]>();
  readonly totalCount = input.required<number>();
  readonly sort = input.required<HistorySort>();
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();

  readonly sortChange = output<HistorySort>();
  readonly pageChange = output<HistoryPageChange>();
  readonly itemSelected = output<HistoryItem>();

  protected readonly sortOptions = SORT_OPTIONS;
  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;
  protected readonly selectedSortKey = computed(() => sortKey(this.sort()));

  private readonly top = viewChild.required('top', { read: ElementRef<HTMLElement> });

  constructor() {
    afterRenderEffect(() => {
      this.page();
      this.sort();
      this.revealTopIfScrolledPast();
    });
  }

  private revealTopIfScrolledPast(): void {
    const top: HTMLElement = this.top().nativeElement;
    const coveredByToolbar = parseFloat(getComputedStyle(top).scrollMarginBlockStart) || 0;
    if (top.getBoundingClientRect().top < coveredByToolbar) {
      top.scrollIntoView({ block: 'start' });
    }
  }

  protected changeSort(event: MatSelectChange<string>): void {
    const option = SORT_OPTIONS.find(({ key }) => key === event.value);
    if (option) {
      this.sortChange.emit(option.sort);
    }
  }

  protected changePage(event: PageEvent): void {
    this.pageChange.emit(toPageChange(event));
  }
}
