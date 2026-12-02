import { ChangeDetectionStrategy, Component, effect, inject, input, output } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { debounceTime } from 'rxjs';
import { SupplierResponseStatus } from '../../../../core/api/history.api';
import { Port } from '../../../../core/api/locations.api';
import { SupplierSummary } from '../../../../core/api/suppliers.api';
import { HistoryFilters, SUPPLIER_RESPONSE_STATUSES } from '../../history-query-params';
import { RESPONSE_STATUS } from '../../lib/history-status';
import { sameFilters, toFilters, toFormValue } from './history-filters.model';

const TYPING_DEBOUNCE_MS = 400;

@Component({
  selector: 'ph-history-filters',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatSelectModule,
  ],
  templateUrl: './history-filters.html',
  styleUrl: './history-filters.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HistoryFiltersForm {
  readonly filters = input.required<HistoryFilters>();
  readonly suppliers = input<readonly SupplierSummary[]>([]);
  readonly ports = input<readonly Port[]>([]);

  readonly filtersChange = output<HistoryFilters>();
  readonly resetRequested = output();

  protected readonly statuses = SUPPLIER_RESPONSE_STATUSES;
  protected readonly statusLabels = RESPONSE_STATUS;

  private readonly formBuilder = inject(NonNullableFormBuilder);

  protected readonly form = this.formBuilder.group({
    dates: this.formBuilder.group({
      start: this.formBuilder.control<Date | null>(null),
      end: this.formBuilder.control<Date | null>(null),
    }),
    supplierIds: this.formBuilder.control<readonly string[]>([]),
    fromLocation: this.formBuilder.control<string | null>(null),
    toLocation: this.formBuilder.control<string | null>(null),
    statuses: this.formBuilder.control<readonly SupplierResponseStatus[]>([]),
  });

  constructor() {
    // The URL is the source of truth: the form follows it without emitting, so writing the
    // current filters back into the form never triggers another navigation.
    effect(() => this.form.setValue(toFormValue(this.filters()), { emitEvent: false }));

    // Typed dates parse at intermediate keystrokes (a year of "202"); waiting for a pause keeps
    // those out of the URL and the browser history.
    this.form.valueChanges
      .pipe(debounceTime(TYPING_DEBOUNCE_MS), takeUntilDestroyed())
      .subscribe(() => {
        const filters = toFilters(this.form.getRawValue());
        if (filters && !sameFilters(filters, this.filters())) {
          this.filtersChange.emit(filters);
        }
      });
  }
}
