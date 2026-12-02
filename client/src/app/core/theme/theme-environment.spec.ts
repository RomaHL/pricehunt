import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SYSTEM_PREFERS_DARK, THEME_STORAGE } from './theme-environment';

function provideWindow(window: object): void {
  TestBed.configureTestingModule({
    providers: [{ provide: DOCUMENT, useValue: { defaultView: window } }],
  });
}

describe('THEME_STORAGE', () => {
  it('reads nothing and writes nothing when site data is blocked', () => {
    provideWindow({
      get localStorage(): Storage {
        throw new DOMException('Blocked', 'SecurityError');
      },
    });
    const storage = TestBed.inject(THEME_STORAGE);

    expect(storage.getItem('key')).toBeNull();
    expect(() => storage.setItem('key', 'dark')).not.toThrow();
  });
});

describe('SYSTEM_PREFERS_DARK', () => {
  it('follows changes of the system color scheme', () => {
    const query = new EventTarget() as EventTarget & { matches: boolean };
    query.matches = false;
    provideWindow({ matchMedia: () => query });
    const prefersDark = TestBed.inject(SYSTEM_PREFERS_DARK);

    expect(prefersDark()).toBe(false);

    query.dispatchEvent(Object.assign(new Event('change'), { matches: true }));

    expect(prefersDark()).toBe(true);
  });

  it('assumes light when matchMedia is not available', () => {
    provideWindow({});

    expect(TestBed.inject(SYSTEM_PREFERS_DARK)()).toBe(false);
  });
});
