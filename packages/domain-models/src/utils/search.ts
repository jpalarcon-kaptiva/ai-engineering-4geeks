import type { Comparator, Predicate } from "./collections.js";

export function linearSearch<T>(items: readonly T[], matches: Predicate<T>): number {
  for (const [index, item] of items.entries()) {
    if (matches(item)) return index;
  }
  return -1;
}

/**
 * The array must be dense and previously sorted using comparator.
 * Returns the first matching index (including duplicates), or -1.
 */
export function binarySearch<T>(items: readonly T[], target: T, comparator: Comparator<T>): number {
  return binarySearchBy(items, target, (item: T): T => item, comparator);
}

/** Binary search by selected key; O(log n), no array conversion. */
export function binarySearchBy<T, K>(
  items: readonly T[], target: K, select: (item: T) => K, comparator: Comparator<K>
): number {
  let low: number = 0;
  let high: number = items.length;
  while (low < high) {
    const middle: number = low + Math.floor((high - low) / 2);
    const item: T = items[middle] as T;
    if (comparator(select(item), target) < 0) low = middle + 1;
    else high = middle;
  }
  return low < items.length && comparator(select(items[low] as T), target) === 0 ? low : -1;
}
