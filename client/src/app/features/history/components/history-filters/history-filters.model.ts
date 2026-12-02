import { SupplierResponseStatus } from '../../../../core/api/history.api';
import { parseIsoDate, toIsoDate } from '../../../../core/time/local-date';
import { HistoryFilters } from '../../history-query-params';

export interface HistoryFiltersFormValue {
  readonly dates: { readonly start: Date | null; readonly end: Date | null };
  readonly supplierIds: readonly string[];
  readonly fromLocation: string | null;
  readonly toLocation: string | null;
  readonly statuses: readonly SupplierResponseStatus[];
}

export function toFormValue(filters: HistoryFilters): HistoryFiltersFormValue {
  return {
    dates: { start: parseIsoDate(filters.startDay), end: parseIsoDate(filters.endDay) },
    supplierIds: filters.supplierIds,
    fromLocation: filters.fromLocation,
    toLocation: filters.toLocation,
    statuses: filters.statuses,
  };
}

export function toFilters(value: HistoryFiltersFormValue): HistoryFilters | null {
  const { start, end } = value.dates;
  if (!start || !end || start > end) {
    return null;
  }
  return {
    startDay: toIsoDate(start),
    endDay: toIsoDate(end),
    supplierIds: value.supplierIds,
    fromLocation: value.fromLocation,
    toLocation: value.toLocation,
    statuses: value.statuses,
  };
}

export function sameFilters(a: HistoryFilters, b: HistoryFilters): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}
