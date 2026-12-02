import { DOCUMENT, Injectable, computed, effect, inject, signal } from '@angular/core';
import { THEME_STORAGE_KEY, Theme, oppositeTheme, parseTheme, resolveTheme } from './theme';
import { SYSTEM_PREFERS_DARK, THEME_STORAGE } from './theme-environment';

@Injectable({ providedIn: 'root' })
export class ThemeStore {
  private readonly storage = inject(THEME_STORAGE);
  private readonly systemPrefersDark = inject(SYSTEM_PREFERS_DARK);
  private readonly saved = signal(parseTheme(this.storage.getItem(THEME_STORAGE_KEY)));

  readonly theme = computed<Theme>(() => resolveTheme(this.saved(), this.systemPrefersDark()));
  readonly isDark = computed(() => this.theme() === 'dark');

  constructor() {
    const root = inject(DOCUMENT).documentElement;
    effect(() => {
      root.dataset['theme'] = this.theme();
    });
  }

  toggle(): void {
    const next = oppositeTheme(this.theme());
    this.saved.set(next);
    this.storage.setItem(THEME_STORAGE_KEY, next);
  }
}
