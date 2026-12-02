import { Port } from '../../../../core/api/locations.api';
import { SearchRequest } from '../../../../core/api/search.api';
import { SupplierSummary } from '../../../../core/api/suppliers.api';

export type PortInput = Port | string;

export interface SearchFormValue {
  readonly from: PortInput;
  readonly to: PortInput;
  readonly dates: { readonly start: Date | null; readonly end: Date | null };
  readonly supplierIds: readonly string[];
}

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

export function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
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
