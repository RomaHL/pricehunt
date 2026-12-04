import { formatDate } from '@angular/common';
import { SupplierResponseStatus } from '../../../core/api/history.api';
import { Port } from '../../../core/api/locations.api';
import { SupplierSummary } from '../../../core/api/suppliers.api';
import { parseIsoDate } from '../../../core/time/local-date';
import { HistoryFilters } from '../history-query-params';
import { RESPONSE_STATUS } from './history-status';

const CHIP_DATE_FORMAT = 'd MMM';

export type FilterChip =
  | { readonly kind: 'dates'; readonly key: string; readonly label: string }
  | { readonly kind: 'fromLocation'; readonly key: string; readonly label: string }
  | { readonly kind: 'toLocation'; readonly key: string; readonly label: string }
  | { readonly kind: 'supplier'; readonly key: string; readonly label: string; readonly id: string }
  | {
      readonly kind: 'status';
      readonly key: string;
      readonly label: string;
      readonly status: SupplierResponseStatus;
    };

export interface FilterChipNames {
  readonly suppliers: readonly SupplierSummary[];
  readonly ports: readonly Port[];
  readonly locale: string;
}

export function filterChips(
  filters: HistoryFilters,
  defaults: HistoryFilters,
  names: FilterChipNames,
): readonly FilterChip[] {
  const chips: FilterChip[] = [];
  if (filters.startDay !== defaults.startDay || filters.endDay !== defaults.endDay) {
    chips.push({
      kind: 'dates',
      key: 'dates',
      label: `Dates: ${dateRange(filters, names.locale)}`,
    });
  }
  if (filters.fromLocation) {
    const label = `From: ${portName(filters.fromLocation, names.ports)}`;
    chips.push({ kind: 'fromLocation', key: 'fromLocation', label });
  }
  if (filters.toLocation) {
    const label = `To: ${portName(filters.toLocation, names.ports)}`;
    chips.push({ kind: 'toLocation', key: 'toLocation', label });
  }
  for (const id of filters.supplierIds) {
    const label = names.suppliers.find((supplier) => supplier.id === id)?.name ?? id;
    chips.push({ kind: 'supplier', key: `supplier:${id}`, label, id });
  }
  for (const status of filters.statuses) {
    const label = `Status: ${RESPONSE_STATUS[status].label}`;
    chips.push({ kind: 'status', key: `status:${status}`, label, status });
  }
  return chips;
}

export function withoutChip(
  filters: HistoryFilters,
  chip: FilterChip,
  defaults: HistoryFilters,
): HistoryFilters {
  switch (chip.kind) {
    case 'dates':
      return { ...filters, startDay: defaults.startDay, endDay: defaults.endDay };
    case 'fromLocation':
      return { ...filters, fromLocation: defaults.fromLocation };
    case 'toLocation':
      return { ...filters, toLocation: defaults.toLocation };
    case 'supplier':
      return { ...filters, supplierIds: filters.supplierIds.filter((id) => id !== chip.id) };
    case 'status':
      return { ...filters, statuses: filters.statuses.filter((status) => status !== chip.status) };
  }
}

function dateRange(filters: HistoryFilters, locale: string): string {
  const format = (day: string) => {
    const date = parseIsoDate(day);
    return date ? formatDate(date, CHIP_DATE_FORMAT, locale) : day;
  };
  return `${format(filters.startDay)} – ${format(filters.endDay)}`;
}

function portName(code: string, ports: readonly Port[]): string {
  const port = ports.find((candidate) => candidate.code === code);
  return port ? `${port.name} (${port.code})` : code;
}
