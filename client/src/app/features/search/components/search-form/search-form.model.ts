import { Port } from '../../../../core/api/locations.api';
import { SearchRequest } from '../../../../core/api/search.api';
import { SupplierSummary } from '../../../../core/api/suppliers.api';
import { toIsoDate } from '../../../../core/time/local-date';

export type PortInput = Port | string;

export interface SearchFormValue {
  readonly from: PortInput;
  readonly to: PortInput;
  readonly dates: { readonly start: Date | null; readonly end: Date | null };
  readonly supplierIds: readonly string[];
}

export const ALL_SUPPLIERS_OPTION = '*all-suppliers';

export function isPort(value: unknown): value is Port {
  return typeof value === 'object' && value !== null && 'code' in value;
}

export function displayPort(value: PortInput | null): string {
  if (!value) {
    return '';
  }
  return isPort(value) ? `${value.name} (${value.code})` : value;
}

export function filterPorts(ports: readonly Port[], input: PortInput): readonly Port[] {
  const query = (isPort(input) ? input.name : input).trim().toLowerCase();
  if (!query) {
    return ports;
  }
  return ports.filter((port) =>
    [port.code, port.name, port.country].some((text) => text.toLowerCase().includes(query)),
  );
}

export function toSearchRequest(
  value: SearchFormValue,
  suppliers: readonly SupplierSummary[],
): SearchRequest | null {
  const { from, to, dates } = value;
  if (!isPort(from) || !isPort(to) || !dates.start || !dates.end) {
    return null;
  }

  return {
    fromLocation: from.code,
    toLocation: to.code,
    fromDate: toIsoDate(dates.start),
    toDate: toIsoDate(dates.end),
    supplierIds: suppliers
      .filter((supplier) => value.supplierIds.includes(supplier.id))
      .map((supplier) => supplier.id),
  };
}

export function allSelected(selectedIds: readonly string[], allIds: readonly string[]): boolean {
  return allIds.length > 0 && allIds.every((id) => selectedIds.includes(id));
}

export function toSupplierSelectValue(
  selectedIds: readonly string[],
  allIds: readonly string[],
): readonly string[] {
  return allSelected(selectedIds, allIds) ? [ALL_SUPPLIERS_OPTION, ...selectedIds] : selectedIds;
}

export function fromSupplierSelectValue(
  selectValue: readonly string[],
  previousIds: readonly string[],
  allIds: readonly string[],
): readonly string[] {
  const allOptionChecked = selectValue.includes(ALL_SUPPLIERS_OPTION);
  if (allOptionChecked !== allSelected(previousIds, allIds)) {
    return allOptionChecked ? allIds : [];
  }
  return selectValue.filter((id) => id !== ALL_SUPPLIERS_OPTION);
}

export function supplierSummary(
  selectedIds: readonly string[],
  suppliers: readonly SupplierSummary[],
): string {
  const allIds = suppliers.map((supplier) => supplier.id);
  if (allSelected(selectedIds, allIds)) {
    return 'All suppliers';
  }
  return suppliers
    .filter((supplier) => selectedIds.includes(supplier.id))
    .map((supplier) => supplier.name)
    .join(', ');
}
