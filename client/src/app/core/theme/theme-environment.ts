import { DOCUMENT, DestroyRef, InjectionToken, Signal, inject, signal } from '@angular/core';

export type ThemeStorage = Pick<Storage, 'getItem' | 'setItem'>;

const DARK_SCHEME_QUERY = '(prefers-color-scheme: dark)';

export const THEME_STORAGE = new InjectionToken<ThemeStorage>('THEME_STORAGE', {
  providedIn: 'root',
  factory: () => {
    const window = inject(DOCUMENT).defaultView;
    // Reading localStorage itself throws when site data is blocked, so every access is guarded.
    return {
      getItem: (key) => {
        try {
          return window?.localStorage.getItem(key) ?? null;
        } catch {
          return null;
        }
      },
      setItem: (key, value) => {
        try {
          window?.localStorage.setItem(key, value);
        } catch {
          return;
        }
      },
    };
  },
});

export const SYSTEM_PREFERS_DARK = new InjectionToken<Signal<boolean>>('SYSTEM_PREFERS_DARK', {
  providedIn: 'root',
  factory: () => {
    const query = inject(DOCUMENT).defaultView?.matchMedia?.(DARK_SCHEME_QUERY);
    const prefersDark = signal(query?.matches ?? false);
    if (query) {
      const update = (event: MediaQueryListEvent): void => prefersDark.set(event.matches);
      query.addEventListener('change', update);
      inject(DestroyRef).onDestroy(() => query.removeEventListener('change', update));
    }
    return prefersDark.asReadonly();
  },
});
