export type Compare<T> = (a: T, b: T) => number;

export function sortedInsert<T>(items: readonly T[], item: T, compare: Compare<T>): readonly T[] {
  let low = 0;
  let high = items.length;
  while (low < high) {
    const middle = (low + high) >>> 1;
    if (compare(items[middle], item) <= 0) {
      low = middle + 1;
    } else {
      high = middle;
    }
  }
  return [...items.slice(0, low), item, ...items.slice(low)];
}
