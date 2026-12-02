import { StatusTone } from '../../../shared/status-chip/status-chip';
import { SearchStatus, SupplierState } from '../search.store';

export type FinalSearchStatus = Exclude<SearchStatus, 'idle' | 'running'>;

export interface StatusPresentation {
  readonly label: string;
  readonly icon: string;
  readonly tone: StatusTone;
}

export const FINAL_STATUS: Readonly<Record<FinalSearchStatus, StatusPresentation>> = {
  completed: { label: 'Completed', icon: 'check_circle', tone: 'success' },
  timedOut: { label: 'Timed out', icon: 'timer_off', tone: 'warning' },
  cancelled: { label: 'Cancelled', icon: 'block', tone: 'neutral' },
  error: { label: 'Failed', icon: 'error', tone: 'error' },
};

export const SUPPLIER_STATE: Readonly<Record<SupplierState, Omit<StatusPresentation, 'tone'>>> = {
  pending: { label: 'waiting', icon: 'hourglass_empty' },
  succeeded: { label: 'responded', icon: 'check_circle' },
  failed: { label: 'failed', icon: 'error' },
  noResponse: { label: 'no response', icon: 'remove_circle_outline' },
};

export function isFinal(status: SearchStatus): status is FinalSearchStatus {
  return status !== 'idle' && status !== 'running';
}

export function progressSummary(started: boolean, respondedCount: number, totalCount: number) {
  if (!started) {
    return 'Starting search…';
  }
  const noun = totalCount === 1 ? 'supplier' : 'suppliers';
  return `${respondedCount} of ${totalCount} ${noun} responded`;
}
