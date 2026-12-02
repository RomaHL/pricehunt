import { oppositeTheme, parseTheme, resolveTheme } from './theme';

describe('theme', () => {
  it.each(['light', 'dark'] as const)('parses a saved "%s"', (raw) => {
    expect(parseTheme(raw)).toBe(raw);
  });

  it.each([null, '', 'Dark', 'system'])('treats %j as no saved choice', (raw) => {
    expect(parseTheme(raw)).toBeNull();
  });

  it('follows the system without a saved choice', () => {
    expect(resolveTheme(null, true)).toBe('dark');
    expect(resolveTheme(null, false)).toBe('light');
  });

  it('prefers a saved choice over the system', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });

  it('flips the theme', () => {
    expect(oppositeTheme('light')).toBe('dark');
    expect(oppositeTheme('dark')).toBe('light');
  });
});
