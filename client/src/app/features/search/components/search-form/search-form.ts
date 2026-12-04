import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  input,
  output,
} from '@angular/core';
import { outputFromObservable, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { MatButtonModule } from '@angular/material/button';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Port } from '../../../../core/api/locations.api';
import { SearchRequest } from '../../../../core/api/search.api';
import { SupplierSummary } from '../../../../core/api/suppliers.api';
import { map } from 'rxjs';
import {
  ALL_SUPPLIERS_OPTION,
  PortInput,
  SearchFormValue,
  displayPort,
  filterPorts,
  fromSupplierSelectValue,
  supplierSummary,
  toSearchRequest,
  toSupplierSelectValue,
} from './search-form.model';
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
    MatSelectModule,
  ],
  templateUrl: './search-form.html',
  styleUrl: './search-form.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchForm implements OnInit {
  readonly locations = input<readonly Port[]>([]);
  readonly suppliers = input<readonly SupplierSummary[]>([]);
  readonly draft = input<SearchFormValue | null>(null);

  readonly searchRequested = output<SearchRequest>();

  protected readonly errors = { PORT_NOT_SELECTED, SAME_PORTS, NO_SUPPLIER_SELECTED };
  protected readonly displayPort = displayPort;
  protected readonly toErrorStateMatcher = new ParentErrorStateMatcher(SAME_PORTS);
  protected readonly allSuppliersOption = ALL_SUPPLIERS_OPTION;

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

  readonly draftChange = outputFromObservable<SearchFormValue>(
    this.form.valueChanges.pipe(map(() => this.form.getRawValue())),
  );

  protected readonly fromOptions = computed(() => filterPorts(this.locations(), this.fromInput()));
  protected readonly toOptions = computed(() => filterPorts(this.locations(), this.toInput()));

  protected readonly supplierSelect = this.formBuilder.control<readonly string[]>(
    [],
    atLeastOneSelected,
  );
  private readonly selectedSupplierIds = toSignal(this.form.controls.supplierIds.valueChanges, {
    initialValue: this.form.controls.supplierIds.value,
  });
  protected readonly supplierSummary = computed(() =>
    supplierSummary(this.selectedSupplierIds(), this.suppliers()),
  );

  constructor() {
    effect(() => {
      const supplierIds = this.form.controls.supplierIds;
      if (supplierIds.pristine) {
        this.setSuppliers(this.allSupplierIds());
      }
    });
  }

  ngOnInit(): void {
    const draft = this.draft();
    if (!draft) {
      return;
    }
    const { supplierIds, ...rest } = draft;
    this.form.patchValue(rest);
    if (supplierIds.length > 0) {
      this.setSuppliers(supplierIds);
      this.form.controls.supplierIds.markAsDirty();
    }
  }

  // Runs after the select has written its new value but before supplierIds changes,
  // so supplierIds still holds the previous selection to tell a Select all click apart.
  protected changeSuppliers(selectValue: readonly string[]): void {
    const supplierIds = this.form.controls.supplierIds;
    this.setSuppliers(
      fromSupplierSelectValue(selectValue, supplierIds.value, this.allSupplierIds()),
    );
    supplierIds.markAsDirty();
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
    this.form.controls.supplierIds.setValue(ids);
    this.supplierSelect.setValue(toSupplierSelectValue(ids, this.allSupplierIds()));
  }
}
