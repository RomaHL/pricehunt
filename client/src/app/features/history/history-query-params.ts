import { ParamMap, Params } from '@angular/router';
import {
  HistoryRequest,
  HistorySortBy,
  SortDirection,
  SupplierResponseStatus,
} from '../../core/api/history.api';
import { addDays, parseIsoDate, startOfDay, toIsoDate } from '../../core/time/local-date';

export interface HistoryFilters {
  readonly startDay: string;
  readonly endDay: string;
  readonly supplierIds: readonly string[];
  readonly fromLocation: string | null;
  readonly toLocation: string | null;
  readonly statuses: readonly SupplierResponseStatus[];
}

export interface HistorySort {
  readonly by: HistorySortBy;
  readonly direction: SortDirection;
}

export interface HistoryQuery {
  readonly filters: HistoryFilters;
  readonly sort: HistorySort;
  readonly page: number;
  readonly pageSize: number;
}

export const FIRST_PAGE = 1;
export const PAGE_SIZE_OPTIONS: readonly number[] = [10, 20, 50, 100];
export const DEFAULT_PAGE_SIZE = 20;
export const DEFAULT_RANGE_DAYS = 7;
export const DEFAULT_SORT: HistorySort = { by: 'date', direction: 'desc' };
export const SORT_COLUMNS: readonly HistorySortBy[] = [
  'date',
  'route',
  'supplier',
  'price',
  'responseTime',
];
export const SUPPLIER_RESPONSE_STATUSES: readonly SupplierResponseStatus[] = [
  'Succeeded',
  'Failed',
  'NoResponse',
];

const SORT_DIRECTIONS: readonly SortDirection[] = ['asc', 'desc'];
const LOCATION_CODE = /^[A-Z0-9]{5}$/;
const POSITIVE_INTEGER = /^[1-9]\d*$/;

const PARAM = {
  startDate: 'startDate',
  endDate: 'endDate',
  supplierIds: 'supplierIds',
  fromLocation: 'fromLocation',
  toLocation: 'toLocation',
  statuses: 'statuses',
  sortBy: 'sortBy',
  sortDirection: 'sortDirection',
  page: 'page',
  pageSize: 'pageSize',
} as const;

export function defaultFilters(today: Date): HistoryFilters {
  const endDay = startOfDay(today);
  return {
    startDay: toIsoDate(addDays(endDay, 1 - DEFAULT_RANGE_DAYS)),
    endDay: toIsoDate(endDay),
    supplierIds: [],
    fromLocation: null,
    toLocation: null,
    statuses: [],
  };
}

export function defaultQuery(today: Date): HistoryQuery {
  return {
    filters: defaultFilters(today),
    sort: DEFAULT_SORT,
    page: FIRST_PAGE,
    pageSize: DEFAULT_PAGE_SIZE,
  };
}

export function fromQueryParams(params: ParamMap, today: Date): HistoryQuery {
  const defaults = defaultFilters(today);
  const days = parseDayRange(params.get(PARAM.startDate), params.get(PARAM.endDate));
  const pageSize = parsePositiveInteger(params.get(PARAM.pageSize));

  return {
    filters: {
      startDay: days?.startDay ?? defaults.startDay,
      endDay: days?.endDay ?? defaults.endDay,
      supplierIds: unique(params.getAll(PARAM.supplierIds).filter((id) => id.length > 0)),
      fromLocation: parseLocation(params.get(PARAM.fromLocation)),
      toLocation: parseLocation(params.get(PARAM.toLocation)),
      statuses: parseStatuses(params.getAll(PARAM.statuses)),
    },
    sort: {
      by: matchOption(params.get(PARAM.sortBy), SORT_COLUMNS) ?? DEFAULT_SORT.by,
      direction:
        matchOption(params.get(PARAM.sortDirection), SORT_DIRECTIONS) ?? DEFAULT_SORT.direction,
    },
    page: parsePositiveInteger(params.get(PARAM.page)) ?? FIRST_PAGE,
    pageSize:
      pageSize !== null && PAGE_SIZE_OPTIONS.includes(pageSize) ? pageSize : DEFAULT_PAGE_SIZE,
  };
}

export function toQueryParams(query: HistoryQuery, today: Date): Params {
  const { filters, sort, page, pageSize } = query;
  const defaults = defaultFilters(today);
  const isDefaultRange =
    filters.startDay === defaults.startDay && filters.endDay === defaults.endDay;
  const params: Params = {};

  if (!isDefaultRange) {
    params[PARAM.startDate] = filters.startDay;
    params[PARAM.endDate] = filters.endDay;
  }
  if (filters.supplierIds.length > 0) {
    params[PARAM.supplierIds] = [...filters.supplierIds];
  }
  if (filters.fromLocation) {
    params[PARAM.fromLocation] = filters.fromLocation;
  }
  if (filters.toLocation) {
    params[PARAM.toLocation] = filters.toLocation;
  }
  if (filters.statuses.length > 0) {
    params[PARAM.statuses] = [...filters.statuses];
  }
  if (sort.by !== DEFAULT_SORT.by) {
    params[PARAM.sortBy] = sort.by;
  }
  if (sort.direction !== DEFAULT_SORT.direction) {
    params[PARAM.sortDirection] = sort.direction;
  }
  if (page !== FIRST_PAGE) {
    params[PARAM.page] = String(page);
  }
  if (pageSize !== DEFAULT_PAGE_SIZE) {
    params[PARAM.pageSize] = String(pageSize);
  }
  return params;
}

export function toHistoryRequest(query: HistoryQuery): HistoryRequest {
  const { filters, sort, page, pageSize } = query;
  return {
    startDate: dayStart(filters.startDay).toISOString(),
    endDate: addDays(dayStart(filters.endDay), 1).toISOString(),
    supplierIds: filters.supplierIds,
    fromLocation: filters.fromLocation,
    toLocation: filters.toLocation,
    statuses: filters.statuses,
    sortBy: sort.by,
    sortDirection: sort.direction,
    page,
    pageSize,
  };
}

export function sameQuery(a: HistoryQuery, b: HistoryQuery): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

function parseDayRange(
  start: string | null,
  end: string | null,
): Pick<HistoryFilters, 'startDay' | 'endDay'> | null {
  const startDate = parseIsoDate(start);
  const endDate = parseIsoDate(end);
  if (!startDate || !endDate || startDate > endDate) {
    return null;
  }
  return { startDay: toIsoDate(startDate), endDay: toIsoDate(endDate) };
}

function dayStart(day: string): Date {
  const date = parseIsoDate(day);
  if (!date) {
    throw new Error(`Invalid calendar day: ${day}`);
  }
  return date;
}

function parseLocation(value: string | null): string | null {
  const code = value?.trim().toUpperCase() ?? '';
  return LOCATION_CODE.test(code) ? code : null;
}

function parseStatuses(values: readonly string[]): readonly SupplierResponseStatus[] {
  const matched = values.map((value) => matchOption(value, SUPPLIER_RESPONSE_STATUSES));
  return SUPPLIER_RESPONSE_STATUSES.filter((status) => matched.includes(status));
}

function parsePositiveInteger(value: string | null): number | null {
  return value !== null && POSITIVE_INTEGER.test(value) ? Number(value) : null;
}

function matchOption<T extends string>(value: string | null, options: readonly T[]): T | null {
  const lower = value?.toLowerCase();
  return options.find((option) => option.toLowerCase() === lower) ?? null;
}

function unique(values: readonly string[]): readonly string[] {
  return [...new Set(values)];
}
