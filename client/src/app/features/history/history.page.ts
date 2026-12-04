import { BreakpointObserver } from '@angular/cdk/layout';
import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  LOCALE_ID,
  Signal,
  computed,
  inject,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatDialog } from '@angular/material/dialog';
import { MatExpansionModule } from '@angular/material/expansion';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute } from '@angular/router';
import { map } from 'rxjs';
import { HistoryItem } from '../../core/api/history.api';
import { LocationsApi } from '../../core/api/locations.api';
import { orEmptyList } from '../../core/api/or-empty-list';
import { SuppliersApi } from '../../core/api/suppliers.api';
import { COMPACT_MEDIA_QUERY, PHONE_MEDIA_QUERY } from '../../core/layout/breakpoints';
import { parseIsoDate } from '../../core/time/local-date';
import { ActiveFilterChips } from './components/active-filter-chips/active-filter-chips';
import { HistoryCardList } from './components/history-card-list/history-card-list';
import { HistoryFiltersForm } from './components/history-filters/history-filters';
import { HistoryTable } from './components/history-table/history-table';
import {
  SearchDetailsDialog,
  SearchDetailsDialogData,
} from './components/search-details-dialog/search-details-dialog';
import { HistoryStore } from './history.store';
import { filterChips } from './lib/filter-chips';

const DETAILS_DIALOG_WIDTH = '560px';
const DETAILS_DIALOG_MAX_WIDTH = '95vw';

@Component({
  selector: 'ph-history-page',
  imports: [
    ActiveFilterChips,
    DatePipe,
    HistoryCardList,
    HistoryFiltersForm,
    HistoryTable,
    MatExpansionModule,
    MatProgressBarModule,
    NgTemplateOutlet,
  ],
  templateUrl: './history.page.html',
  styleUrl: './history.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryPage {
  protected readonly store = inject(HistoryStore);
  private readonly dialog = inject(MatDialog);
  private readonly breakpoints = inject(BreakpointObserver);

  protected readonly parseDay = parseIsoDate;
  protected readonly locations = toSignal(orEmptyList(inject(LocationsApi).getAll(), 'locations'), {
    initialValue: [],
  });
  protected readonly suppliers = toSignal(orEmptyList(inject(SuppliersApi).getAll(), 'suppliers'), {
    initialValue: [],
  });
  private readonly locale = inject(LOCALE_ID);
  protected readonly chips = computed(() =>
    filterChips(this.store.query().filters, this.store.defaultFilters(), {
      suppliers: this.suppliers(),
      ports: this.locations(),
      locale: this.locale,
    }),
  );
  protected readonly phone = this.matches(PHONE_MEDIA_QUERY);
  protected readonly compact = this.matches(COMPACT_MEDIA_QUERY);

  constructor() {
    this.store.connect(inject(ActivatedRoute), inject(DestroyRef));
  }

  private matches(query: string): Signal<boolean> {
    return toSignal(this.breakpoints.observe(query).pipe(map((state) => state.matches)), {
      initialValue: this.breakpoints.isMatched(query),
    });
  }

  protected openDetails(item: HistoryItem): void {
    this.dialog.open<SearchDetailsDialog, SearchDetailsDialogData>(SearchDetailsDialog, {
      data: { searchId: item.searchId },
      width: DETAILS_DIALOG_WIDTH,
      maxWidth: DETAILS_DIALOG_MAX_WIDTH,
    });
  }
}
