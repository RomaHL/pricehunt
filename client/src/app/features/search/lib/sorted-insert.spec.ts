import { sortedInsert } from './sorted-insert';

interface Entry {
  readonly price: number;
  readonly label: string;
}

const byPrice = (a: Entry, b: Entry) => a.price - b.price;

function insertAll(entries: readonly Entry[]): readonly Entry[] {
  return entries.reduce<readonly Entry[]>((list, entry) => sortedInsert(list, entry, byPrice), []);
}

describe('sortedInsert', () => {
  it('inserts into an empty list', () => {
    expect(sortedInsert([], { price: 5, label: 'a' }, byPrice)).toEqual([{ price: 5, label: 'a' }]);
  });

  it('keeps the list sorted whatever the arrival order', () => {
    const result = insertAll([
      { price: 30, label: 'c' },
      { price: 10, label: 'a' },
      { price: 40, label: 'd' },
      { price: 20, label: 'b' },
    ]);

    expect(result.map((entry) => entry.label)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('places an equal item after the existing ones, keeping arrival order', () => {
    const result = insertAll([
      { price: 10, label: 'first' },
      { price: 10, label: 'second' },
      { price: 5, label: 'cheap' },
      { price: 10, label: 'third' },
    ]);

    expect(result.map((entry) => entry.label)).toEqual(['cheap', 'first', 'second', 'third']);
  });

  it('returns a new array and leaves the input unchanged', () => {
    const items: readonly Entry[] = [{ price: 10, label: 'a' }];

    const result = sortedInsert(items, { price: 5, label: 'b' }, byPrice);

    expect(result).not.toBe(items);
    expect(items).toEqual([{ price: 10, label: 'a' }]);
  });
});
