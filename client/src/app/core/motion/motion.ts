import { DOCUMENT, InjectionToken, inject } from '@angular/core';

export const MOTION = {
  durationMs: 200,
  easing: 'cubic-bezier(0.2, 0, 0, 1)',
} as const;

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)';

export const PREFERS_REDUCED_MOTION = new InjectionToken<() => boolean>('PREFERS_REDUCED_MOTION', {
  providedIn: 'root',
  factory: () => {
    const query = inject(DOCUMENT).defaultView?.matchMedia?.(REDUCED_MOTION_QUERY);
    return () => query?.matches ?? true;
  },
});
