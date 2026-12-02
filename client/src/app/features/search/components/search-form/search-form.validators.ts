import {
  AbstractControl,
  FormGroupDirective,
  NgForm,
  ValidationErrors,
  ValidatorFn,
} from '@angular/forms';
import { ErrorStateMatcher } from '@angular/material/core';
import { isPort } from './search-form.model';

export const PORT_NOT_SELECTED = 'portNotSelected';
export const SAME_PORTS = 'samePorts';
export const NO_SUPPLIER_SELECTED = 'noSupplierSelected';

export const portSelected: ValidatorFn = (control): ValidationErrors | null =>
  control.value === '' || isPort(control.value) ? null : { [PORT_NOT_SELECTED]: true };

export function differentPorts(fromKey: string, toKey: string): ValidatorFn {
  return (group): ValidationErrors | null => {
    const from: unknown = group.get(fromKey)?.value;
    const to: unknown = group.get(toKey)?.value;
    return isPort(from) && isPort(to) && from.code === to.code ? { [SAME_PORTS]: true } : null;
  };
}

export const atLeastOneSelected: ValidatorFn = (control): ValidationErrors | null =>
  Array.isArray(control.value) && control.value.length > 0
    ? null
    : { [NO_SUPPLIER_SELECTED]: true };

export class ParentErrorStateMatcher implements ErrorStateMatcher {
  constructor(private readonly parentErrorKey: string) {}

  isErrorState(control: AbstractControl | null, form: FormGroupDirective | NgForm | null): boolean {
    if (!control) {
      return false;
    }
    const interacted = control.touched || (form?.submitted ?? false);
    const parentError = control.parent?.hasError(this.parentErrorKey) ?? false;
    return interacted && (control.invalid || parentError);
  }
}
