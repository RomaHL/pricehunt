import { DatePipe, DecimalPipe } from '@angular/common';
import { HttpErrorResponse, HttpStatusCode } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Observable, catchError, map, of, startWith } from 'rxjs';
import { HistoryApi, SearchDetails } from '../../../../core/api/history.api';
import { parseIsoDate } from '../../../../core/time/local-date';
import { StatusChip } from '../../../../shared/status-chip/status-chip';
import { SEARCH_STATUS } from '../../lib/history-status';
import { SecondsPipe } from '../../../../shared/seconds/seconds.pipe';
import { HistoryPrice } from '../history-price/history-price';

export interface SearchDetailsDialogData {
  readonly searchId: string;
}

type DetailsState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'loaded'; readonly details: SearchDetails }
  | { readonly kind: 'error'; readonly message: string };

export const SEARCH_DETAILS_MESSAGES = {
  notFound: 'This search no longer exists.',
  failed: 'The search could not be loaded.',
} as const;

@Component({
  selector: 'ph-search-details-dialog',
  imports: [
    DatePipe,
    DecimalPipe,
    HistoryPrice,
    MatButtonModule,
    MatDialogModule,
    MatProgressSpinnerModule,
    SecondsPipe,
    StatusChip,
  ],
  templateUrl: './search-details-dialog.html',
  styleUrl: './search-details-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchDetailsDialog {
  private readonly historyApi = inject(HistoryApi);
  private readonly data = inject<SearchDetailsDialogData>(MAT_DIALOG_DATA);

  protected readonly searchStatus = SEARCH_STATUS;
  protected readonly parseDay = parseIsoDate;
  protected readonly state = toSignal(this.load(), { requireSync: true });

  private load(): Observable<DetailsState> {
    return this.historyApi.getSearch(this.data.searchId).pipe(
      map((details): DetailsState => ({ kind: 'loaded', details })),
      catchError((error: unknown) =>
        of<DetailsState>({
          kind: 'error',
          message:
            error instanceof HttpErrorResponse && error.status === HttpStatusCode.NotFound
              ? SEARCH_DETAILS_MESSAGES.notFound
              : SEARCH_DETAILS_MESSAGES.failed,
        }),
      ),
      startWith<DetailsState>({ kind: 'loading' }),
    );
  }
}
