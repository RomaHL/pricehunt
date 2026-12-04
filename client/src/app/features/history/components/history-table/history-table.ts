import { DatePipe, DecimalPipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterRenderEffect,
  input,
  output,
  viewChild,
} from '@angular/core';
import { MatPaginatorModule, PageEvent } from '@angular/material/paginator';
import { MatSortModule, Sort } from '@angular/material/sort';
import { MatTableModule } from '@angular/material/table';
import { HistoryItem, HistorySortBy } from '../../../../core/api/history.api';
import { HistorySort, PAGE_SIZE_OPTIONS, SORT_COLUMNS } from '../../history-query-params';
import { HistoryPrice } from '../history-price/history-price';
import { HistoryPageChange, toPageChange } from '../../lib/history-view';
import { SecondsPipe } from '../../../../shared/seconds/seconds.pipe';

@Component({
  selector: 'ph-history-table',
  imports: [
    DatePipe,
    DecimalPipe,
    MatPaginatorModule,
    MatSortModule,
    MatTableModule,
    SecondsPipe,
    HistoryPrice,
  ],
  templateUrl: './history-table.html',
  styleUrl: './history-table.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryTable {
  readonly items = input.required<readonly HistoryItem[]>();
  readonly totalCount = input.required<number>();
  readonly sort = input.required<HistorySort>();
  readonly page = input.required<number>();
  readonly pageSize = input.required<number>();

  readonly sortChange = output<HistorySort>();
  readonly pageChange = output<HistoryPageChange>();
  readonly itemSelected = output<HistoryItem>();

  protected readonly columns: readonly HistorySortBy[] = SORT_COLUMNS;
  protected readonly pageSizeOptions = PAGE_SIZE_OPTIONS;

  private readonly scrollContainer = viewChild.required<ElementRef<HTMLElement>>('scrollContainer');

  constructor() {
    afterRenderEffect(() => {
      this.page();
      this.sort();
      this.scrollContainer().nativeElement.scrollTop = 0;
    });
  }

  protected changeSort({ active, direction }: Sort): void {
    const by = SORT_COLUMNS.find((column) => column === active);
    if (by && direction) {
      this.sortChange.emit({ by, direction });
    }
  }

  protected changePage(event: PageEvent): void {
    this.pageChange.emit(toPageChange(event));
  }
}
