import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatListModule } from '@angular/material/list';
import { Port } from '../../../../core/api/locations.api';
import { SearchRequest } from '../../../../core/api/search.api';
import { SupplierSummary } from '../../../../core/api/suppliers.api';
import { PortInput, displayPort, filterPorts, toSearchRequest } from './search-form.model';
import {
  NO_SUPPLIER_SELECTED,
  PORT_NOT_SELECTED,
  ParentErrorStateMatcher,
  SAME_PORTS,
  atLeastOneSelected,
  differentPorts,
  portSelected,
} from './search-form.validators';

@Component({
  selector: 'ph-search-form',
  imports: [
    ReactiveFormsModule,
    MatAutocompleteModule,
    MatButtonModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatListModule,
  ],
  templateUrl: './search-form.html',
  styleUrl: './search-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchForm {
  readonly locations = input<readonly Port[]>([]);
  readonly suppliers = input<readonly SupplierSummary[]>([]);
  readonly running = input(false);

  readonly searchRequested = output<SearchRequest>();
  readonly cancelRequested = output();

  protected readonly errors = { PORT_NOT_SELECTED, SAME_PORTS, NO_SUPPLIER_SELECTED };
  protected readonly displayPort = displayPort;
  protected readonly toErrorStateMatcher = new ParentErrorStateMatcher(SAME_PORTS);

  private readonly formBuilder = inject(NonNullableFormBuilder);

  protected readonly form = this.formBuilder.group(
    {
      from: this.formBuilder.control<PortInput>('', [Validators.required, portSelected]),
      to: this.formBuilder.control<PortInput>('', [Validators.required, portSelected]),
      dates: this.formBuilder.group({
        start: this.formBuilder.control<Date | null>(null, Validators.required),
        end: this.formBuilder.control<Date | null>(null, Validators.required),
      }),
      supplierIds: this.formBuilder.control<readonly string[]>([], atLeastOneSelected),
    },
    { validators: differentPorts('from', 'to') },
  );

  private readonly fromInput = toSignal(this.form.controls.from.valueChanges, { initialValue: '' });
  private readonly toInput = toSignal(this.form.controls.to.valueChanges, { initialValue: '' });

  protected readonly fromOptions = computed(() => filterPorts(this.locations(), this.fromInput()));
  protected readonly toOptions = computed(() => filterPorts(this.locations(), this.toInput()));

  constructor() {
    effect(() => {
      const supplierIds = this.form.controls.supplierIds;
      if (supplierIds.pristine) {
        supplierIds.setValue(this.allSupplierIds());
      }
    });
  }

  protected selectAllSuppliers(): void {
    this.setSuppliers(this.allSupplierIds());
  }

  protected selectNoSuppliers(): void {
    this.setSuppliers([]);
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const request = toSearchRequest(this.form.getRawValue(), this.suppliers());
    if (request) {
      this.searchRequested.emit(request);
    }
  }

  private allSupplierIds(): readonly string[] {
    return this.suppliers().map((supplier) => supplier.id);
  }

  private setSuppliers(ids: readonly string[]): void {
    const supplierIds = this.form.controls.supplierIds;
    supplierIds.setValue(ids);
    supplierIds.markAsDirty();
    supplierIds.markAsTouched();
  }
}
