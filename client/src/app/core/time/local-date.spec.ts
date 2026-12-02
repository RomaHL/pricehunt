import { addDays, parseIsoDate, startOfDay, toIsoDate } from './local-date';

describe('toIsoDate', () => {
  it('keeps the local calendar day at both ends of the day', () => {
    expect(toIsoDate(new Date(2026, 0, 1, 0, 0))).toBe('2026-01-01');
    expect(toIsoDate(new Date(2026, 11, 31, 23, 59))).toBe('2026-12-31');
  });
});

describe('parseIsoDate', () => {
  it('parses a calendar day as local midnight', () => {
    expect(parseIsoDate('2026-12-02')).toEqual(new Date(2026, 11, 2));
  });

  it.each(['', '2026-12', '2026-13-01', '2026-02-30', '02.12.2026', '2026-12-02T00:00'])(
    'rejects %j',
    (value) => {
      expect(parseIsoDate(value)).toBeNull();
    },
  );

  it('rejects a missing value', () => {
    expect(parseIsoDate(null)).toBeNull();
  });
});

describe('startOfDay', () => {
  it('drops the time of day', () => {
    expect(startOfDay(new Date(2026, 11, 2, 18, 30))).toEqual(new Date(2026, 11, 2));
  });
});

describe('addDays', () => {
  it('moves by calendar days across month and year ends', () => {
    expect(addDays(new Date(2026, 11, 31), 1)).toEqual(new Date(2027, 0, 1));
    expect(addDays(new Date(2026, 2, 1), -1)).toEqual(new Date(2026, 1, 28));
  });
});
