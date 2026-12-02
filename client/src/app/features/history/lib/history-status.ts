import { SearchRecordStatus, SupplierResponseStatus } from '../../../core/api/history.api';
import { StatusTone } from '../../../shared/status-chip/status-chip';

export interface StatusPresentation {
  readonly label: string;
  readonly icon: string;
  readonly tone: StatusTone;
}

export const RESPONSE_STATUS: Readonly<Record<SupplierResponseStatus, StatusPresentation>> = {
  Succeeded: { label: 'Succeeded', icon: 'check_circle', tone: 'success' },
  Failed: { label: 'Failed', icon: 'error', tone: 'error' },
  NoResponse: { label: 'No response', icon: 'remove_circle_outline', tone: 'neutral' },
};

export const SEARCH_STATUS: Readonly<Record<SearchRecordStatus, StatusPresentation>> = {
  Running: { label: 'Running', icon: 'hourglass_empty', tone: 'neutral' },
  Completed: { label: 'Completed', icon: 'check_circle', tone: 'success' },
  TimedOut: { label: 'Timed out', icon: 'timer_off', tone: 'warning' },
  Cancelled: { label: 'Cancelled', icon: 'block', tone: 'neutral' },
};
