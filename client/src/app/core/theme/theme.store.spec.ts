import { DOCUMENT, WritableSignal, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { THEME_STORAGE_KEY } from './theme';
import { SYSTEM_PREFERS_DARK, THEME_STORAGE, ThemeStorage } from './theme-environment';
import { ThemeStore } from './theme.store';

class FakeStorage implements ThemeStorage {
  readonly values = new Map<string, string>();

  getItem(key: string): string | null {
    return this.values.get(key) ?? null;
  }

  setItem(key: string, value: string): void {
    this.values.set(key, value);
  }
}

class BlockedStorage implements ThemeStorage {
  getItem(): string | null {
    return null;
  }

  setItem(): void {
    return;
  }
}

describe('ThemeStore', () => {
  let storage: ThemeStorage;
  let systemPrefersDark: WritableSignal<boolean>;

  function createStore(): ThemeStore {
    TestBed.configureTestingModule({
      providers: [
        { provide: THEME_STORAGE, useValue: storage },
        { provide: SYSTEM_PREFERS_DARK, useValue: systemPrefersDark },
      ],
    });
    return TestBed.inject(ThemeStore);
  }

  function appliedTheme(): string | undefined {
    TestBed.tick();
    return TestBed.inject(DOCUMENT).documentElement.dataset['theme'];
  }

  beforeEach(() => {
    storage = new FakeStorage();
    systemPrefersDark = signal(false);
  });

  afterEach(() => {
    delete TestBed.inject(DOCUMENT).documentElement.dataset['theme'];
  });

  it('follows the system theme without a saved choice', () => {
    systemPrefersDark.set(true);
    const store = createStore();

    expect(store.theme()).toBe('dark');
    expect(appliedTheme()).toBe('dark');

    systemPrefersDark.set(false);

    expect(store.theme()).toBe('light');
    expect(appliedTheme()).toBe('light');
  });

  it('prefers a saved choice over the system theme', () => {
    storage.setItem(THEME_STORAGE_KEY, 'light');
    systemPrefersDark.set(true);
    const store = createStore();

    expect(store.theme()).toBe('light');
    expect(appliedTheme()).toBe('light');
  });

  it('ignores an unknown saved value', () => {
    storage.setItem(THEME_STORAGE_KEY, 'sepia');
    systemPrefersDark.set(true);

    expect(createStore().theme()).toBe('dark');
  });

  it('toggles the shown theme and saves the choice', () => {
    const store = createStore();

    store.toggle();

    expect(store.isDark()).toBe(true);
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(appliedTheme()).toBe('dark');

    store.toggle();

    expect(store.isDark()).toBe(false);
    expect(storage.getItem(THEME_STORAGE_KEY)).toBe('light');
  });

  it('keeps the toggled theme when the system theme changes later', () => {
    const store = createStore();
    store.toggle();

    systemPrefersDark.set(true);
    systemPrefersDark.set(false);

    expect(store.theme()).toBe('dark');
  });

  it('toggles for the session when storage is blocked', () => {
    storage = new BlockedStorage();
    const store = createStore();

    store.toggle();

    expect(store.theme()).toBe('dark');
    expect(appliedTheme()).toBe('dark');
  });
});
