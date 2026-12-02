import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { SYSTEM_PREFERS_DARK, THEME_STORAGE } from '../../theme/theme-environment';
import { Shell } from './shell';

describe('Shell', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [Shell],
      providers: [
        provideRouter([]),
        { provide: THEME_STORAGE, useValue: { getItem: () => null, setItem: () => undefined } },
        { provide: SYSTEM_PREFERS_DARK, useValue: signal(false) },
      ],
    });
  });

  it('renders navigation links to search and history', () => {
    const fixture = TestBed.createComponent(Shell);
    fixture.detectChanges();

    const links = Array.from(
      (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('nav a'),
    );

    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/search', '/history']);
  });

  it('switches to the dark theme from the toolbar', async () => {
    const fixture = TestBed.createComponent(Shell);
    await fixture.whenStable();
    const toggle = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(
      'button[aria-label="Dark theme"]',
    );

    expect(toggle?.getAttribute('aria-pressed')).toBe('false');

    toggle?.click();
    await fixture.whenStable();

    expect(toggle?.getAttribute('aria-pressed')).toBe('true');
    expect(toggle?.textContent?.trim()).toBe('dark_mode');
  });
});
