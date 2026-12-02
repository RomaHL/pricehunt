import { FormControl, FormGroup } from '@angular/forms';
import { Port } from '../../../../core/api/locations.api';
import { PortInput } from './search-form.model';
import {
  NO_SUPPLIER_SELECTED,
  PORT_NOT_SELECTED,
  ParentErrorStateMatcher,
  SAME_PORTS,
  atLeastOneSelected,
  differentPorts,
  portSelected,
} from './search-form.validators';

const rotterdam: Port = { code: 'NLRTM', name: 'Rotterdam', country: 'Netherlands' };
const shanghai: Port = { code: 'CNSHA', name: 'Shanghai', country: 'China' };

function routeForm(from: PortInput, to: PortInput) {
  return new FormGroup(
    {
      from: new FormControl<PortInput>(from, { nonNullable: true }),
      to: new FormControl<PortInput>(to, { nonNullable: true }),
    },
    { validators: differentPorts('from', 'to') },
  );
}

describe('portSelected', () => {
  it('accepts a port picked from the list', () => {
    expect(portSelected(new FormControl(rotterdam))).toBeNull();
  });

  it('leaves an empty value to the required validator', () => {
    expect(portSelected(new FormControl(''))).toBeNull();
  });

  it('rejects free text, even a known port code', () => {
    expect(portSelected(new FormControl('NLRTM'))).toEqual({ [PORT_NOT_SELECTED]: true });
  });
});

describe('differentPorts', () => {
  it('rejects the same port on both sides', () => {
    expect(routeForm(rotterdam, { ...rotterdam }).errors).toEqual({ [SAME_PORTS]: true });
  });

  it('accepts two different ports', () => {
    expect(routeForm(rotterdam, shanghai).errors).toBeNull();
  });

  it('does not report while a side is missing or free text', () => {
    expect(routeForm(rotterdam, '').errors).toBeNull();
    expect(routeForm('Rotterdam', rotterdam).errors).toBeNull();
  });
});

describe('atLeastOneSelected', () => {
  it('accepts one or more suppliers', () => {
    expect(atLeastOneSelected(new FormControl(['bluewake']))).toBeNull();
  });

  it('rejects an empty selection', () => {
    expect(atLeastOneSelected(new FormControl([]))).toEqual({ [NO_SUPPLIER_SELECTED]: true });
  });
});

describe('ParentErrorStateMatcher', () => {
  const matcher = new ParentErrorStateMatcher(SAME_PORTS);

  it('shows the parent error on a valid control once it was touched', () => {
    const form = routeForm(rotterdam, rotterdam);

    expect(matcher.isErrorState(form.controls.to, null)).toBe(false);
    form.controls.to.markAsTouched();
    expect(matcher.isErrorState(form.controls.to, null)).toBe(true);
  });

  it('shows nothing when neither the control nor its parent is invalid', () => {
    const form = routeForm(rotterdam, shanghai);
    form.controls.to.markAsTouched();

    expect(matcher.isErrorState(form.controls.to, null)).toBe(false);
  });
});
